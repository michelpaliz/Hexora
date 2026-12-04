import { useEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from "react";
import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy, type RenderTask } from "pdfjs-dist";
// Bundle the module worker as JavaScript so static hosts serve a script MIME type.
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?worker&url";
import { ChevronLeft, ChevronRight, PanelLeft, Minus, Plus, Maximize, Minimize, Printer, Download, MoveHorizontal, MoveVertical, RefreshCw } from "lucide-react";
import { useLocale } from "@/i18n";
import { Help } from "../ui/tooltip";
import { PreviewHeader, type PreviewHeaderOptions } from "./preview-header";
import "./pdf-viewer.css";
GlobalWorkerOptions.workerSrc = workerUrl;

function Page({ pdf, number, width, root, label }: { pdf: PDFDocumentProxy; number: number; width: number; root: HTMLElement | null; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ratio, setRatio] = useState(1.414);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!host.current || !root) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root, rootMargin: "600px 0px" });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [root]);
  useEffect(() => {
    if (!near || !host.current) return;
    let stopped = false;
    let task: RenderTask | undefined;
    let text: TextLayer | undefined;
    const textContainer = document.createElement("div");
    textContainer.className = "hexora-pdf-text";
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-label", label);
    canvas.setAttribute("role", "img");
    const container = host.current;
    setError(false);
    void pdf.getPage(number).then(async page => {
      if (stopped) return;
      const natural = page.getViewport({ scale: 1 });
      setRatio(natural.height / natural.width);
      const viewport = page.getViewport({ scale: width / natural.width });
      const density = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8_000_000 / (viewport.width * viewport.height)));
      canvas.width = Math.ceil(viewport.width * density);
      canvas.height = Math.ceil(viewport.height * density);
      container.append(canvas);
      task = page.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] });
      await task.promise;
      if (stopped) return;
      if (width > 100) {
        textContainer.style.setProperty("--total-scale-factor", String(viewport.scale));
        container.append(textContainer);
        text = new TextLayer({ textContentSource: page.streamTextContent(), container: textContainer, viewport });
        await text.render();
      }
    }).catch(() => { if (!stopped) setError(true); });
    return () => { stopped = true; task?.cancel(); text?.cancel(); textContainer.remove(); canvas.remove(); canvas.width = canvas.height = 0; };
  }, [pdf, number, width, near, label]);
  return <div ref={host} className="hexora-pdf-page" data-page={number} style={{ width, height: width * ratio }}>{error && <p role="alert">{label} — PDF error</p>}</div>;
}

/** Zoom is a numeric scale or a fit mode recomputed from the available space. */
type Zoom = number | "width" | "page";
const savedZoom = new Map<string, Zoom>();
export default function PdfViewer({ url, filename, header, viewKey }: { url: string; filename: string; header?: PreviewHeaderOptions; viewKey?: string }) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => locale === "es" ? es : en;
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoomState] = useState<Zoom>(() => (viewKey && savedZoom.get(viewKey)) || "width");
  const setZoom = (next: Zoom) => { if (viewKey) savedZoom.set(viewKey, next); setZoomState(next); };
  const [naturalWidth, setNaturalWidth] = useState(612);
  const [naturalHeight, setNaturalHeight] = useState(792);
  const [thumbs, setThumbs] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState(0);
  const [scroll, setScroll] = useState<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [thumbRoot, setThumbRoot] = useState<HTMLElement | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const mobileExpandButton = useRef<HTMLButtonElement>(null);
  const printFrames = useRef(new Set<HTMLIFrameElement>());
  useEffect(() => () => { printFrames.current.forEach(frame => frame.remove()); printFrames.current.clear(); }, []);
  const currentPage = useRef(page);
  currentPage.current = page;
  useEffect(() => {
    let disposed = false;
    setError(false);
    setPdf(undefined);
    setPage(1);
    setZoomState((viewKey && savedZoom.get(viewKey)) || "width");
    if (!url.startsWith("blob:")) { setError(true); return; }
    const task = getDocument({ url, cMapUrl: `${import.meta.env.BASE_URL}pdfjs/cmaps/`, cMapPacked: true, standardFontDataUrl: `${import.meta.env.BASE_URL}pdfjs/standard_fonts/`, wasmUrl: `${import.meta.env.BASE_URL}pdfjs/wasm/` });
    void task.promise.then(async doc => {
      if (disposed) return;
      setPdf(doc);
      const first = await doc.getPage(1);
      if (!disposed) { const natural = first.getViewport({ scale: 1 }); setNaturalWidth(natural.width); setNaturalHeight(natural.height); }
    }).catch(() => { if (!disposed) setError(true); });
    return () => { disposed = true; void task.destroy(); };
  }, [url, attempt]);
  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  const showThumbs = thumbs && width >= 640;
  useEffect(() => {
    if (!scroll) return;
    const observer = new ResizeObserver(() => { setViewportWidth(scroll.clientWidth); setViewportHeight(scroll.clientHeight); });
    observer.observe(scroll);
    return () => observer.disconnect();
  }, [scroll]);
  const fitWidth = Math.max(100, (viewportWidth || width - (showThumbs ? 126 : 0)) - 32);
  // Whole page visible: limited by both the available width and height.
  const fitPage = viewportHeight > 0 ? Math.max(100, Math.min(fitWidth, (viewportHeight - 32) * naturalWidth / naturalHeight)) : fitWidth;
  const pageWidth = zoom === "width" ? fitWidth : zoom === "page" ? fitPage : naturalWidth * zoom;
  const scale = pageWidth / naturalWidth;
  const go = (n: number) => {
    const target = Math.max(1, Math.min(pdf?.numPages || 1, n));
    scroll?.querySelector<HTMLElement>(`[data-page="${target}"]`)?.scrollIntoView({ block: "start", inline: "nearest" });
    setPage(target);
  };
  useEffect(() => {
    if (!scroll || !pdf) return;
    const update = () => {
      const top = scroll.getBoundingClientRect().top;
      const pages = Array.from(scroll.querySelectorAll<HTMLElement>("[data-page]"));
      const visible = pages.find(el => el.getBoundingClientRect().bottom > top + 32);
      if (visible) setPage(Number(visible.dataset.page));
    };
    scroll.addEventListener("scroll", update, { passive: true });
    return () => scroll.removeEventListener("scroll", update);
  }, [scroll, pdf]);
  useEffect(() => {
    const n = currentPage.current;
    const frame = requestAnimationFrame(() => { scroll?.querySelector<HTMLElement>(`[data-page="${n}"]`)?.scrollIntoView({ block: "start", inline: "nearest" }); });
    return () => cancelAnimationFrame(frame);
  }, [expanded, pageWidth, scroll]);
  // Mouse drag pans a zoomed page; touch keeps native scrolling and keyboard
  // users scroll the focusable region with the arrow keys.
  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    if (event.pointerType !== "mouse" || event.button !== 0 || el.scrollWidth <= el.clientWidth + 1) return;
    const origin = { x: event.clientX, y: event.clientY, left: el.scrollLeft, top: el.scrollTop };
    el.setPointerCapture(event.pointerId);
    el.dataset.panning = "true";
    const move = (e: PointerEvent) => {
      el.scrollLeft = origin.left - (e.clientX - origin.x);
      el.scrollTop = origin.top - (e.clientY - origin.y);
    };
    const end = () => {
      delete el.dataset.panning;
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };
  const toggleExpanded = () => {
    if (!host.current) return;
    if (!expanded) { setZoomState(scale); host.current.showPopover(); } else host.current.hidePopover();
  };
  const print = () => {
    // Print-only native frame: prints the original authorized bytes, never canvas screenshots.
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = tr("Imprimir PDF", "Print PDF");
    frame.src = url;
    const cleanup = () => { frame.remove(); printFrames.current.delete(frame); };
    printFrames.current.add(frame);
    frame.onload = () => {
      try { frame.contentWindow?.addEventListener("afterprint", cleanup, { once: true }); frame.contentWindow?.print(); }
      catch { cleanup(); setError(true); }
    };
    document.body.append(frame);
    setTimeout(cleanup, 120_000);
  };
  const action = (label: string, icon: ReactNode, onClick: () => void, disabled = false, active = false) => <Help label={label}><button type="button" aria-label={label} title={label} aria-pressed={active || undefined} onClick={onClick} disabled={disabled}>{icon}</button></Help>;
  const secondary = <>
    <div className="pdf-overflow-navigation">
      {action(tr("Página anterior", "Previous page"), <ChevronLeft size={18}/>, () => go(page - 1), !pdf || page === 1)}
      {action(tr("Página siguiente", "Next page"), <ChevronRight size={18}/>, () => go(page + 1), !pdf || page === pdf.numPages)}
    </div>
    {action(tr("Miniaturas", "Thumbnails"), <PanelLeft size={18}/>, () => setThumbs(!thumbs), width < 640, showThumbs)}
    {action(tr("Ajustar al ancho", "Fit to width"), <MoveHorizontal size={18}/>, () => setZoom("width"), false, zoom === "width")}
    {action(tr("Ajustar a la página", "Fit to page"), <MoveVertical size={18}/>, () => setZoom("page"), false, zoom === "page")}
    {action(tr("Imprimir PDF", "Print PDF"), <Printer size={18}/>, print, !pdf)}
    <Help label={tr("Descargar PDF", "Download PDF")}><a href={url} download={filename} aria-label={tr("Descargar PDF", "Download PDF")}><Download size={18}/></a></Help>
  </>;
  return <div ref={host} className={`hexora-pdf ${header ? "pdf-with-header" : ""}`} popover="manual" role={expanded ? "dialog" : undefined} aria-modal={expanded || undefined} aria-label={tr("Vista previa del PDF", "PDF preview")} onToggle={event => {
    const open = event.newState === "open";
    setExpanded(open);
    const target = mobileExpandButton.current?.getClientRects().length ? mobileExpandButton.current : expandButton.current;
    target?.focus();
  }} onKeyDown={event => {
    if (event.key === "Tab" && expanded && host.current) {
      const controls = Array.from(host.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], summary, [tabindex="0"]')).filter(el => el.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    if (event.key === "Escape" && expanded) { event.stopPropagation(); host.current?.hidePopover(); }
  }}>
    {header && <PreviewHeader {...header} onExpand={toggleExpanded} expanded={expanded} expandRef={expandButton}/>}
    <div className={`hexora-pdf-toolbar ${header ? "pdf-review-toolbar" : ""}`} role="toolbar" aria-label={tr("Herramientas PDF", "PDF tools")}>
      <div className="hexora-pdf-secondary">{secondary}</div>
      <div className="pdf-page-navigation">
        {action(tr("Página anterior", "Previous page"), <ChevronLeft size={18}/>, () => go(page - 1), !pdf || page === 1)}
        <span aria-live="polite">{page} / {pdf?.numPages ?? "—"}</span>
        {action(tr("Página siguiente", "Next page"), <ChevronRight size={18}/>, () => go(page + 1), !pdf || page === pdf.numPages)}
      </div>
      {action(tr("Reducir zoom", "Zoom out"), <Minus size={18}/>, () => setZoom(Math.max(.25, scale - .1)), !pdf || scale <= .25)}
      <span>{Math.round(scale * 100)}%</span>
      {action(tr("Aumentar zoom", "Zoom in"), <Plus size={18}/>, () => setZoom(Math.min(3, scale + .1)), !pdf || scale >= 3)}
      <Help label={expanded ? tr("Reducir vista previa", "Restore preview") : tr("Ampliar vista previa", "Expand preview")}><button ref={header ? mobileExpandButton : expandButton} className={header ? "pdf-mobile-expand" : undefined} type="button" onClick={toggleExpanded} aria-label={expanded ? tr("Reducir vista previa", "Restore preview") : tr("Ampliar vista previa", "Expand preview")}>{expanded ? <Minimize size={18}/> : <Maximize size={18}/>}</button></Help>
      <details className="hexora-pdf-overflow"><summary aria-label={tr("Más acciones PDF", "More PDF actions")}>•••</summary><div>{secondary}{header?.onRefresh && action(tr("Actualizar PDF", "Refresh PDF"), <RefreshCw size={18}/>, header.onRefresh, header.refreshing)}</div></details>
    </div>
    {error ? <div role="alert">{tr("No se pudo mostrar el PDF.", "The PDF could not be displayed.")} <button type="button" onClick={() => { setPdf(undefined); setAttempt(attempt + 1); }}>{tr("Reintentar", "Retry")}</button></div> : !pdf ? <p role="status">{tr("Cargando PDF…", "Loading PDF…")}</p> : null}
    <div className="hexora-pdf-body">
      {showThumbs && pdf && <nav ref={setThumbRoot} className="hexora-pdf-thumbnails" aria-label={tr("Páginas PDF", "PDF pages")}>{Array.from({ length: pdf.numPages }, (_, i) => <button key={i} type="button" aria-label={`${tr("Página", "Page")} ${i + 1}`} aria-current={page === i + 1 ? "page" : undefined} onClick={() => go(i + 1)}><Page pdf={pdf} number={i + 1} width={90} root={thumbRoot} label={`${tr("Página", "Page")} ${i + 1}`}/><span>{i + 1}</span></button>)}</nav>}
      <div ref={setScroll} className="hexora-pdf-scroll" data-pannable={pageWidth > viewportWidth + 1 || undefined} tabIndex={0} role="region" aria-label={tr("Documento PDF", "PDF document")} onPointerDown={startPan}>
        {pdf && Array.from({ length: pdf.numPages }, (_, i) => <Page key={i} pdf={pdf} number={i + 1} width={pageWidth} root={scroll} label={`${tr("Página", "Page")} ${i + 1}`}/>)}
      </div>
    </div>
  </div>;
}

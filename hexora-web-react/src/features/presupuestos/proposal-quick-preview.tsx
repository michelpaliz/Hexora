import { useState } from "react";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Scan } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n";
import { safeImage } from "@/lib/image-url";
import type { ProposalContent } from "./template-contracts";

function InlineText({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, index) => part.startsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> : part.startsWith("*") ? <em key={index}>{part.slice(1, -1)}</em> : part)}</>;
}
/** Local reading preview only. Exact layout and computed values belong to the PDF service. */
export function ProposalQuickPreview({ content, businessName }: { content: ProposalContent; businessName: string }) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => locale === "es" ? es : en;
  const [page, setPage] = useState(0), [zoom, setZoom] = useState(1);
  const sections = content.sections.filter(s => s.enabled).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const images = content.images.filter(image => image.enabled);
  const count = 1 + sections.length + images.length;
  const current = Math.min(page, count - 1);
  const section = sections[current - 1];
  const picture = images[current - 1 - sections.length];
  const resolve = (text: string) => text.replace(/\[([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*)\]/g, (token, key: string) => {
    const value = content.variables[key] ?? content.variableFields?.find(field => field.key === key)?.resolvedValue;
    return typeof value === "string" && value || typeof value === "number" ? String(value) : token;
  });
  const prose = (value: string) => <InlineText text={resolve(value)}/>;
  const logo = safeImage(String(content.header.logoUrl || ""));
  return <div className="proposal-quick-preview">
    <div className="proposal-preview-controls" role="group" aria-label={tr("Zoom de vista rápida", "Quick preview zoom")}>
      <Button variant="ghost" size="icon" aria-label={tr("Reducir", "Zoom out")} title={tr("Reducir", "Zoom out")} disabled={zoom <= .6} onClick={() => setZoom(v => Math.max(.6, v - .1))}><ZoomOut size={18}/></Button>
      <Button variant="ghost" size="icon" aria-label={tr("Ajustar", "Fit preview")} title={tr("Ajustar", "Fit preview")} onClick={() => setZoom(1)}><Scan size={18}/></Button>
      <Button variant="ghost" size="icon" aria-label={tr("Ampliar", "Zoom in")} title={tr("Ampliar", "Zoom in")} disabled={zoom >= 1.5} onClick={() => setZoom(v => Math.min(1.5, v + .1))}><ZoomIn size={18}/></Button>
      <span>{Math.round(zoom * 100)}%</span>
    </div>
    <div className="proposal-preview-stage">
      <article className="proposal-preview-paper" style={{ zoom }} aria-label={tr("Página aproximada", "Approximate page")}>
        <header>{logo && <img src={logo} alt="" referrerPolicy="no-referrer"/>}<strong>{businessName}</strong><span>{tr("PROPUESTA", "PROPOSAL")}</span></header>
        {current === 0 ? <><p className="proposal-preview-client">{prose("[CLIENTE]")}</p><h2>{prose(content.title || tr("Título del PDF", "PDF title"))}</h2><h3>{prose(content.subtitle)}</h3><div className="proposal-preview-prose">{prose(content.intro)}</div></> : section ? <><h2>{prose(section.title)}</h2><div className="proposal-preview-prose">{prose(section.body)}</div>{section.items.length > 0 && <ul>{section.items.map((item, index) => <li key={index}>{prose(item)}</li>)}</ul>}{section.table && <div className="table-scroll"><table><thead><tr>{section.table.columns.map((col, i) => <th key={i}>{prose(col)}</th>)}</tr></thead><tbody>{section.table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{prose(cell)}</td>)}</tr>)}</tbody></table></div>}</> : picture && <><h2>{picture.label}</h2>{safeImage(picture.url) ? <img className="proposal-preview-image" src={safeImage(picture.url)} alt={picture.label} referrerPolicy="no-referrer"/> : <p>{tr("La imagen se resuelve en el PDF exacto.", "The image is resolved in the exact PDF.")}</p>}</>}
        <footer><span>{businessName}</span><span>{current + 1} / {count}</span></footer>
      </article>
    </div>
    <div className="proposal-preview-pagination">
      <Button variant="ghost" size="icon" aria-label={tr("Página anterior", "Previous page")} disabled={current === 0} onClick={() => setPage(current - 1)}><ChevronLeft size={18}/></Button>
      <span aria-live="polite">{tr("Página", "Page")} {current + 1} / {count}</span>
      <Button variant="ghost" size="icon" aria-label={tr("Página siguiente", "Next page")} disabled={current === count - 1} onClick={() => setPage(current + 1)}><ChevronRight size={18}/></Button>
    </div>
  </div>;
}

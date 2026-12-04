import { lazy, Suspense } from "react";
import { useLocale } from "@/i18n";
import type { PreviewHeaderOptions } from "./pdf/preview-header";
const Viewer = lazy(() => import("./pdf/pdf-viewer"));
/** Only authorized local blob URLs. File retrieval remains in the owning feature. */
/** `viewKey` (optional) keeps the chosen zoom/fit when the same preview is regenerated. */
export function HexoraPdfViewer({ url, filename = "document.pdf", header, viewKey }: { url: string; filename?: string; header?: PreviewHeaderOptions; viewKey?: string }) {
  const { locale } = useLocale();
  return <Suspense fallback={<p role="status">{locale === "es" ? "Cargando PDF…" : "Loading PDF…"}</p>}><Viewer key={url} url={url} filename={filename} header={header} viewKey={viewKey} /></Suspense>;
}

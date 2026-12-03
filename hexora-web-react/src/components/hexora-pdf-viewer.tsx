import { lazy, Suspense } from "react";
import { useLocale } from "@/i18n";
import type { PreviewHeaderOptions } from "./pdf/preview-header";
const Viewer = lazy(() => import("./pdf/pdf-viewer"));
/** Only authorized local blob URLs. File retrieval remains in the owning feature. */
export function HexoraPdfViewer({ url, filename = "document.pdf", header }: { url: string; filename?: string; header?: PreviewHeaderOptions }) {
  const { locale } = useLocale();
  return <Suspense fallback={<p role="status">{locale === "es" ? "Cargando PDF…" : "Loading PDF…"}</p>}><Viewer key={url} url={url} filename={filename} header={header} /></Suspense>;
}

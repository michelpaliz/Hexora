import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";

/** Read-only attachment preview; never saves or sends the document. */
export function SendingAttachment({ scope, id, number }: {
  scope: string; id: string; number: string;
}) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => locale === "es" ? es : en;
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const pdf = useQuery({
    queryKey: ["business", scope, "sending-attachment", id],
    enabled: open,
    gcTime: 300_000,
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ signal }) => {
      const blob = await api.request<Blob>(`/invoices/${encodeURIComponent(id)}/pdf/preview`, { blob: true, signal });
      if (await blob.slice(0, 5).text() !== "%PDF-") throw new Error("Invalid PDF");
      return blob;
    },
  });
  useEffect(() => {
    setUrl("");
    if (!open || !pdf.data) return;
    const objectUrl = URL.createObjectURL(pdf.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [open, pdf.data]);
  const label = number || id;
  return <section className="sending-attachment">
    <div className="sending-attachment-heading">
      <FileText size={18} aria-hidden="true" /><strong>{label}.pdf</strong>
      <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? tr("Cerrar PDF", "Close PDF") : tr("Vista previa del PDF", "Preview PDF")} {label}
      </Button>
    </div>
    {open && <div>
      {pdf.isFetching && <p role="status">{tr("Cargando PDF…", "Loading PDF…")}</p>}
      {pdf.isError && <div role="alert"><p>{tr("No se pudo cargar el PDF.", "The PDF could not be loaded.")}</p><Button variant="secondary" onClick={() => void pdf.refetch()}>{tr("Reintentar", "Retry")}</Button></div>}
      {url && !pdf.isError && <HexoraPdfViewer url={url} filename={`${label}.pdf`} />}
    </div>}
  </section>;
}

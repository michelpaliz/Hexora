import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { useLocale } from "@/i18n";
import { PreviewHeader } from "@/components/pdf/preview-header";
import "@/components/pdf/pdf-viewer.css";
export function InvoiceSavedPreview({
  kind = "invoice",
  id,
  status,
  scope,
  dirty,
  revision,
  onSave,
  canSave = false,
  busy = false,
}: {
  kind?: "invoice" | "quotation" | "receipt";
  id?: string;
  status?: string;
  scope: string;
  dirty: boolean;
  revision: string;
  onSave?: () => void;
  canSave?: boolean;
  busy?: boolean;
}) {
  const { locale, t } = useLocale();
  const [preview, setPreview] = useState<{url: string; blob: Blob}>();
  const query = useQuery({
    queryKey: [
      "business",
      scope,
      "document-edit-preview",
      kind,
      id,
      status,
      revision,
    ],
    enabled: !!id && !dirty,
    queryFn: ({ signal }) =>
      api.request<Blob>(
        `/${kind === "quotation" ? "presupuestos" : kind === "receipt" ? "receipts" : "invoices"}/${encodeURIComponent(id!)}/pdf${status === "draft" ? "/preview" : ""}`,
        { signal, blob: true },
      ),
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
  const url = preview?.blob === query.data ? preview?.url : "";
  useEffect(() => {
    if (!query.data || dirty) return;
    const next = URL.createObjectURL(query.data);
    setPreview({url: next, blob: query.data});
    return () => {
      URL.revokeObjectURL(next);
      setPreview(undefined);
    };
  }, [query.data, dirty]);
  const header = {
    draft: status === "draft",
    refreshing: query.isFetching,
    onRefresh: id && !dirty ? () => { void query.refetch(); } : undefined,
  };
  return (
    <section className="invoice-edit-preview">
      {(!url || dirty) && <PreviewHeader {...header}/>}
      {(!id || dirty) && (
        <div className="review-preview-empty">
          <p>
            {locale === "es"
              ? "El PDF completo requiere un documento guardado. No se guarda ni se emite al abrir esta vista."
              : "The complete PDF requires a saved document. Opening this view does not save or issue it."}
          </p>
          {onSave && (
            <Button type="button" disabled={!canSave || busy} onClick={onSave}>
              {locale === "es"
                ? status === "issued"
                  ? "Guardar cambios y previsualizar"
                  : "Guardar borrador y previsualizar"
                : status === "issued"
                  ? "Save changes and preview"
                  : "Save draft and preview"}
            </Button>
          )}
        </div>
      )}
      {query.isFetching && <State>{t("loading")}</State>}
      {query.isError && <State error>{t("error")}</State>}
      {url && !dirty && <HexoraPdfViewer url={url} filename={`${kind}.pdf`} header={header} />}
    </section>
  );
}

import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import {
  documentPayload,
  formFromDocument,
  parseDocument,
  type DocumentForm,
  type DocumentKind,
  supportedDocument,
} from "./document-contracts";
export function invoiceJson(form: DocumentForm, groupId: string, kind: DocumentKind = "invoice") {
  return JSON.stringify(
    documentPayload(
      { ...form, linesDirty: true, reason: form.reason || "preview" },
      kind,
      groupId,
      true,
    )[kind === "receipt" ? "lines" : "blocks"],
    null,
    2,
  );
}
export function applyInvoiceJson(
  text: string,
  form: DocumentForm,
  groupId: string,
  kind: DocumentKind = "invoice",
) {
  const blocks: unknown = JSON.parse(text);
  if (!Array.isArray(blocks) || blocks.length > 1000)
    throw new Error("Invalid invoice blocks");
  const doc = parseDocument(
    {
      ...form.source,
      _id: "json-preview",
      id: "json-preview",
      groupId,
      status: "draft",
      clientId: form.clientId,
      [kind === "receipt" ? "lines" : "blocks"]: blocks,
    },
    groupId,
  );
  if (!supportedDocument(doc, kind)) throw new Error("Unsupported document lines");
  const next = {
    ...form,
    lines: formFromDocument(doc, kind).lines,
    linesDirty: true,
  };
  documentPayload(
    { ...next, reason: next.reason || "preview" },
    kind,
    groupId,
  );
  return next.lines;
}
export function InvoiceJson({
  value,
  onChange,
  onApply,
  onReset,
  disabled,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  onApply: () => void;
  onReset: () => void;
  disabled: boolean;
  error?: string;
}) {
  const { locale } = useLocale(),
    tr = (es: string, en: string) => (locale === "es" ? es : en);
  return (
    <section className="invoice-json">
      <label>
        {tr("Líneas en JSON", "Document lines JSON")}
        <textarea
          spellCheck={false}
          rows={18}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
        />
      </label>
      <p>
        {tr(
          "Revisa y aplica las líneas al borrador antes de guardar.",
          "Review and apply the lines to your draft before saving.",
        )}
      </p>
      <div className="actions">
        <Button type="button" disabled={disabled} onClick={onApply}>
          {tr("Aplicar al borrador", "Apply to draft")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          onClick={onReset}
        >
          {tr("Restaurar desde las líneas", "Reset from lines")}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

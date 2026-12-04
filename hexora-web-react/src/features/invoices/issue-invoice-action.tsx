import { useRef, useState } from "react";
import { CheckCircle, LoaderCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { confirmAction } from "@/components/confirmation";
import { toast } from "@/components/toast/toast";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { DocumentAction } from "@/features/income/document-actions";
import { documentPayload, invoiceIssuanceRevision, formFromDocument, parseDocument, supportedDocument } from "@/features/income/document-contracts";

/** Issue one saved draft through the existing API; never repeat an uncertain POST. */
export function IssueInvoiceAction({ id }: { id?: string }) {
  const { business, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const cache = useQueryClient();
  const scope = `${entityId(user)}:${entityId(business)}`;
  const key = `invoice-issue:${id}`;
  const operation = useWorkspace(s => s.incomeDrafts[key]);
  const editor = useWorkspace(s => s.documentEditors.invoice);
  const pending = useRef(false);
  const permission = useRef(canWriteDocuments);
  permission.current = canWriteDocuments;
  const [busy, setBusy] = useState(false);
  if (!canWriteDocuments) return null;
  const label = locale === "es" ? "Emitir factura" : "Issue invoice";
  const editorBlocked = !!editor && editor.id === id && !!(editor.dirty || editor.busy || editor.uncertain);
  const current = () => useWorkspace.getState().scope === scope;
  const blocked = () => {
    const state = useWorkspace.getState();
    const open = state.documentEditors.invoice;
    return !current() || !permission.current || state.incomeDrafts[key]?.busy || state.incomeDrafts[key]?.uncertain ||
      (open && open.id === id && (open.dirty || open.busy || open.uncertain));
  };
  async function issue() {
    if (!id || pending.current || blocked()) return;
    pending.current = true;
    setBusy(true);
    const path = `/invoices/${encodeURIComponent(id)}`;
    const read = async () => parseDocument(await api.request(path), entityId(business), id);
    try {
      const reviewed = await read();
      if (blocked()) return;
      if (reviewed.status !== "draft" || !supportedDocument(reviewed, "invoice")) throw new Error(t("docInvalid"));
      // Same form validation used by the editor; backend remains authoritative.
      documentPayload(formFromDocument(reviewed, "invoice"), "invoice", entityId(business));
      await confirmAction({
        icon: CheckCircle,
        title: label,
        description: t("docIssueConfirm"),
        information: `${reviewed.clientName || ""} · ${reviewed.invoiceNumber || t("draft")}`,
        confirmLabel: label,
        onConfirm: async () => {
          let attempted = false;
          let acknowledged = false;
          try {
            if (blocked()) throw new Error(t("docConflict"));
            const fresh = await read();
            if (blocked() || fresh.status !== "draft" || invoiceIssuanceRevision(fresh) !== invoiceIssuanceRevision(reviewed)) throw new Error(t("docConflict"));
            useWorkspace.getState().setIncomeDraft(key, { busy: true });
            attempted = true;
            await api.request(`${path}/issue`, { method: "POST" });
            acknowledged = true;
            const saved = await read();
            if (saved.status !== "issued") throw new Error(t("docUncertain"));
            if (current()) {
              // Force a clean, previously open editor to load the authoritative status.
              const open = useWorkspace.getState().documentEditors.invoice;
              if (open?.id === id && !open.dirty && !open.busy) useWorkspace.getState().setDocumentEditor("invoice", { id });
              toast.success(locale === "es" ? "Factura emitida" : "Invoice issued");
            }
          } catch (error) {
            const uncertain = acknowledged || attempted && !(error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408);
            if (current() && uncertain) useWorkspace.getState().setIncomeDraft(key, { uncertain: true });
            throw Object.assign(new Error(t(uncertain ? "docUncertain" : attempted ? "docSaveError" : "docConflict")), { retryable: false });
          } finally {
            if (current()) useWorkspace.getState().setIncomeDraft(key, { busy: false });
            void cache.invalidateQueries({ queryKey: ["business", scope] });
          }
        },
      });
    } catch {
      if (current()) toast.error(locale === "es" ? "No se pudo preparar la emisión. Abre la factura y revisa sus datos." : "Could not prepare issuance. Open the invoice and review its details.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const needsReview = editorBlocked && !editor?.busy && !busy && !operation?.busy && !operation?.uncertain;
  return <>
    {needsReview ? <DocumentAction kind="invoice" id={id}>
      <CheckCircle size={16} aria-hidden="true"/>
      {locale === "es" ? "Revisar y emitir" : "Review and issue"}
    </DocumentAction> : <Button type="button" disabled={!id || busy || operation?.busy || operation?.uncertain || editorBlocked} onClick={() => void issue()}>
      {busy ? <LoaderCircle size={16} aria-hidden="true"/> : <CheckCircle size={16} aria-hidden="true"/>}{busy ? t("loading") : label}
    </Button>}
    {!id && <span>{locale === "es" ? "Selecciona una sola factura para emitirla." : "Select one invoice to issue it."}</span>}
    {editorBlocked && <span>{editor?.busy
      ? (locale === "es" ? "Espera a que termine el guardado." : "Wait for saving to finish.")
      : editor?.uncertain
        ? (locale === "es" ? "Comprueba el resultado del último guardado en el editor antes de emitir." : "Check the last save result in the editor before issuing.")
        : (locale === "es" ? "Hay cambios sin guardar. Revisa y guarda la factura antes de emitirla." : "There are unsaved changes. Review and save the invoice before issuing.")}</span>}
    {operation?.uncertain && <span role="alert">{t("docUncertain")}</span>}
  </>;
}

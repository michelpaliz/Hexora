import { useWorkspace, type Destination } from "@/stores/workspace";
import { useLocale } from "@/i18n";

export function TabDraftIndicator({ destination }: { destination: Destination }) {
  const { t } = useLocale();
  const dirty = useWorkspace((s) => {
    const changed = (draft?: { dirty?: boolean; uncertain?: boolean }) => !!(draft?.dirty || draft?.uncertain);
    if (destination === "createInvoice") return changed(s.documentEditors.invoice) || Object.entries(s.incomeDrafts).some(([key, draft]) => key.startsWith("invoicePayment:") && changed(draft));
    if (destination === "createReceipt") return changed(s.documentEditors.receipt);
    if (destination === "createQuotation") return changed(s.documentEditors.quotation);
    if (destination === "businessChat") return Object.values(s.chatDrafts).some(changed);
    if (destination === "telegram") return Object.values(s.telegramDrafts).some(d => !!(d.text || d.attachments?.length || d.uncertain));
    if (destination === "aiChat") return !!s.aiDraft;
    if (destination === "calendar") return !!(s.calendarDraft || s.calendarPrompt || s.calendarFilters.hoursDraft);
    if (destination === "workers") return Object.values(s.workerDrafts).some(changed);
    if (destination === "presupuestos") return Object.entries(s.incomeDrafts).some(([key, draft]) => key.startsWith("proposal:") && changed(draft));
    if (destination === "providers") return changed(s.incomeDrafts.providerEditor);
    if (destination === "services") return changed(s.incomeDrafts.serviceEditor);
    if (destination === "expenses") return changed(s.incomeDrafts.expenseCreate);
    if (destination === "bank") return Object.entries(s.incomeDrafts).some(([key, draft]) => key.startsWith("bank:") && changed(draft));
    if (destination === "emails") return Object.entries(s.incomeDrafts).some(([key, draft]) => key.startsWith("mail:") && changed(draft));
    return changed(s.incomeDrafts[destination]);
  });
  return dirty ? <span className="tab-dirty" role="img" aria-label={t("wizardUnsaved")} title={t("wizardUnsaved")}>•</span> : null;
}

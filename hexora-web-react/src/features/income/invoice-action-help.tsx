import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { entityId } from "@/services/contracts";
import { api } from "@/services/api";
import { parseInvoiceActionHelp } from "./invoice-action-help-contracts";
const helpKeys = {
  item: "invoiceHelpItem",
  checklist: "invoiceHelpChecklist",
  discount: "invoiceHelpDiscount",
  note: "invoiceHelpNote",
  group: "invoiceHelpGroup",
  up: "invoiceHelpUp",
  down: "invoiceHelpDown",
  remove: "invoiceHelpRemove",
  amounts: "invoiceHelpAmounts",
  task: "invoiceHelpTask",
  save: "invoiceHelpSave",
  groupSave: "invoiceHelpGroupSave",
  cancel: "invoiceHelpCancel",
  collapse: "invoiceHelpCollapse",
  groupItem: "invoiceHelpGroupItem",
  groupEdit: "invoiceHelpGroupEdit",
  ungroup: "invoiceHelpUngroup",
  groupDelete: "invoiceHelpGroupDelete",
} as const;
export type InvoiceAction = keyof typeof helpKeys;
const HelpContext = createContext<Record<string, string>>({});
export function InvoiceActionHelpProvider({
  enabled = true,
  children,
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const { business, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const query = useQuery({
    queryKey: ["business", scope, "invoice-action-help", locale],
    enabled: enabled && canWriteDocuments,
    queryFn: async ({ signal }) =>
      parseInvoiceActionHelp(
        await api.request(
          `/invoices/manual-editor/capabilities?${new URLSearchParams({ lang: locale, groupId })}`,
          { signal },
        ),
        groupId,
        locale,
        t("invoiceHelpExample"),
        t("invoiceHelpRecommended"),
      ),
    staleTime: 300_000,
    retry: false,
  });
  return (
    <HelpContext.Provider value={enabled ? query.data || {} : {}}>
      {children}
    </HelpContext.Provider>
  );
}
function useActionHelp(action: InvoiceAction) {
  const { t } = useLocale();
  const remote = useContext(HelpContext);
  return (
    (["item", "checklist", "note"].includes(action) && remote[action]) ||
    t(helpKeys[action])
  );
}
export function InvoiceActionButton({
  action,
  ...props
}: ComponentProps<typeof Button> & { action: InvoiceAction }) {
  const help = useActionHelp(action);
  return (
    <Help label={help} className="invoice-action-tooltip">
      <Button {...props} />
    </Help>
  );
}
function GuideEntry({
  action,
  label,
}: {
  action: InvoiceAction;
  label: string;
}) {
  const help = useActionHelp(action);
  return (
    <div className="invoice-context-chip">
      <dt>{label}</dt>
      <dd>{help}</dd>
    </div>
  );
}
export function InvoiceActionGuide() {
  const { t } = useLocale();
  const entries = [
    ["item", "invoiceItem"],
    ["checklist", "invoiceChecklist"],
    ["discount", "docDiscount"],
    ["note", "invoiceNote"],
    ["group", "invoiceNewGroup"],
    ["up", "invoiceMoveUp"],
    ["down", "invoiceMoveDown"],
    ["remove", "docRemove"],
    ["amounts", "invoiceLineAmounts"],
    ["task", "invoiceChecklistAdd"],
    ["groupItem", "docAddLine"],
    ["groupEdit", "invoiceEditGroup"],
    ["ungroup", "invoiceUngroup"],
    ["groupDelete", "invoiceHelpDeleteGroup"],
    ["collapse", "invoiceHelpCollapseLabel"],
    ["groupSave", "save"],
    ["cancel", "cancel"],
    ["save", "invoiceSaveDraft"],
  ] as const;
  return (
    <details className="invoice-action-guide">
      <summary aria-label={t("invoiceHelpGuide")} title={t("invoiceHelpGuide")}><Info size={18} aria-hidden="true" /></summary>
      <dl>
        {entries.map(([action, key]) => (
          <GuideEntry key={action} action={action} label={t(key)} />
        ))}
      </dl>
    </details>
  );
}

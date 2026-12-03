import { confirmMessage } from "@/components/confirmation";
import {
  CalendarDays,
  Building2,
  Folder,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { RowActions } from "@/components/row-actions";
import { invoiceLineAmounts } from "./invoice-draft-totals";
import { formatMoney } from "@/features/invoices/summary";
import { useState } from "react";
import { useLocale } from "@/i18n";
import { InvoiceActionButton as Button } from "./invoice-action-help";
import { EditingSurface } from "@/components/surfaces";
import { type EditorLine, validDate } from "./document-contracts";
import {
  createInvoiceGroup,
  matchingInvoiceGroup,
  updateInvoiceGroup,
  removeInvoiceGroup,
  moveInvoiceSibling,
  type GroupKind,
} from "./invoice-groups";
export function InvoiceGroupForm({
  group,
  lines,
  change,
  close,
  initialKind = "date",
  fixedKind = false,
  select,
}: {
  group?: EditorLine;
  initialKind?: GroupKind;
  fixedKind?: boolean;
  select?: (id: string) => void;
  lines: EditorLine[];
  change: (lines: EditorLine[]) => void;
  close: () => void;
}) {
  const { t } = useLocale();
  const [kind, setKind] = useState<GroupKind>(
    (group?.raw.groupKind as GroupKind) || initialKind,
  );
  const [value, setValue] = useState(
    String(group?.raw.groupValue || group?.raw.title || ""),
  );
  return (
    <EditingSurface className="document-section invoice-group-form">
      <h3>{t(group ? "invoiceEditGroup" : "invoiceNewGroup")}</h3>
      <label>
        {t("invoiceGroupKind")}
        <select
          disabled={!!group || fixedKind}
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as GroupKind);
            setValue("");
          }}
        >
          <option value="date">{t("invoiceServiceDate")}</option>
          <option value="unit">{t("invoiceProperty")}</option>
          <option value="custom">{t("invoiceCustomGroup")}</option>
        </select>
      </label>
      <label>
        {t("invoiceGroupValue")}
        <input
          maxLength={100}
          autoFocus
          type={kind === "date" ? "date" : "text"}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <p>{t("invoiceInheritanceHint")}</p>
      <div className="actions">
        <Button
          action="groupSave"
          type="button"
          disabled={
            !value.trim() ||
            value.length > 100 ||
            (kind === "date" && !validDate(value)) ||
            !!(
              group &&
              matchingInvoiceGroup(lines, kind, value) &&
              matchingInvoiceGroup(lines, kind, value)?.key !== group.key
            )
          }
          onClick={async () => {
            if (
              group &&
              kind !== "custom" &&
              value !== group.raw.groupValue &&
              !(await confirmMessage(t("invoiceInheritanceConfirm"), "apply"))
            )
              return;
            const existing = !group && matchingInvoiceGroup(lines, kind, value);
            const next =
              group || existing || createInvoiceGroup(kind, value.trim());
            change(
              group
                ? updateInvoiceGroup(lines, group, value.trim())
                : existing
                  ? lines
                  : [...lines, next],
            );
            select?.(next.key);
            close();
          }}
        >
          {t("save")}
        </Button>
        <Button action="cancel" type="button" variant="ghost" onClick={close}>
          {t("cancel")}
        </Button>
      </div>
    </EditingSurface>
  );
}
export function InvoiceGroupHeader({
  group,
  lines,
  change,
  add,
  edit,
  collapsed,
  toggle,
  select,
  selected,
  currency = "EUR",
}: {
  group: EditorLine;
  lines: EditorLine[];
  change: (lines: EditorLine[]) => void;
  add: () => void;
  edit: () => void;
  collapsed: boolean;
  toggle: () => void;
  select: () => void;
  selected: boolean;
  currency?: string;
}) {
  const { t, locale } = useLocale();
  const members = lines.filter(
    (l) => l.raw.parentGroupId === group.raw.blockId,
  );
  const items = members.filter((l) => l.raw.type === "item");
  const amounts = items
    .filter((l) => l.raw.isBillable !== false)
    .map(invoiceLineAmounts);
  const subtotal = amounts.every((a) => a !== null)
    ? amounts.reduce((sum, a) => sum + (a?.subtotal ?? 0), 0)
    : null;
  const Icon =
    group.raw.groupKind === "date"
      ? CalendarDays
      : group.raw.groupKind === "unit"
        ? Building2
        : Folder;
  const title =
    group.raw.groupKind === "date" && validDate(String(group.raw.groupValue))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "long",
          timeZone: "UTC",
        }).format(new Date(String(group.raw.groupValue)))
      : String(
          group.raw.title || (locale === "es" ? "Sin grupo" : "Ungrouped"),
        );
  return (
    <div className="invoice-group-header" data-selected={selected || undefined}>
      <Button
        action="collapse"
        type="button"
        variant="ghost"
        aria-label={`${locale === "es" ? "Grupo" : "Group"}: ${title}`}
        aria-expanded={!collapsed}
        onClick={toggle}
      >
        {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
        <Icon size={18} />
        <span>
          {title}
          <small>
            {items.length} {t("invoiceConceptCount")}
            {subtotal !== null
              ? ` · ${locale === "es" ? "Subtotal" : "Subtotal"}: ${formatMoney(subtotal, currency, locale)}`
              : ""}
          </small>
        </span>
      </Button>
      <Button action="groupItem" type="button" variant="ghost" onClick={add}>
        {t("docAddLine")}
      </Button>
      <RowActions name={`${locale === "es" ? "Grupo" : "Group"}: ${title}`}>
        <button role="menuitem" type="button" onClick={select}>
          {locale === "es" ? "Usar este grupo" : "Use this group"}
        </button>
        <button role="menuitem" type="button" onClick={edit}>
          {t("invoiceEditGroup")}
        </button>
        {!group.raw.uiDerived && (
          <>
            <button
              role="menuitem"
              type="button"
              onClick={() => change(moveInvoiceSibling(lines, group.key, -1))}
            >
              {t("invoiceMoveUp")}
            </button>
            <button
              role="menuitem"
              type="button"
              onClick={() => change(moveInvoiceSibling(lines, group.key, 1))}
            >
              {t("invoiceMoveDown")}
            </button>
          </>
        )}
        <button
          role="menuitem"
          type="button"
          disabled={!!group.raw.uiDerived && members.length > 0}
          onClick={async () => {
            if (
              !members.length ||
              (await confirmMessage(locale === "es"
                  ? "¿Eliminar el grupo? Se conservará todo su contenido sin agrupar."
                  : "Remove this group? All its content will be kept outside the group.", "delete"))
            )
              change(removeInvoiceGroup(lines, group));
          }}
        >
          {locale === "es" ? "Eliminar grupo" : "Remove group"}
        </button>
      </RowActions>
    </div>
  );
}

import { AnimatedCollapse } from "@/components/motion/animated-collapse";
import { useAutosizeTextarea } from "@/components/chat/use-autosize-textarea";
import { confirmMessage } from "@/components/confirmation";
import { useLayoutEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  ListPlus,
  MoreHorizontal,
} from "lucide-react";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { formatMoney } from "@/features/invoices/summary";
import { newLine, validDate, type EditorLine } from "./document-contracts";
import {
  moveInvoiceMember,
  isGroup,
  moveInvoiceSibling,
} from "./invoice-groups";
import { invoiceLineAmounts } from "./invoice-draft-totals";
export function InvoiceLineItem({
  allowGrouping = true,
  line,
  index,
  lines,
  setLines,
  expanded,
  setExpanded,
  currency,
}: {
  line: EditorLine;
  index: number;
  lines: EditorLine[];
  setLines: (lines: EditorLine[]) => void;
  expanded: boolean;
  setExpanded: (open: boolean) => void;
  currency: string;
  allowGrouping?: boolean;
}) {
  const { t, locale } = useLocale();
  const menu = useRef<HTMLDetailsElement>(null);
  const header = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (expanded) header.current?.scrollIntoView({block: "nearest", inline: "nearest"});
  }, [expanded]);
  const groups = lines.filter(isGroup);
  const concepts = Array.isArray(line.raw.conceptItems)
    ? (line.raw.conceptItems.filter((v) => typeof v === "string") as string[])
    : [];
  const conceptRef = useRef<HTMLTextAreaElement>(null);
  const detailRef = useRef<HTMLTextAreaElement>(null);
  useAutosizeTextarea(conceptRef, concepts.join("\n"));
  useAutosizeTextarea(detailRef, line.description);
  const [organizationOpen, setOrganizationOpen] = useState(false);
  const invalidServiceDate = !!line.raw.serviceDate && !validDate(String(line.raw.serviceDate));
  const title =
    concepts.find((v) => v.trim())?.trim() ||
    line.description.trim() ||
    t("invoiceNewConcept");
  const amounts = invoiceLineAmounts(line);
  const money = (value: number | undefined) =>
    formatMoney(value ?? null, currency, locale);
  const patch = (change: Partial<EditorLine>) =>
    setLines(
      lines.map((item) =>
        item.key === line.key ? { ...item, ...change } : item,
      ),
    );
  const raw = (change: Record<string, unknown>) =>
    patch({ raw: { ...line.raw, ...change } });
  const siblings = lines.filter(
    (l) => (l.raw.parentGroupId || null) === (line.raw.parentGroupId || null),
  );
  const moveGroup = (id: string) => {
    setLines(moveInvoiceMember(lines, line.key, id));
  };
  const openOrganization = () => {
    setExpanded(true);
    setOrganizationOpen(true);
    requestAnimationFrame(() =>
      document.getElementById(`group-${line.key}`)?.focus(),
    );
  };
  return (
    <article
      className="invoice-line-card"
      data-expanded={expanded}
      data-grouped={!!line.raw.parentGroupId || undefined}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("application/x-hexora-invoice-line"))
          e.preventDefault();
      }}
      onDrop={(e) => {
        const key = e.dataTransfer.getData("application/x-hexora-invoice-line");
        const source = siblings.find((l) => l.key === key);
        if (!source) return;
        e.preventDefault();
        setLines(
          moveInvoiceSibling(
            lines,
            key,
            siblings.indexOf(line) - siblings.indexOf(source),
          ),
        );
      }}
    >
      <header ref={header} className="invoice-item-header" onClick={event => {
        if (!(event.target as HTMLElement).closest("button, summary, details, a, input")) setExpanded(!expanded);
      }}>
        <Help label={t("invoiceDrag")}>
          <button
            type="button"
            className="invoice-drag-handle"
            draggable
            aria-label={t("invoiceDrag")}
            onDragStart={(e) => {
              e.dataTransfer.setData(
                "application/x-hexora-invoice-line",
                line.key,
              );
              e.dataTransfer.effectAllowed = "move";
            }}
          >
            <GripVertical size={18} />
          </button>
        </Help>
        <ListPlus size={18} aria-hidden="true" />
        <div className="invoice-item-title">
          <strong title={title}>{title}</strong>
          <small>
            {line.quantity} {line.unit} ×{" "}
            {formatMoney(line.price, currency, locale)}
            {line.raw.conceptTitle ? ` · ${line.raw.conceptTitle}` : ""}
            {line.raw.isBillable === false ? ` · ${t("invoiceExcluded")}` : ""}
          </small>
        </div>
        <div className="invoice-item-total">
          <strong>{money(amounts?.total)}</strong>

        </div>
        <details
          ref={menu}
          className="invoice-item-menu"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              menu.current?.removeAttribute("open");
              menu.current?.querySelector("summary")?.focus();
            }
          }}
        >
          <summary
            aria-label={`${t("invoiceItemActions")} ${index + 1}`}
            title={t("invoiceItemActions")}
          >
            <MoreHorizontal size={18} />
          </summary>
          <div
            className="invoice-item-menu-content"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("button"))
                menu.current?.removeAttribute("open");
            }}
          >
            <Button
              type="button"
              variant="ghost"
              onClick={() => setExpanded(true)}
            >
              {t("invoiceEditItem")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                const copy = structuredClone(line);
                copy.key = newLine("invoice").key;
                delete copy.raw.id;
                delete copy.raw._id;
                copy.raw.blockId = copy.key;
                setLines([
                  ...lines.slice(0, index + 1),
                  copy,
                  ...lines.slice(index + 1),
                ]);
              }}
            >
              {t("invoiceDuplicate")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={siblings[0] === line}
              onClick={() => setLines(moveInvoiceSibling(lines, line.key, -1))}
            >
              {t("invoiceMoveUp")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={siblings.at(-1) === line}
              onClick={() => setLines(moveInvoiceSibling(lines, line.key, 1))}
            >
              {t("invoiceMoveDown")}
            </Button>
            {allowGrouping && (
              <Button type="button" variant="ghost" onClick={openOrganization}>
                {t("invoiceMoveToGroup")}
              </Button>
            )}
            {!!line.raw.parentGroupId && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => moveGroup("")}
              >
                {t("invoiceRemoveFromGroup")}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => raw({ isBillable: line.raw.isBillable === false })}
            >
              {t(
                line.raw.isBillable === false
                  ? "invoiceInclude"
                  : "invoiceExclude",
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={async () => {
                if ((await confirmMessage(t("docRemoveConfirm"), "delete")))
                  setLines(lines.filter((item) => item.key !== line.key));
              }}
            >
              {t("docRemove")}
            </Button>
          </div>
        </details>
        <Help label={t(expanded ? "collapse" : "invoiceEditItem")}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${t("invoiceEditItem")} ${index + 1}`}
            aria-expanded={expanded}
            aria-controls={`line-${line.key}`}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </Button>
        </Help>
      </header>
      <AnimatedCollapse open={expanded} keepMounted>
      <div
        id={`line-${line.key}`}
        className="invoice-item-editor"
      >
        <fieldset className="invoice-item-content">
          <legend>{t("invoiceContent")}</legend>
          <label>
            {t("invoiceWorkConcept")}
            <textarea ref={conceptRef} rows={1} placeholder={t("invoiceWorkConcept")}
              aria-label={`${t("invoiceWorkConcept")} ${index + 1}`}
              value={concepts.join("\n")}
              onChange={(e) => {
                const items = e.target.value.split("\n");
                raw({
                  conceptItems: items,
                  isCompositeConcept: items.filter((v) => v.trim()).length > 1,
                });
              }}
            />
          </label>
          <label>
            {t("invoiceDetail")}
            <textarea ref={detailRef} rows={1} placeholder={t("invoiceDetail")}
              aria-label={`${t("docDescription")} ${index + 1}`}
              value={line.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </label>
        </fieldset>
        <fieldset className="invoice-item-financial">
          <legend>{t("invoiceFinancial")}</legend>
          {(
            [
              ["quantity", "docQuantity"],
              ["unit", "docUnit"],
              ["price", "docPrice"],
              ["discount", "docDiscount"],
              ["tax", "invoiceVat"],
            ] as const
          ).map(([field, label]) => (
            <label key={field}>
              {t(label)}
              {field === "tax" ? " (%)" : field === "price" ? ` (${currency})` : ""}
              <input
                aria-label={`${t(label)} ${index + 1}`}
                inputMode={field === "unit" ? "text" : "decimal"}
                value={line[field]}
                onChange={(e) =>
                  patch({
                    [field]: e.target.value,
                    numericDirty: line.numericDirty || field !== "unit",
                  })
                }
              />
            </label>
          ))}

        </fieldset>
        <details className="invoice-organization" open={organizationOpen || invalidServiceDate} onToggle={event => setOrganizationOpen(event.currentTarget.open)}>
          <summary>{t("invoiceOrganization")}<span>{[line.raw.conceptTitle, String(line.raw.serviceDate || "").slice(0, 10)].filter(Boolean).join(" · ")}</span></summary>
        <fieldset className="invoice-item-organization" onInvalid={() => setOrganizationOpen(true)}>
          <legend className="sr-only">{t("invoiceOrganization")}</legend>
          <label>
            {t("invoiceProperty")}
            <input
              aria-label={`${t("invoiceProperty")} ${index + 1}`}
              value={String(line.raw.conceptTitle || "")}
              onChange={(e) => raw({ conceptTitle: e.target.value })}
            />
          </label>
          <label>
            {t("invoiceServiceDate")}
            <input
              type="date"
              aria-invalid={invalidServiceDate || undefined}
              aria-label={`${t("invoiceServiceDate")} ${index + 1}`}
              value={String(line.raw.serviceDate || "").slice(0, 10)}
              onChange={(e) =>
                raw({
                  serviceDate: e.target.value || null,
                  serviceDateCleared: !e.target.value,
                })
              }
            />
          </label>
          {allowGrouping && (
            <label>
              {t("invoiceMembership")}
              <select
                id={`group-${line.key}`}
                aria-label={`${t("invoiceMembership")} ${index + 1}`}
                value={String(line.raw.parentGroupId || "")}
                onChange={(e) => moveGroup(e.target.value)}
              >
                <option value="">{t("invoiceNoGroup")}</option>
                {groups.map((group) => (
                  <option key={group.key} value={String(group.raw.blockId)}>
                    {String(group.raw.title)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </fieldset>
        </details>
          <div className="invoice-amount-strip">
            <span>
              {t("invoiceBase")} <strong>{money(amounts?.subtotal)}</strong>
            </span>
            <span>
              {t("invoiceVat")} <strong>{money(amounts?.taxTotal)}</strong>
            </span>
            <span>
              {t("invoiceTotal")} <strong>{money(amounts?.total)}</strong>
            </span>
          </div>
      </div>
      </AnimatedCollapse>
    </article>
  );
}

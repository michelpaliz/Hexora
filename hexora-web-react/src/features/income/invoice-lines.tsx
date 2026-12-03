import { confirmMessage } from "@/components/confirmation";
import { InvoicePayment } from "./invoice-payment";
import { useWorkspace } from "@/stores/workspace";
import { useState } from "react";
import {
  ListPlus,
  ListChecks,
  FolderPlus,
  Percent,
  Plus,
  Save,
  StickyNote,
  Trash2,
} from "lucide-react";
import { useLocale } from "@/i18n";
import {
  InvoiceActionButton as Button,
  InvoiceActionGuide,
  InvoiceActionHelpProvider,
} from "./invoice-action-help";
import { EditingSurface, Toolbar } from "@/components/surfaces";
import { editableLine, newLine, type DocumentForm } from "./document-contracts";
import "./invoice-lines.css";
import { InvoiceGroupForm, InvoiceGroupHeader } from "./invoice-group-controls";
import {
  isGroup,
  inheritGroup,
  orderedInvoiceLines,
  derivedInvoiceLines,
  stripDerivedGroups,
  moveInvoiceMember,
  type GroupKind,
} from "./invoice-groups";
import { InvoiceLineItem } from "./invoice-line-item";
import { InvoiceAmountSummary } from "./invoice-amount-summary";
import type { EditorLine } from "./document-contracts";

export function InvoiceLines({
  kind = "invoice",
  form,
  change,
  save,
  canSave,
  busy,
  error,
  dirty,
  initiallyExpanded = false,
}: {
  kind?: "invoice" | "quotation";
  form: DocumentForm;
  change: (patch: Partial<DocumentForm>) => void;
  save: () => void;
  canSave: boolean;
  busy: boolean;
  error?: string;
  dirty: boolean;
  initiallyExpanded?: boolean;
}) {
  const { t, locale } = useLocale();
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      form.lines.map((line) => [
        line.key,
        initiallyExpanded ||
          (!line.description && !Array.isArray(line.raw.conceptItems)),
      ]),
    ),
  );
  const [notesOpen, setNotesOpen] = useState(!!form.notes);
  const [groupEditor, setGroupEditor] = useState<EditorLine | "new" | null>(
    null,
  );
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [selectedGroup, setSelectedGroup] = useState("");
  const [creationKind, setCreationKind] = useState<GroupKind>("date");
  const mode = form.groupingMode || "none";
  const derived =
    kind === "invoice" && ["date", "unit", "custom"].includes(mode);
  const lines: EditorLine[] = derived
    ? derivedInvoiceLines(form.lines, mode as GroupKind, form.pendingGroups)
    : form.lines;
  const groups = lines.filter(isGroup);
  const groupingEnabled = kind === "invoice" && mode !== "none";
  const setLines = (next: EditorLine[]) => {
    if (busy) return;
    if (
      !form.source &&
      next.filter(isGroup).length > lines.filter(isGroup).length
    ) {
      next = next.filter(
        (l) =>
          !(
            l.raw.type === "item" &&
            !l.description &&
            l.quantity === "1" &&
            l.price === "0" &&
            l.discount === "0" &&
            l.tax === "21" &&
            l.unit === "unit" &&
            Object.keys(l.raw).every((k) => ["type", "blockId"].includes(k))
          ),
      );
    }
    if (derived)
      change({
        lines: stripDerivedGroups(next),
        pendingGroups: next
          .filter(
            (l) =>
              isGroup(l) &&
              !next.some((m) => m.raw.parentGroupId === l.raw.blockId),
          )
          .map((l) => ({ ...l, raw: { ...l.raw, uiDerived: true } })),
      });
    else
      change({ lines: mode === "explicit" ? orderedInvoiceLines(next) : next });
  };
  const add = (
    group?: EditorLine,
    type: "item" | "note" | "checklist" = "item",
  ) => {
    const base = newLine("invoice");
    const line = inheritGroup(
      type === "item"
        ? base
        : {
            ...base,
            raw: {
              type,
              blockId: base.key,
              isBillable: false,
              ...(type === "note"
                ? { text: "" }
                : { title: "", items: [{ text: "", checked: false }] }),
            },
          },
      group,
    );
    setLines([...lines, line]);
    setExpanded({ ...expanded, [line.key]: true });
    if (group) {
      setSelectedGroup(group.key);
      setCollapsed({ ...collapsed, [String(group.raw.blockId)]: false });
    }
  };
  const selected = groups.find((g) => g.key === selectedGroup);
  const memberSelect = (line: EditorLine, index: number) =>
    mode === "explicit" && (
      <label>
        {locale === "es" ? "Grupo" : "Group"}
        <select
          aria-label={`${locale === "es" ? "Grupo" : "Group"} ${index + 1}`}
          value={String(line.raw.parentGroupId || "")}
          onChange={(e) =>
            setLines(moveInvoiceMember(lines, line.key, e.target.value))
          }
        >
          <option value="">{t("invoiceIndependentLines")}</option>
          {groups.map((g) => (
            <option key={g.key} value={String(g.raw.blockId)}>
              {String(g.raw.title)}
            </option>
          ))}
        </select>
      </label>
    );
  const patchRaw = (key: string, patch: Record<string, unknown>) =>
    change({
      lines: form.lines.map((line) =>
        line.key === key ? { ...line, raw: { ...line.raw, ...patch } } : line,
      ),
    });
  const currency = form.currency || form.source?.currency || "EUR";
  return (
    <InvoiceActionHelpProvider enabled={kind === "invoice"}>
      <div className="invoice-lines-workspace">
        <Toolbar className="invoice-line-toolbar" aria-label={t("docLines")}>
          <Button
            action="item"
            type="button"
            variant="default"
            onClick={() => add(selected)}
          >
            <ListPlus size={18} aria-hidden="true" />
            {t("invoiceItem")}
          </Button>
          <Button
            action="checklist"
            type="button"
            variant="ghost"
            onClick={() => add(selected, "checklist")}
          >
            <ListChecks size={18} aria-hidden="true" />
            {t("invoiceChecklist")}
          </Button>
          <Button
            action="discount"
            type="button"
            variant="ghost"
            onClick={() =>
              setExpanded(
                Object.fromEntries(form.lines.map((line) => [line.key, true])),
              )
            }
          >
            <Percent size={18} aria-hidden="true" />
            {t("docDiscount")}
          </Button>
          <Button
            action="note"
            type="button"
            variant="ghost"
            onClick={() => add(selected, "note")}
          >
            <StickyNote size={18} aria-hidden="true" />
            {t("invoiceNote")}
          </Button>
          {groupingEnabled && (
            <Button
              action="group"
              type="button"
              variant="ghost"
              onClick={() => setGroupEditor("new")}
            >
              <FolderPlus size={18} aria-hidden="true" />
              {t("invoiceNewGroup")}
            </Button>
          )}
          {kind === "invoice" && <InvoiceActionGuide />}
        </Toolbar>
        {kind === "invoice" && (
          <div className="invoice-structure-controls">
            <label>
              {locale === "es" ? "Estructura" : "Structure"}
              <select
                aria-label={locale === "es" ? "Estructura" : "Structure"}
                value={mode}
                disabled={
                  busy || !!form.source || groups.some((g) => !g.raw.uiDerived)
                }
                onChange={(e) => {
                  change({ groupingMode: e.target.value, pendingGroups: [] });
                  setSelectedGroup("");
                }}
              >
                {[
                  ["none", locale === "es" ? "Sin grupos" : "No groups"],
                  ["date", t("invoiceServiceDate")],
                  ["unit", t("invoiceProperty")],
                  ["custom", t("invoiceCustomGroup")],
                  [
                    "explicit",
                    locale === "es"
                      ? "Grupos independientes"
                      : "Independent groups",
                  ],
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {groupingEnabled && (
              <label>
                {locale === "es" ? "Añadir contenido a" : "Add content to"}
                <select
                  aria-label={
                    locale === "es" ? "Añadir contenido a" : "Add content to"
                  }
                  value={selected?.key || ""}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                >
                  <option value="">{t("invoiceIndependentLines")}</option>
                  {groups.map((g) => (
                    <option key={g.key} value={g.key}>
                      {String(g.raw.title)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {derived && (
              <small>
                {locale === "es"
                  ? "Agrupación visual por valores. Los grupos vacíos se conservan solo durante la edición; para guardarlos, usa grupos independientes en una factura nueva."
                  : "Visual grouping follows item values. Empty groups stay in this editing session; use independent groups in a new invoice to save them."}
              </small>
            )}
          </div>
        )}
        {groupEditor && (
          <InvoiceGroupForm
            key={groupEditor === "new" ? "new" : groupEditor.key}
            group={groupEditor === "new" ? undefined : groupEditor}
            lines={lines}
            initialKind={derived ? (mode as GroupKind) : creationKind}
            fixedKind={derived}
            select={(id) => {
              setSelectedGroup(id);
              setCollapsed({ ...collapsed, [id]: false });
              const group = lines.find((g) => g.key === id);
              if (group) setCreationKind(group.raw.groupKind as GroupKind);
            }}
            change={setLines}
            close={() => setGroupEditor(null)}
          />
        )}
        {kind === "invoice" && !groups.length && (
          <p className="invoice-lines-caption">
            {t("invoiceIndependentLines")}
          </p>
        )}
        {lines.map((line, index) =>
          isGroup(line) ? (
            <InvoiceGroupHeader
              key={line.key}
              group={line}
              lines={lines}
              change={setLines}
              add={() => add(line)}
              selected={selectedGroup === line.key}
              select={() => setSelectedGroup(line.key)}
              currency={currency}
              edit={() => setGroupEditor(line)}
              collapsed={!!collapsed[String(line.raw.blockId)]}
              toggle={() =>
                setCollapsed({
                  ...collapsed,
                  [String(line.raw.blockId)]:
                    !collapsed[String(line.raw.blockId)],
                })
              }
            />
          ) : collapsed[String(line.raw.parentGroupId)] ? null : !editableLine(
              line,
              "invoice",
            ) ? (
            line.raw.type === "checklist" ? (
              <EditingSurface className="invoice-checklist-card" key={line.key}>
                {memberSelect(line, index)}
                <header>
                  <h3>
                    <ListChecks size={18} aria-hidden="true" />
                    {t("invoiceChecklist")}
                  </h3>
                  <Button
                    action="remove"
                    type="button"
                    variant="ghost"
                    onClick={async () => {
                      if ((await confirmMessage(t("docRemoveConfirm"), "delete")))
                        change({
                          lines: form.lines.filter(
                            (item) => item.key !== line.key,
                          ),
                        });
                    }}
                  >
                    {t("docRemove")}
                  </Button>
                </header>
                <label>
                  {t("invoiceChecklistTitle")}
                  <input
                    aria-label={`${t("invoiceChecklistTitle")} ${index + 1}`}
                    value={String(line.raw.title || "")}
                    onChange={(event) =>
                      patchRaw(line.key, { title: event.target.value })
                    }
                  />
                </label>
                {(Array.isArray(line.raw.items) ? line.raw.items : []).map(
                  (
                    item: { text?: string; checked?: boolean },
                    itemIndex: number,
                  ) => (
                    <div className="invoice-checklist-item" key={itemIndex}>
                      <input
                        type="checkbox"
                        aria-label={`${t("invoiceChecklistDone")} ${index + 1}.${itemIndex + 1}`}
                        checked={!!item.checked}
                        onChange={(event) =>
                          patchRaw(line.key, {
                            items: (
                              line.raw.items as Record<string, unknown>[]
                            ).map((value, i) =>
                              i === itemIndex
                                ? { ...value, checked: event.target.checked }
                                : value,
                            ),
                          })
                        }
                      />
                      <input
                        aria-label={`${t("invoiceChecklistTask")} ${index + 1}.${itemIndex + 1}`}
                        value={item.text || ""}
                        onChange={(event) =>
                          patchRaw(line.key, {
                            items: (
                              line.raw.items as Record<string, unknown>[]
                            ).map((value, i) =>
                              i === itemIndex
                                ? { ...value, text: event.target.value }
                                : value,
                            ),
                          })
                        }
                      />
                      <Button
                        action="remove"
                        type="button"
                        variant="ghost"
                        title={t("docRemove")}
                        aria-label={`${t("docRemove")} ${index + 1}.${itemIndex + 1}`}
                        onClick={() =>
                          patchRaw(line.key, {
                            items: (line.raw.items as unknown[]).filter(
                              (_, i) => i !== itemIndex,
                            ),
                          })
                        }
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </Button>
                    </div>
                  ),
                )}
                <Button
                  action="task"
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    patchRaw(line.key, {
                      items: [
                        ...(Array.isArray(line.raw.items)
                          ? line.raw.items
                          : []),
                        { text: "", checked: false },
                      ],
                    })
                  }
                >
                  <Plus size={16} aria-hidden="true" />
                  {t("invoiceChecklistAdd")}
                </Button>
              </EditingSurface>
            ) : (
              <EditingSurface
                key={line.key}
                className="document-section invoice-information-block"
              >
                {memberSelect(line, index)}
                <label>
                  {line.raw.type === "worker"
                    ? locale === "es"
                      ? "Trabajador (histórico)"
                      : "Worker (historical)"
                    : t("invoiceNote")}
                  <textarea
                    aria-label={`${line.raw.type === "worker" ? "Worker" : t("invoiceNote")} ${index + 1}`}
                    value={String(
                      line.raw.type === "worker"
                        ? line.raw.name || ""
                        : line.raw.text || line.raw.title || "",
                    )}
                    onChange={(e) =>
                      patchRaw(line.key, {
                        [line.raw.type === "worker"
                          ? "name"
                          : line.raw.type === "note"
                            ? "text"
                            : "title"]: e.target.value,
                      })
                    }
                  />
                </label>
                <Button
                  action="remove"
                  type="button"
                  variant="ghost"
                  onClick={async () => {
                    if ((await confirmMessage(t("docRemoveConfirm"), "delete")))
                      setLines(lines.filter((l) => l.key !== line.key));
                  }}
                >
                  {t("docRemove")}
                </Button>
              </EditingSurface>
            )
          ) : (
            <InvoiceLineItem
              allowGrouping={kind === "invoice" && mode === "explicit"}
              key={line.key}
              line={line}
              index={index}
              lines={lines}
              setLines={setLines}
              expanded={!!expanded[line.key]}
              setExpanded={(open) =>
                setExpanded({ ...expanded, [line.key]: open })
              }
              currency={currency}
            />
          ),
        )}
        <Button
          action="item"
          type="button"
          variant="ghost"
          className="invoice-add-concept"
          onClick={() => add()}
        >
          <Plus size={18} aria-hidden="true" />
          {t("docAddLine")}
        </Button>
        {groupingEnabled && (
          <Button
            action="group"
            type="button"
            variant="ghost"
            onClick={() => {
              if (
                mode === "date" ||
                groups.some((g) => g.raw.groupKind === "date")
              )
                setCreationKind("date");
              setGroupEditor("new");
            }}
          >
            <FolderPlus size={18} aria-hidden="true" />
            {mode === "date" || groups.some((g) => g.raw.groupKind === "date")
              ? locale === "es"
                ? "Añadir otro grupo de fecha"
                : "Add another date group"
              : t("invoiceNewGroup")}
          </Button>
        )}
        <Button
          action="note"
          type="button"
          variant="ghost"
          aria-expanded={notesOpen}
          onClick={() => setNotesOpen(!notesOpen)}
        >
          {t("docNotes")}
        </Button>
        {notesOpen && (
          <EditingSurface className="document-section invoice-line-notes">
            <label>
              {t("docNotes")}
              <textarea
                aria-label={t("docNotes")}
                value={form.notes}
                onChange={(event) => change({ notes: event.target.value })}
              />
            </label>
          </EditingSurface>
        )}
        {kind === "invoice" && (
          <InvoicePayment
            form={form}
            disabled={busy || dirty}
            onSaved={(source) => {
              const current = useWorkspace.getState().documentEditors.invoice;
              if (current?.form && current.id === (source._id || source.id))
                useWorkspace.getState().setDocumentEditor("invoice", {
                  ...current,
                  form: { ...current.form, source },
                });
            }}
          />
        )}
        <div className="invoice-lines-summary">
          <Button
            action="save"
            type="button"
            variant="secondary"
            disabled={!canSave || busy}
            onClick={save}
          >
            <Save size={17} aria-hidden="true" />
            {t(
              busy
                ? "docSaving"
                : form.source?.status === "issued"
                  ? "save"
                  : "invoiceSaveDraft",
            )}
          </Button>
          <span className="invoice-draft-status" role="status">
            {form.lines.filter((line) => editableLine(line, "invoice")).length}{" "}
            {t("invoiceConceptCount")} ·{" "}
            {form.source?.status === "issued" && !dirty && !busy
              ? locale === "es"
                ? "Cambios guardados"
                : "Changes saved"
              : t(
                  busy
                    ? "invoiceDraftSaving"
                    : dirty || !form.source
                      ? "invoiceDraftUnsaved"
                      : "invoiceDraftSaved",
                )}
          </span>
          <InvoiceAmountSummary form={form} />
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    </InvoiceActionHelpProvider>
  );
}

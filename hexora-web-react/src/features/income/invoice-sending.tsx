import { SendingProgress } from "./sending-progress";
import { MailHtml } from "@/features/emails/mail-html";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { DateRangeFilter } from "@/components/date-range-filter";
import { useState, useEffect, useRef, type ReactNode } from "react";
import "./invoice-sending.css";
import { SendingAttachment } from "./sending-attachment";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  ChevronDown,
  FileText,
  Mail,
  RefreshCw,
  Search,
  Settings,
  TriangleAlert,
  Users,
} from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { entityId } from "@/services/contracts";
import { api, ApiError } from "@/services/api";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { formatMoney } from "@/features/invoices/summary";
import {
  parseSendingInvoices,
  recipientSchema,
  recipientEmail,
  recommendationsSchema,
  renderMail,
  sent,
  inProgress,
  sendKey,
  sendOutcome,
  type SendingInvoice,
} from "./sending-contracts";

type Group = {
  id: string;
  name: string;
  email: string;
  rows: SendingInvoice[];
};
type Prepared = {
  group: Group;
  subject: string;
  text?: string;
  html?: string;
  templateId?: string;
  locale: string;
};
const empty = {};
function ReviewDialog({
  children,
  onCancel,
  title,
}: {
  children: ReactNode;
  onCancel: () => void;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sending-review"
      aria-label={title}
      onCancel={onCancel}
    >
      {children}
    </dialog>
  );
}
export default function InvoiceSending({ canSend }: { canSend: boolean }) {
  const { business, canRead, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const cache = useQueryClient();
  const state = useWorkspace((s) => s.incomeDrafts.invoiceSends);
  const patch = useWorkspace((s) => s.setIncomeDraft);
  const values = state?.values || (empty as Record<string, string>);
  const update = (changes: Record<string, string>) =>
    patch("invoiceSends", {
      values: {
        ...useWorkspace.getState().incomeDrafts.invoiceSends?.values,
        ...changes,
      },
    });
  const [review, setReview] = useState<Prepared[] | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [footerPreview, setFooterPreview] = useState("");
  const tab = values.tab || "pending";
  const selected: string[] = JSON.parse(values.selected || "[]");
  const jobs: Record<string, string> = JSON.parse(values.jobs || "{}");
  const allowed = canRead && canWriteDocuments && canSend;
  const queryKey = ["business", scope, "invoice-sending"];
  const invoices = useQuery({
    queryKey: [...queryKey, "invoices"],
    enabled: allowed,
    queryFn: async ({ signal }) =>
      parseSendingInvoices(
        await api.request(`/invoices/group/${encodeURIComponent(groupId)}`, {
          signal,
        }),
        groupId,
      ),
  });
  const clients = useQuery({
    queryKey: [...queryKey, "clients"],
    enabled: allowed,
    queryFn: async ({ signal }) => {
      const all: z.infer<typeof recipientSchema>[] = [];
      for (let skip = 0; ; skip += 100) {
        const rows = z
          .array(recipientSchema)
          .parse(
            await api.request(
              `/clients?${new URLSearchParams({ groupId, skip: String(skip), limit: "100" })}`,
              { signal },
            ),
          );
        if (rows.some((row) => row.groupId !== groupId))
          throw new Error("Business mismatch");
        all.push(...rows);
        if (rows.length < 100) return all;
      }
    },
  });
  const account = useQuery({
    queryKey: [...queryKey, "account"],
    enabled: allowed,
    queryFn: async ({ signal }) =>
      z
        .object({
          configured: z.boolean(),
          emailAddress: z.string().nullish(),
          displayName: z.string().nullish(),
        })
        .parse(
          await api.request(
            `/mail/account?groupId=${encodeURIComponent(groupId)}`,
            { signal },
          ),
        ),
  });
  const footer = useQuery({
    queryKey: [...queryKey, "footer"],
    enabled: allowed,
    queryFn: async ({ signal }) =>
      z
        .object({
          footer: z
            .object({ text: z.string().nullish(), html: z.string().nullish() })
            .nullable(),
        })
        .parse(
          await api.request(
            `/mail/footers/default?groupId=${encodeURIComponent(groupId)}`,
            { signal },
          ),
        ),
  });
  const rows = (invoices.data || []).filter(
    (row) =>
      row.status === "issued" &&
      (!values.from ||
        (!!row.issueDate && row.issueDate.slice(0, 10) >= values.from)) &&
      (!values.to ||
        (!!row.issueDate && row.issueDate.slice(0, 10) <= values.to)),
  );
  const grouped = new Map<string, Group>();
  for (const row of rows) {
    const id = row.clientId || `unlinked:${row.id}`;
    const client = clients.data?.find((item) => item.id === id);
    if (!grouped.has(id))
      grouped.set(id, {
        id,
        name: client?.name || row.clientName,
        email: recipientEmail(client),
        rows: [],
      });
    grouped.get(id)!.rows.push(row);
  }
  const groups = [...grouped.values()];
  const pending = (group: Group) => group.rows.filter((row) => !sent(row));
  const reason = (group: Group) =>
    !z.email().safeParse(group.email).success
      ? tr("Sin correo válido", "No valid email")
      : pending(group).length > 25
        ? tr(
            "Dividir envío: máximo 25 facturas",
            "Split send: maximum 25 invoices",
          )
        : pending(group).some(inProgress)
          ? tr("En proceso", "Processing")
          : jobs[group.id]
            ? jobLabel(jobs[group.id])
            : "";
  function jobLabel(status: string) {
    return status === "sent"
      ? tr("Enviado (no confirma entrega)", "Sent (not delivery confirmation)")
      : status === "sending"
        ? tr("Enviando…", "Sending…")
        : status === "failed"
          ? tr("Error de envío", "Send failed")
          : tr(
              "Comprobar historial antes de reintentar",
              "Check history before retrying",
            );
  }
  const available = (group: Group) =>
    pending(group).length > 0 && !reason(group);
  const visible = groups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) =>
        tab === "history" ? sent(row) : !sent(row),
      ),
    }))
    .filter(
      (group) =>
        group.rows.length &&
        (tab !== "attention" ||
          !!reason(group) ||
          group.rows.some(
            (row) =>
              !!row.deliveryError ||
              ["error", "failed"].includes(row.deliveryStatus || ""),
          )) &&
        `${group.name} ${group.email} ${group.rows.map((row) => row.invoiceNumber).join(" ")}`
          .toLowerCase()
          .includes((values.search || "").toLowerCase()),
    );
  const page = Math.min(
    Number(values.page || 0),
    Math.max(0, Math.ceil(visible.length / 20) - 1),
  );
  const checked = groups.filter(
    (group) => selected.includes(group.id) && available(group),
  );
  const refresh = () => cache.invalidateQueries({ queryKey });
  const legacy = `${flutterUrl.split("#")[0]}#/ingresos`;
  function amount(items: SendingInvoice[]) {
    const totals = new Map<string, number>();
    for (const item of items) {
      if (item.total === null) return "—";
      const currency = item.currency || "EUR";
      totals.set(currency, (totals.get(currency) || 0) + Number(item.total));
    }
    return [...totals]
      .map(([currency, total]) => formatMoney(total, currency, locale))
      .join(" + ");
  }
  async function prepare() {
    if (preparing || state?.busy || !checked.length) return;
    const preparingScope = useWorkspace.getState().scope;
    setPreparing(true);
    patch("invoiceSends", { message: "" });
    try {
      if (
        !account.data?.configured ||
        !z.email().safeParse(account.data.emailAddress).success ||
        footer.isError ||
        footer.isPending
      )
        throw new Error("Sender");
      setFooterPreview("");
      if (values.footer !== "off" && footer.data?.footer) {
        const preview = z
          .object({
            previewHtml: z.string().optional(),
            html: z.string().optional(),
          })
          .parse(
            await api.request("/mail/footers/preview", {
              method: "POST",
              body: { groupId, ...footer.data.footer },
            }),
          );
        const html = preview.previewHtml || preview.html;
        if (!html) throw new Error("Footer preview missing");
        setFooterPreview(html);
      }
      const items = checked.map((group) => ({
        ...group,
        rows: pending(group),
      }));
      const recommendations = recommendationsSchema.parse(
        await api.request(
          `/mail/templates/recommendations/invoices?groupId=${encodeURIComponent(groupId)}`,
          {
            method: "POST",
            body: {
              groupId,
              selections: items.map((group) => ({
                key: sendKey(group.rows),
                invoiceIds: group.rows.map((row) => row.id),
              })),
            },
          },
        ),
      );
      if (useWorkspace.getState().scope !== preparingScope) return;
      setReview(
        items.map((group) => {
          const template = recommendations.items.find(
            (item) => item.key === sendKey(group.rows),
          )?.template;
          const languages = new Set(
            group.rows.map((row) =>
              row.documentLanguage === "en" ? "en" : "es",
            ),
          );
          const language = languages.size === 1 ? [...languages][0] : locale;
          const vars = {
            clientName: group.name,
            invoiceNumbers: group.rows
              .map((row) => row.invoiceNumber)
              .join(", "),
            invoiceCount: String(group.rows.length),
          };
          return {
            group,
            locale: language,
            templateId: template?.id || template?._id,
            subject: renderMail(
              template?.subject ||
                (language === "es" ? "Tus facturas" : "Your invoices"),
              vars,
            ),
            text:
              template?.html && !template.text
                ? undefined
                : renderMail(
                    template?.text ||
                      (language === "es"
                        ? "Hola {{clientName}},\n\nAdjuntamos las facturas {{invoiceNumbers}} en PDF.\n\nUn saludo."
                        : "Hello {{clientName}},\n\nPlease find invoices {{invoiceNumbers}} attached as PDFs.\n\nKind regards."),
                    vars,
                  ),
            html: template?.html ? renderMail(template.html, vars) : undefined,
          };
        }),
      );
    } catch {
      if (useWorkspace.getState().scope !== preparingScope) return;
      patch("invoiceSends", {
        message: tr(
          "No se pudo preparar el envío. Revisa remitente, pie y mensajes, y actualiza.",
          "Could not prepare sending. Check sender, footer and templates, then refresh.",
        ),
      });
    } finally {
      setPreparing(false);
    }
  }
  async function send() {
    if (
      !review?.length ||
      useWorkspace.getState().incomeDrafts.invoiceSends?.busy ||
      !allowed
    )
      return;
    const batch = review;
    setReview(null);
    const originalScope = useWorkspace.getState().scope;
    const sameScope = () => useWorkspace.getState().scope === originalScope;
    patch("invoiceSends", { busy: true, message: "", uncertain: false });
    update({
      batchIds: JSON.stringify(batch.map((item) => item.group.id)),
      batchInvoices: String(
        batch.reduce((sum, item) => sum + item.group.rows.length, 0),
      ),
      summaryHidden: "false",
    });
    const statuses = { ...jobs };
    for (const item of batch) {
      if (!sameScope()) break;
      statuses[item.group.id] = "sending";
      update({ jobs: JSON.stringify(statuses) });
      let posting = false;
      try {
        const current = parseSendingInvoices(
          await api.request(`/invoices/group/${encodeURIComponent(groupId)}`),
          groupId,
        );
        for (const row of item.group.rows) {
          const fresh = current.find((value) => value.id === row.id);
          if (
            !fresh ||
            fresh.status !== "issued" ||
            fresh.clientId !== row.clientId ||
            sent(fresh) ||
            inProgress(fresh) ||
            fresh.total !== row.total ||
            fresh.updatedAt !== row.updatedAt ||
            fresh.currency !== row.currency ||
            fresh.invoiceNumber !== row.invoiceNumber ||
            fresh.issueDate !== row.issueDate
          )
            throw new ApiError(409, "Invoice changed");
        }
        const recipient = recipientSchema.parse(
          await api.request(`/clients/${encodeURIComponent(item.group.id)}`),
        );
        if (
          recipient.groupId !== groupId ||
          recipient.id !== item.group.id ||
          recipientEmail(recipient) !== item.group.email
        )
          throw new ApiError(409, "Recipient changed");
        if (!sameScope()) break;
        posting = true;
        const result = await api.request("/mail/send", {
          method: "POST",
          body: {
            groupId,
            to: [item.group.email],
            subject: item.subject,
            text: item.text,
            html: item.html,
            templateId: item.templateId,
            invoiceIds: item.group.rows.map((row) => row.id),
            attachInvoicePdf: true,
            includeInvoiceLinks: false,
            applyDefaultFooter: values.footer !== "off",
            locale: item.locale,
          },
        });
        statuses[item.group.id] = sendOutcome(result);
      } catch (error) {
        statuses[item.group.id] =
          posting &&
          (!(error instanceof ApiError) ||
            error.status >= 500 ||
            error.status === 408 ||
            error.status === 409)
            ? "uncertain"
            : "failed";
      }
      if (sameScope()) update({ jobs: JSON.stringify(statuses) });
      if (statuses[item.group.id] === "uncertain") break;
    }
    if (sameScope()) {
      patch("invoiceSends", {
        busy: false,
        uncertain: Object.values(statuses).includes("uncertain"),
      });
      update({ selected: "[]" });
    }
    void refresh();
  }
  if (!allowed)
    return (
      <State>
        {tr(
          "No tienes permiso para gestionar los envíos de este negocio.",
          "You do not have permission to manage sending for this business.",
        )}
      </State>
    );
  return (
    <section className="workspace-fill invoice-sending">
      <header className="page-heading">
        <h1>{tr("Envíos de facturas", "Invoice sending")}</h1>
      </header>
      <div className="sending-stats">
        {(
          [
            [
              FileText,
              rows.filter((row) => !sent(row)).length,
              tr("Facturas pendientes", "Pending invoices"),
            ],
            [
              Users,
              groups.filter((group) => pending(group).length).length,
              tr("Clientes pendientes", "Pending customers"),
            ],
            [
              TriangleAlert,
              groups.filter(
                (group) =>
                  pending(group).length &&
                  (reason(group) ||
                    pending(group).some((row) => !!row.deliveryError)),
              ).length,
              tr("Requieren atención", "Need attention"),
            ],
          ] as const
        ).map(([Icon, count, label]) => (
          <div key={label}>
            <Icon size={20} />
            <strong>{count}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <CompactPageToolbar
        activeFilterCount={
          Number(!!values.search) + Number(!!(values.from || values.to))
        }
        tabs={
          <>
            <div
              className="section-tabs"
              role="tablist"
              aria-label={tr("Envíos", "Sending")}
            >
              {(["pending", "history", "attention"] as const).map((value) => (
                <button
                  role="tab"
                  aria-selected={tab === value}
                  key={value}
                  onClick={() =>
                    update({ tab: value, page: "0", selected: "[]" })
                  }
                >
                  {value === "pending"
                    ? tr("Pendientes", "Pending")
                    : value === "history"
                      ? tr("Historial", "History")
                      : tr("Requieren atención", "Need attention")}
                </button>
              ))}
            </div>
          </>
        }
        search={
          <>
            <label className="search">
              <Search size={18} />
              <input
                aria-label={tr(
                  "Buscar cliente, correo o factura",
                  "Search customer, email or invoice",
                )}
                placeholder={tr(
                  "Buscar cliente, correo o factura",
                  "Search customer, email or invoice",
                )}
                value={values.search || ""}
                onChange={(event) =>
                  update({ search: event.target.value, page: "0" })
                }
              />
            </label>
          </>
        }
        filters={
          <>
            <label>
              <input
                type="checkbox"
                checked={values.footer !== "off"}
                disabled={state?.busy}
                onChange={(event) =>
                  update({ footer: event.target.checked ? "on" : "off" })
                }
              />
              {tr("Pie adjunto", "Attach footer")}
            </label>
            <details>
              <summary>
                <Mail size={18} />
                {tr("Remitente", "Sender")}
              </summary>
              <p>
                {account.data?.emailAddress ||
                  tr("Correo no configurado", "Email not configured")}
              </p>
              <a href={legacy}>
                {tr("Gestionar en Hexora actual", "Manage in current Hexora")}
              </a>
            </details>
            <DateRangeFilter
              value={{ from: values.from || "", to: values.to || "" }}
              onChange={(range) =>
                update({ ...range, selected: "[]", page: "0" })
              }
            />
          </>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label={tr("Actualizar", "Refresh")}
              disabled={state?.busy}
              onClick={() => void refresh()}
            >
              <RefreshCw size={20} />
            </Button>
            <a
              href={legacy}
              aria-label={tr(
                "Configuración en Hexora actual",
                "Settings in current Hexora",
              )}
            >
              <Settings size={20} />
            </a>
          </>
        }
      />

      {state?.message && <p role="alert">{state.message}</p>}
      <div className="sending-content workspace-stack">
        {invoices.isPending || clients.isPending ? (
          <State>{tr("Cargando…", "Loading…")}</State>
        ) : invoices.isError || clients.isError ? (
          <State error>
            {tr(
              "No se pudieron cargar los envíos.",
              "Could not load sending data.",
            )}
            <Button onClick={() => void refresh()}>
              {tr("Reintentar", "Retry")}
            </Button>
          </State>
        ) : (
          <>
            <div className="sending-records workspace-scroll">
              <div className="sending-table-header">
                <input
                  type="checkbox"
                  aria-label={tr("Seleccionar disponibles", "Select available")}
                  disabled={
                    tab === "history" || state?.busy || !visible.some(available)
                  }
                  checked={
                    visible.some(available) &&
                    visible
                      .filter(available)
                      .every((group) => selected.includes(group.id))
                  }
                  onChange={(event) =>
                    update({
                      selected: JSON.stringify(
                        event.target.checked
                          ? visible.filter(available).map((group) => group.id)
                          : [],
                      ),
                    })
                  }
                />
                <span>
                  {tr("Cliente / Destinatario", "Customer / Recipient")}
                </span>
                <span>{tr("Facturas", "Invoices")}</span>
                <span>{tr("Total", "Total")}</span>
                <span>{tr("Estado", "Status")}</span>
                <span />
              </div>
              {visible.slice(page * 20, page * 20 + 20).map((group) => (
                <div
                  key={group.id}
                  className="sending-customer"
                  data-selected={selected.includes(group.id)}
                >
                  <div className="sending-row">
                    <input
                      type="checkbox"
                      aria-label={group.name}
                      disabled={
                        state?.busy || tab === "history" || !available(group)
                      }
                      checked={selected.includes(group.id)}
                      onChange={(event) =>
                        update({
                          selected: JSON.stringify(
                            event.target.checked
                              ? [...selected, group.id]
                              : selected.filter((id) => id !== group.id),
                          ),
                        })
                      }
                    />
                    <div>
                      <strong>{group.name}</strong>
                      <small>
                        {group.email ||
                          tr("Sin correo electrónico", "No email address")}
                      </small>
                    </div>
                    <span>{group.rows.length}</span>
                    <strong className="sending-amount">
                      {amount(group.rows)}
                    </strong>
                    <span
                      className={
                        reason(group) && tab !== "history"
                          ? "sending-warning"
                          : ""
                      }
                    >
                      {tab === "history"
                        ? tr("Enviado", "Sent")
                        : reason(group) || tr("Listo", "Ready")}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${tr("Ver facturas", "View invoices")}: ${group.name}`}
                      aria-expanded={expanded.includes(group.id)}
                      onClick={() =>
                        setExpanded((current) =>
                          current.includes(group.id)
                            ? current.filter((id) => id !== group.id)
                            : [...current, group.id],
                        )
                      }
                    >
                      <ChevronDown size={18} />
                    </Button>
                  </div>
                  {expanded.includes(group.id) && (
                    <div className="sending-invoices">
                      {group.rows.map((row) => (
                        <div key={row.id}>
                          <span>{row.invoiceNumber || row.id}</span>
                          <span>{row.issueDate?.slice(0, 10) || "—"}</span>
                          <strong>
                            {formatMoney(
                              row.total,
                              row.currency || "EUR",
                              locale,
                            )}
                          </strong>
                        </div>
                      ))}
                      {reason(group) && (
                        <a href={legacy}>
                          {tr(
                            "Corregir en Hexora actual",
                            "Resolve in current Hexora",
                          )}{" "}
                          ↗
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {!visible.length && (
                <State>
                  {tr(
                    "No hay facturas en esta vista.",
                    "No invoices in this view.",
                  )}
                </State>
              )}
            </div>
            <div className="pagination">
              <span>
                {page + 1} / {Math.max(1, Math.ceil(visible.length / 20))}
              </span>
              <Button
                variant="ghost"
                aria-label={tr("Página anterior", "Previous page")}
                disabled={!page}
                onClick={() => update({ page: String(page - 1) })}
              >
                ‹
              </Button>
              <Button
                variant="ghost"
                aria-label={tr("Página siguiente", "Next page")}
                disabled={(page + 1) * 20 >= visible.length}
                onClick={() => update({ page: String(page + 1) })}
              >
                ›
              </Button>
            </div>
          </>
        )}
      </div>
      {(tab !== "history" || state?.busy || preparing) && (
        <SendingProgress
          jobs={jobs}
          ids={JSON.parse(values.batchIds || JSON.stringify(Object.keys(jobs)))}
          invoiceCount={
            values.batchInvoices ? Number(values.batchInvoices) : undefined
          }
          busy={!!state?.busy}
          preparing={preparing}
          selectionCount={checked.length}
          selectionInvoices={checked.reduce(
            (sum, group) => sum + pending(group).length,
            0,
          )}
          canReview={
            !!checked.length &&
            !preparing &&
            !state?.busy &&
            !state?.uncertain &&
            !!account.data?.configured &&
            !footer.isPending &&
            !footer.isError
          }
          showResult={values.summaryHidden !== "true"}
          onReview={() => void prepare()}
          onHistory={() =>
            update({
              tab: "history",
              page: "0",
              selected: "[]",
              summaryHidden: "true",
            })
          }
          onAttention={() =>
            update({
              tab: "attention",
              page: "0",
              selected: "[]",
              summaryHidden: "true",
            })
          }
        />
      )}

      {review && (
        <ReviewDialog
          onCancel={() => setReview(null)}
          title={tr("Revisar envíos", "Review sending")}
        >
          <h2>{tr("Revisar envíos", "Review sending")}</h2>
          <p>
            {tr("De", "From")}: {account.data?.emailAddress}
          </p>
          <p>
            {tr(
              "Los PDFs se adjuntarán. Enviado no confirma entrega. Revisa cada destinatario antes de confirmar.",
              "PDFs will be attached. Sent does not confirm delivery. Review each recipient before confirming.",
            )}
          </p>
          <p>
            {values.footer !== "off"
              ? tr(
                  "Se aplicará el pie predeterminado del negocio.",
                  "The business default footer will be applied.",
                )
              : tr("Sin pie de correo.", "No email footer.")}
          </p>
          <div className="sending-review-items">
            {footerPreview && (
              <MailHtml
                title={tr("Pie de correo", "Email footer")}
                html={footerPreview}
                remoteImages
              />
            )}
            {review.map((item) => (
              <article key={item.group.id}>
                <strong>
                  {item.group.name} · {item.group.email}
                </strong>
                <h3>{item.subject}</h3>
                {item.group.rows.map((row) => (
                  <SendingAttachment
                    key={`${scope}:${entityId(row)}`}
                    scope={scope}
                    id={entityId(row)}
                    number={row.invoiceNumber || ""}
                  />
                ))}
                {item.html ? (
                  <MailHtml
                    title={`${tr("Vista previa", "Preview")} ${item.group.name}`}
                    html={item.html}
                    remoteImages
                  />
                ) : (
                  <p style={{ whiteSpace: "pre-wrap" }}>{item.text}</p>
                )}
                <p>
                  {item.group.rows.map((row) => row.invoiceNumber).join(", ")} ·{" "}
                  {amount(item.group.rows)}
                </p>
              </article>
            ))}
          </div>
          <div className="actions">
            <Button
              autoFocus
              variant="secondary"
              onClick={() => setReview(null)}
            >
              {tr("Cancelar", "Cancel")}
            </Button>
            <Button onClick={() => void send()}>
              {tr("Confirmar y enviar", "Confirm and send")} ({review.length})
            </Button>
          </div>
        </ReviewDialog>
      )}
    </section>
  );
}

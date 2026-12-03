import { ResponsiveStepper } from "@/components/mobile-navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, CalendarDays, CheckCircle2, FileText, UserRound } from "lucide-react";
import "./recurrence-wizard.css";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { parseClients } from "@/features/clients/contracts";
import { formatMoney } from "@/features/invoices/summary";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { frequencies, newForm, payload, previewSchema, type Form } from "./contracts";
export const frequencyLabel = (f: string, es: boolean) =>
  ({
    daily: es ? "Diaria" : "Daily",
    weekly: es ? "Semanal" : "Weekly",
    monthly: es ? "Mensual" : "Monthly",
    bimensual: es ? "Bimensual" : "Every two months",
    trimestral: es ? "Trimestral" : "Quarterly",
    yearly: es ? "Anual" : "Yearly",
  })[f] || f;
export default function RecurrenceEditor({
  form,
  change,
  groupId,
  scope,
  busy,
  locked,
  save,
  close,
  step,
  setStep,
  dirty,
  history,
}: {
  history?: ReactNode;
  step: number;
  setStep: (step: number) => void;
  dirty: boolean;
  form: Form;
  change: (patch: Partial<Form>) => void;
  groupId: string;
  scope: string;
  busy: boolean;
  locked: boolean;
  save: () => void;
  close: () => void;
}) {
  const { locale, t } = useLocale(),
    es = locale === "es";
  const tr = (a: string, b: string) => (es ? a : b);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  const [search, setSearch] = useState(""),
    [debounced, setDebounced] = useState(""),
    [page, setPage] = useState(0);
  const [requested, setRequested] = useState("");
  const [hideInactive, setHideInactive] = useState(true);
  const [exceptionDate, setExceptionDate] = useState("");
  const editing = !!form.source;
  const original = form.source ? newForm(form.source) : undefined;
  const changedFields = original ? (Object.keys(original) as (keyof Form)[]).filter(key => key !== "source" && key !== "linesDirty" && JSON.stringify(original[key]) !== JSON.stringify(form[key])) : [];
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search);
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  const clients = useQuery({
    queryKey: ["business", scope, "recurrence-clients"],
    queryFn: async ({ signal }) => {
      const rows: ReturnType<typeof parseClients> = [];
      for (let skip = 0; ; skip += 200) {
        const batch = parseClients(
          await api.request(
            `/clients?${new URLSearchParams({ groupId, limit: "200", skip: String(skip) })}`,
            { signal },
          ),
          groupId,
        );
        if (batch.length && rows.some((c) => c.id === batch[0].id))
          throw new Error("Client pagination did not advance");
        rows.push(...batch);
        if (batch.length < 200) return rows;
      }
    },
  });
  const selectedClient = clients.data?.find((c) => c.id === form.clientId);
  const clientLabel =
    selectedClient?.name || form.source?.clientName || form.clientId;
  const matchingClients = (clients.data || [])
    .filter(
      (c) =>
        (!hideInactive || c.isActive) &&
        `${c.name} ${c.contact?.email || ""}`
          .toLocaleLowerCase(locale)
          .includes(debounced.toLocaleLowerCase(locale)),
    )
    .sort(
      (a, b) =>
        Number(b.id === form.clientId) - Number(a.id === form.clientId) ||
        a.name.localeCompare(b.name, locale),
    );
  const steps = [
    tr("Cliente", "Client"),
    tr("Nombre", "Name"),
    tr("Plantilla", "Template"),
    tr("Programación", "Schedule"),
    tr("Vista previa", "Preview"),
  ];
  let body: ReturnType<typeof payload> | undefined;
  try {
    body = payload(form, groupId, true);
  } catch {
    /* Form validation remains visible below. */
  }
  const fingerprint = body ? JSON.stringify(body) : "";
  const preview = useQuery({
    queryKey: ["business", scope, "recurrence-preview", requested],
    enabled: !!requested && requested === fingerprint,
    queryFn: async ({ signal }) =>
      previewSchema.parse(
        await api.request("/recurring-invoices/preview", {
          method: "POST",
          body: JSON.parse(requested),
          signal,
        }),
      ),
    retry: false,
  });
  const reviewed =
    !!fingerprint &&
    requested === fingerprint &&
    preview.isSuccess &&
    !preview.isFetching &&
    preview.data.schedule.length > 0 &&
    !preview.data.schedule.some((r) => r.error || !r.issueDate);
  const field = (
    key: keyof Form,
    label: string,
    type = "text",
    disabled = false,
  ) => (
    <label>
      {label}
      <input
        type={type}
        value={String(form[key] ?? "")}
        disabled={disabled}
        onChange={(e) => change({ [key]: e.target.value })}
      />
    </label>
  );
  const select = (
    key: keyof Form,
    label: string,
    options: [string, string][],
  ) => (
    <label>
      {label}
      <select
        value={String(form[key])}
        onChange={(e) => change({ [key]: e.target.value })}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
  const date = (v: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: form.timezone,
    }).format(new Date(v));
  const canAdvance =
    step === 0
      ? !!form.clientId && (!!form.source || selectedClient?.isActive === true)
      : step === 1
        ? !!form.name.trim() && /^[A-Z]{3}$/.test(form.currency)
        : step === 2
          ? form.lines.length > 0 &&
            form.lines.every((l) => l.description.trim()) &&
            form.lines.some((l) => Number(l.quantity.replace(",", ".")) > 0)
          : !!body;
  const go = (next: number) => {
    if (!busy && !locked) setStep(next);
  };
  return (
    <section
      className={`workspace-fill recurrence-editor recurrence-wizard${editing ? " recurrence-edit-layout" : ""}`}
      aria-label={
        form.source
          ? tr("Editar recurrencia", "Edit recurrence")
          : tr("Crear recurrencia", "Create recurrence")
      }
    >
      <header className="recurrence-wizard-header">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={close}
          disabled={busy}
          aria-label={t("close")}
        >
          <ArrowLeft size={18} />
        </Button>
        <ResponsiveStepper current={editing ? [3,2,5,6,4].indexOf(step) : step} total={editing ? 5 : steps.length} label={editing ? ({3:tr("Regla", "Rule"),2:tr("Plantilla", "Template"),5:tr("Generadas", "Generated"),6:tr("Actividad", "Activity"),4:tr("Revisar cambios", "Review changes")}[step] || "") : steps[step]}><nav aria-label={tr("Pasos de recurrencia", "Recurrence steps")}>
          <ol>
            {(editing ? [tr("Regla", "Rule"), tr("Plantilla", "Template"), tr("Generadas", "Generated"), tr("Actividad", "Activity"), tr("Revisar cambios", "Review changes")] : steps).map((label, itemIndex) => {
              const index = editing ? [3, 2, 5, 6, 4][itemIndex] : itemIndex;
              return (
              <li key={label}>
                <button
                  type="button"
                  aria-current={index === step ? "step" : undefined}
                  disabled={busy || locked || (!editing && index > step)}
                  onClick={() => go(index)}
                >
                  {!editing && <span>{index + 1}</span>}
                  {label}
                </button>
              </li>
            ); })}
          </ol>
        </nav></ResponsiveStepper>
        <span className="recurrence-draft-state" role="status">
          {busy
            ? t("loading")
            : locked
              ? tr("Revisar resultado", "Check save result")
              : dirty
                ? tr("Cambios sin guardar", "Unsaved changes")
                : form.source
                  ? tr("Recurrencia guardada", "Saved recurrence")
                  : tr("Nuevo borrador", "New draft")}
        </span>
        {form.clientId && (
          <span className="recurrence-client-chip">
            <UserRound size={16} />
            {tr("Cliente", "Client")}: {clientLabel}
          </span>
        )}
        {!editing && <div className="actions">
          <Button
            type="button"
            variant="ghost"
            disabled={busy || locked}
            onClick={() => (step ? go(step - 1) : close())}
          >
            {tr("Atrás", "Back")}
          </Button>
          {step < 4 ? (
            <Button
              type="button"
              disabled={!canAdvance || busy || locked}
              onClick={() => go(step + 1)}
            >
              {tr("Continuar", "Continue")}
            </Button>
          ) : (
            <Button
              type="submit"
              form="recurrence-wizard-form"
              disabled={!reviewed || busy || locked}
            >
              {tr("Confirmar y guardar", "Confirm and save")}
            </Button>
          )}
        </div>}
      </header>
      <div className="recurrence-wizard-content">
        <h1 className="sr-only" ref={heading} tabIndex={-1}>
          {form.source
            ? tr("Editar recurrencia", "Edit recurrence")
            : tr("Crear recurrencia", "Create recurrence")}
        </h1>
        {form.source && (
          <p className="muted">
            {tr(
              "Los cambios afectan a futuras emisiones. Las facturas ya emitidas se conservan.",
              "Changes affect future occurrences. Issued invoices are preserved.",
            )}
          </p>
        )}
        <div className="recurrence-edit-columns">
        <form
          id="recurrence-wizard-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 4 && reviewed && !busy && !locked) save();
          }}
        >
          <fieldset
            disabled={busy || locked}
            className="recurrence-form-fields"
          >
            {editing && step > 4 && history}
            {step === 0 && (
              <section aria-label={steps[0]}>
                {form.source ? (
                  <div className="editing-surface">
                    <strong>{clientLabel}</strong>
                    <p>
                      {tr(
                        "El cliente de una recurrencia existente se conserva.",
                        "The client of an existing recurrence is preserved.",
                      )}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="recurrence-client-toolbar">
                      <label className="recurrence-client-search">
                        <span className="sr-only">
                          {tr("Buscar clientes", "Search clients")}
                        </span>
                        <input
                          type="search"
                          value={search}
                          placeholder={tr(
                            "Buscar clientes…",
                            "Search clients…",
                          )}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </label>
                      {clients.data && (
                        <span>
                          {tr("Clientes activos", "Active clients")}{" "}
                          {clients.data.filter((c) => c.isActive).length} ·{" "}
                          {tr("Inactivos", "Inactive")}{" "}
                          {clients.data.filter((c) => !c.isActive).length}
                        </span>
                      )}
                      <label>
                        <input
                          type="checkbox"
                          role="switch"
                          checked={hideInactive}
                          onChange={(e) => {
                            setHideInactive(e.target.checked);
                            setPage(0);
                          }}
                        />
                        {tr(
                          "Ocultar clientes inactivos",
                          "Hide inactive clients",
                        )}
                      </label>
                    </div>
                    {clients.isPending && <State>{t("loading")}</State>}
                    {clients.isError && (
                      <State error>
                        {t("error")}
                        <Button
                          type="button"
                          onClick={() => void clients.refetch()}
                        >
                          {t("retry")}
                        </Button>
                      </State>
                    )}
                    <div
                      className="recurrence-client-list"
                      role="group"
                      aria-label={tr("Seleccionar cliente", "Select client")}
                    >
                      {matchingClients
                        .slice(page * 50, page * 50 + 50)
                        .map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            className="recurrence-client-row"
                            aria-pressed={form.clientId === c.id}
                            disabled={!c.isActive}
                            onClick={() => change({ clientId: c.id })}
                          >
                            <span
                              className="recurrence-client-avatar"
                              aria-hidden="true"
                            >
                              {Array.from(c.name)[0]}
                            </span>
                            <span>
                              <strong>{c.name}</strong>
                              <small>
                                {c.contact?.email}
                                {!c.isActive &&
                                  ` · ${tr("Inactivo", "Inactive")}`}
                              </small>
                            </span>
                            {form.clientId === c.id && (
                              <CheckCircle2 size={20} aria-hidden="true" />
                            )}
                          </button>
                        ))}
                      {clients.isSuccess && !matchingClients.length && (
                        <State>{t("empty")}</State>
                      )}
                    </div>
                    {matchingClients.length > 50 && (
                      <div className="actions">
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={!page}
                          onClick={() => setPage((p) => p - 1)}
                        >
                          {t("previous")}
                        </Button>
                        <span>
                          {page + 1} / {Math.ceil(matchingClients.length / 50)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={(page + 1) * 50 >= matchingClients.length}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          {t("next")}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
            {step === 1 && (
              <section className="editing-surface recurrence-name-step">
                <h2>{steps[1]}</h2>
                <div className="recurrence-fields">
                  {field("name", tr("Concepto", "Description"))}
                  {field("currency", tr("Moneda", "Currency"))}
                  {field("notes", tr("Notas", "Notes"))}
                </div>
              </section>
            )}
            {step === 2 && (
              <section className="editing-surface">
                <h2>{tr("Plantilla de factura", "Invoice template")}</h2>
                {editing && <div className="recurrence-fields">{field("name", tr("Concepto", "Description"))}{field("currency", tr("Moneda", "Currency"))}{field("notes", tr("Notas", "Notes"))}</div>}
                {form.lines.map((l, i) => (
                  <div className="recurrence-line" key={i}>
                    {(
                      [
                        ["description", tr("Concepto", "Description")],
                        ["quantity", tr("Cantidad", "Quantity")],
                        ["unitPrice", tr("Precio unitario", "Unit price")],
                        ["taxRate", tr("IVA (%)", "Tax (%)")],
                        ["unit", tr("Unidad", "Unit")],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key}>
                        {label}
                        <input
                          aria-label={`${label} ${i + 1}`}
                          value={l[key]}
                          inputMode={
                            ["quantity", "unitPrice", "taxRate"].includes(key)
                              ? "decimal"
                              : undefined
                          }
                          onChange={(e) =>
                            change({
                              lines: form.lines.map((v, j) =>
                                j === i
                                  ? {
                                      ...v,
                                      [key]: e.target.value,
                                      numericDirty:
                                        v.numericDirty ||
                                        [
                                          "quantity",
                                          "unitPrice",
                                          "taxRate",
                                        ].includes(key),
                                    }
                                  : v,
                              ),
                              linesDirty: true,
                            })
                          }
                        />
                      </label>
                    ))}
                    <Button
                      type="button"
                      variant="ghost"
                      aria-label={`${tr("Eliminar línea", "Remove line")} ${i + 1}`}
                      onClick={() =>
                        change({
                          lines: form.lines.filter((_, j) => j !== i),
                          linesDirty: true,
                        })
                      }
                    >
                      {tr("Eliminar", "Remove")}
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    change({
                      lines: [
                        ...form.lines,
                        {
                          description: "",
                          quantity: "1",
                          unitPrice: "0",
                          taxRate: "21",
                          unit: "unit",
                        },
                      ],
                      linesDirty: true,
                    })
                  }
                >
                  {tr("Añadir línea", "Add line")}
                </Button>
                <div className="recurrence-fields">
                  {field(
                    "discountPercent",
                    tr("Descuento (%)", "Discount (%)"),
                  )}
                  {field(
                    "discountAmount",
                    tr("Descuento fijo", "Fixed discount"),
                  )}
                </div>
              </section>
            )}
            {step === 3 && (
              <section className="editing-surface recurrence-rule-edit">
                <h2><CalendarDays size={23} aria-hidden="true" /> {tr("Programación de la regla", "Rule schedule")}</h2>
                <p className="muted">{tr("Define cuándo se generan las facturas.", "Define when invoices are generated.")}</p>
                <div className="recurrence-fields">
                  {select(
                    "frequency",
                    tr("Frecuencia", "Frequency"),
                    frequencies.map((f) => [f, frequencyLabel(f, es)]),
                  )}
                  {field("interval", tr("Intervalo", "Interval"), "number")}
                  {field(
                    "startDate",
                    tr("Fecha de inicio", "Start date"),
                    "date",
                    !!form.source,
                  )}
                  {field(
                    "timeOfDay",
                    tr("Hora local de ejecución", "Local execution time"),
                    "time",
                  )}
                  {field(
                    "timezone",
                    tr("Zona horaria (IANA)", "Time zone (IANA)"),
                  )}
                  {["monthly", "bimensual", "trimestral", "weekly"].includes(
                    form.frequency,
                  ) &&
                    field(
                      "billDay",
                      form.frequency === "weekly"
                        ? tr(
                            "Día semanal (0 domingo–6 sábado)",
                            "Weekday (0 Sunday–6 Saturday)",
                          )
                        : tr("Día del mes (1–31)", "Day of month (1–31)"),
                      "number",
                    )}
                  {select("endType", tr("Finaliza", "Ends"), [
                    ["never", tr("Sin fin", "Never")],
                    ["date", tr("En fecha", "On date")],
                    [
                      "count",
                      tr(
                        "Tras un número de emisiones",
                        "After a number of occurrences",
                      ),
                    ],
                  ])}
                  {form.endType === "date" &&
                    field("endDate", tr("Fecha final", "End date"), "date")}
                  {form.endType === "count" &&
                    field(
                      "count",
                      tr("Número total de emisiones", "Total occurrence count"),
                      "number",
                    )}
                  {editing ? <div className="recurrence-date-policy" role="group" aria-label={tr("Fecha de factura", "Invoice date")}>
                    {([ ["execution_day", tr("Misma fecha", "Same date")], ["fixed_day", tr("Día fijo", "Fixed day")], ["offset_days", tr("Desfase", "Offset")] ] as const).map(([value, label]) => <Button key={value} type="button" variant="ghost" aria-pressed={form.invoiceDateMode === value} onClick={() => change({ invoiceDateMode: value })}>{label}</Button>)}
                  </div> : select(
                    "invoiceDateMode",
                    tr("Fecha de factura", "Invoice date"),
                    [
                      [
                        "execution_day",
                        tr("Día de ejecución", "Execution day"),
                      ],
                      [
                        "fixed_day",
                        tr("Día fijo del mes", "Fixed day of month"),
                      ],
                      [
                        "offset_days",
                        tr("Desplazamiento en días", "Day offset"),
                      ],
                    ],
                  )}
                  {form.invoiceDateMode === "fixed_day" &&
                    field(
                      "invoiceDateDay",
                      tr("Día de factura (1–31)", "Invoice day (1–31)"),
                      "number",
                    )}
                  {form.invoiceDateMode === "offset_days" &&
                    field(
                      "invoiceDateOffsetDays",
                      tr("Desplazamiento (−365 a 365)", "Offset (−365 to 365)"),
                      "number",
                    )}
                  {select(
                    "invoiceDateClampPolicy",
                    tr("Día no disponible", "Unavailable day"),
                    [
                      [
                        "end_of_month",
                        tr("Último día del mes", "End of month"),
                      ],
                      ["error", tr("Mostrar error", "Report error")],
                    ],
                  )}
                  {field(
                    "invoiceTimeOfDay",
                    tr("Hora de factura (opcional)", "Invoice time (optional)"),
                    "time",
                  )}
                </div>
                <section className="recurrence-exceptions">
                  <h3>{tr("Excepciones", "Exceptions")}</h3>
                  <div className="actions"><label>{tr("Fecha excluida", "Excluded date")}<input type="date" value={exceptionDate} onChange={event => setExceptionDate(event.target.value)} /></label>
                    <Button type="button" variant="ghost" disabled={!/^\d{4}-\d{2}-\d{2}$/.test(exceptionDate)} onClick={() => {
                      const dates = form.exceptions.split(",").map(value => value.trim()).filter(Boolean);
                      change({ exceptions: [...new Set([...dates, exceptionDate])].sort().join(", ") }); setExceptionDate("");
                    }}>{tr("Añadir fecha", "Add date")}</Button></div>
                  {!form.exceptions.trim() && <p className="muted">{tr("Sin excepciones.", "No exceptions.")}</p>}
                  <ul>{form.exceptions.split(",").map(value => value.trim()).filter(Boolean).map(value => <li key={value}>{value} <Button type="button" variant="ghost" aria-label={`${tr("Eliminar excepción", "Remove exception")} ${value}`} onClick={() => change({ exceptions: form.exceptions.split(",").map(date => date.trim()).filter(date => date !== value).join(", ") })}>{tr("Eliminar", "Remove")}</Button></li>)}</ul>
                </section>
              </section>
            )}
            {step === 4 && (
              <>
                {!body && (
                  <p role="status">
                    {tr(
                      "Completa cliente, concepto, líneas y una regla válida para revisar.",
                      "Complete the client, description, lines and a valid rule to review.",
                    )}
                  </p>
                )}
                <Button
                  type="button"
                  disabled={!body || preview.isFetching}
                  onClick={() => {
                    if (requested === fingerprint) void preview.refetch();
                    else setRequested(fingerprint);
                  }}
                >
                  {tr(
                    "Revisar calendario e importes",
                    "Review schedule and amounts",
                  )}
                </Button>
              </>
            )}
          </fieldset>
          {step === 4 && preview.isFetching && <State>{t("loading")}</State>}
          {step === 4 && requested === fingerprint && preview.isError && (
            <State error>
              {t("error")}
              <Button type="button" onClick={() => void preview.refetch()}>
                {t("retry")}
              </Button>
            </State>
          )}
          {step === 4 && requested === fingerprint && preview.data && (
            <section className="editing-surface recurrence-preview">
              <h2>{tr("Vista previa del servidor", "Server preview")}</h2>
              <p>
                {tr("Total por emisión", "Total per occurrence")}:{" "}
                <strong>
                  {formatMoney(
                    preview.data.total,
                    preview.data.currency,
                    locale,
                  )}
                </strong>{" "}
                · {tr("Impuestos", "Tax")}:{" "}
                {formatMoney(
                  preview.data.taxTotal,
                  preview.data.currency,
                  locale,
                )}
              </p>
              {preview.data.schedule.length === 0 && (
                <State>
                  {tr(
                    "La regla no genera emisiones. Revisa las fechas y exclusiones.",
                    "The rule generates no occurrences. Check dates and exclusions.",
                  )}
                </State>
              )}
              <ol>
                {preview.data.schedule.map((r, i) => (
                  <li key={i}>
                    {tr("Ejecución", "Execution")}: {date(r.executionAt)} ·{" "}
                    {tr("Factura", "Invoice")}:{" "}
                    {r.issueDate ? date(r.issueDate) : "—"}
                    {r.error && <p role="alert">{r.error}</p>}
                  </li>
                ))}
              </ol>
              <p>
                {tr(
                  "Revisa estas fechas antes de confirmar. La vista previa no guarda la recurrencia.",
                  "Review these dates before confirming. Previewing does not save the recurrence.",
                )}
              </p>
            </section>
          )}
          {step < 4 && !canAdvance && (
            <p role="status">
              {
                [
                  tr(
                    "Selecciona un cliente activo para continuar.",
                    "Select an active client to continue.",
                  ),
                  tr(
                    "Indica un concepto y una moneda de tres letras (por ejemplo, EUR).",
                    "Enter a description and a three-letter currency (for example, EUR).",
                  ),
                  tr(
                    "Añade una línea con concepto y cantidad mayor que cero.",
                    "Add a line with a description and quantity greater than zero.",
                  ),
                  tr(
                    "Revisa las fechas, la zona horaria, la regla y los importes de la plantilla antes de continuar.",
                    "Check the dates, time zone, rule and template amounts before continuing.",
                  ),
                ][step]
              }
            </p>
          )}
        </form>
        {editing && <aside className="editing-surface recurrence-change-summary" aria-label={tr("Resumen de cambios", "Change summary")}>
          <h2><FileText size={23} aria-hidden="true" /> {tr("Resumen de cambios", "Change summary")}</h2>
          <p className="muted">{clientLabel}</p>
          {!changedFields.length ? <p><CheckCircle2 size={18} aria-hidden="true" /> {tr("No hay cambios pendientes", "No pending changes")}</p> : <>
            <p role="status">{changedFields.length} {tr("campos modificados. Revisa la programación antes de guardar.", "changed fields. Review the schedule before saving.")}</p>
            <ul>{changedFields.map(key => <li key={key}>{({ frequency: tr("Frecuencia", "Frequency"), interval: tr("Intervalo", "Interval"), timeOfDay: tr("Hora de ejecución", "Execution time"), timezone: tr("Zona horaria", "Time zone"), exceptions: tr("Excepciones", "Exceptions"), billDay: tr("Día de ejecución", "Execution day"), endType: tr("Finalización", "Ending"), endDate: tr("Fecha final", "End date"), count: tr("Emisiones", "Occurrences"), invoiceDateMode: tr("Fecha de factura", "Invoice date"), invoiceDateDay: tr("Día de factura", "Invoice day"), invoiceDateOffsetDays: tr("Desfase", "Offset"), invoiceDateClampPolicy: tr("Día no disponible", "Unavailable day"), invoiceTimeOfDay: tr("Hora de factura", "Invoice time"), name: tr("Nombre", "Name"), currency: tr("Moneda", "Currency"), notes: tr("Notas", "Notes"), lines: tr("Líneas", "Lines"), discountAmount: tr("Descuento fijo", "Fixed discount"), discountPercent: tr("Descuento", "Discount") } as Partial<Record<keyof Form, string>>)[key] || tr("Programación", "Schedule")}</li>)}</ul>
          </>}
        </aside>}
        </div>
        {editing && <footer className="recurrence-edit-footer">
          <span>{changedFields.length ? tr("Cambios sin guardar", "Unsaved changes") : tr("Sin cambios", "No changes")}</span>
          {step !== 4 ? <Button type="button" disabled={!changedFields.length || !body || busy || locked} onClick={() => go(4)}>{tr("Revisar y guardar regla", "Review and save rule")}</Button> : <Button type="submit" form="recurrence-wizard-form" disabled={!changedFields.length || !reviewed || busy || locked}>{tr("Confirmar y guardar", "Confirm and save")}</Button>}
        </footer>}
      </div>
    </section>
  );
}

import { toast } from "@/components/toast/toast";
import { confirmMessage } from "@/components/confirmation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { entityId, permissionsSchema } from "@/services/contracts";
import { api, ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import { EditingSurface } from "@/components/surfaces";
import {
  parseDocument,
  documentRevision,
  type DocumentForm,
} from "./document-contracts";
export function invoicePaymentPayload(
  values: Record<string, string>,
  total: number,
) {
  const status = values.status;
  if (!["unpaid", "partial", "paid"].includes(status))
    throw new Error("Invalid status");
  const amount = Number(values.amount?.replace(",", "."));
  if (
    status === "partial" &&
    (!values.amount?.trim() ||
      !Number.isFinite(amount) ||
      !Number.isFinite(total) ||
      amount <= 0 ||
      amount >= total)
  )
    throw new Error("Invalid partial amount");
  if (
    values.date &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) ||
      Number.isNaN(Date.parse(values.date)) ||
      new Date(values.date).toISOString().slice(0, 10) !== values.date)
  )
    throw new Error("Invalid date");
  return {
    paymentStatus: status,
    ...(status === "partial" ? { paidAmount: amount } : {}),
    ...(status !== "unpaid"
      ? {
          ...(values.method ? { paymentMethod: values.method } : {}),
          ...(values.date ? { paidAt: values.date } : {}),
        }
      : {}),
  };
}
export function InvoicePayment({
  form,
  disabled,
  onSaved,
}: {
  form: DocumentForm;
  disabled: boolean;
  onSaved: (source: NonNullable<DocumentForm["source"]>) => void;
}) {
  const { business } = useBusiness(),
    { user } = useSession(),
    { t, locale } = useLocale(),
    cache = useQueryClient();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`,
    id = form.source ? entityId(form.source) : "",
    key = `invoicePayment:${id}`;
  const draft = useWorkspace((s) => s.incomeDrafts[key]);
  const permissions = useQuery({
    queryKey: ["business", scope, "permissions"],
    queryFn: async ({ signal }) => {
      const p = permissionsSchema.parse(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/permissions`,
          { signal },
        ),
      );
      if (p.groupId !== groupId) throw new Error("Scope mismatch");
      return p;
    },
  });
  const allowed =
    !permissions.isError &&
    ["owner", "admin", "co-admin"].includes(
      permissions.data?.currentUserRole || "",
    );
  const patch = (p: Partial<NonNullable<typeof draft>>) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft(key, p);
  };
  const values = draft?.values.status
    ? draft.values
    : {
        status: String(form.source?.paymentStatus || "unpaid"),
        amount: String(form.source?.paidAmount || ""),
        method: String(form.source?.paymentMethod || ""),
        date: String(form.source?.paidAt || "").slice(0, 10),
      };
  const locked =
    disabled || !id || !allowed || !!draft?.busy || !!draft?.uncertain;
  async function save() {
    if (locked) return;
    let body;
    try {
      body = invoicePaymentPayload(
        values,
        Number(form.source?.totals?.total ?? form.source?.total),
      );
    } catch {
      patch({
        message: tr(
          "Revisa el importe pagado y la fecha. El pago parcial debe ser menor que el total.",
          "Check the paid amount and date. A partial payment must be below the total.",
        ),
      });
      return;
    }
    if (
      !(await confirmMessage(tr(
          "¿Guardar el estado de pago de esta factura?",
          "Save this invoice’s payment status?",
        ), "save"))
    )
      return;
    patch({ busy: true, message: "" });
    let written = false;
    try {
      const fresh = parseDocument(
        await api.request(`/invoices/${encodeURIComponent(id)}`),
        groupId,
        id,
      );
      if (documentRevision(fresh) !== documentRevision(form.source!))
        throw new Error("Changed invoice");
      if (useWorkspace.getState().scope !== scope) return;
      written = true;
      const source = parseDocument(
        await api.request(`/invoices/${encodeURIComponent(id)}/payment`, {
          method: "PATCH",
          body,
        }),
        groupId,
        id,
      );
      if (useWorkspace.getState().scope !== scope) return;
      onSaved(source);
      patch({
        values: {},
        dirty: false,
        busy: false,
        message: tr("Pago guardado.", "Payment saved."),
      });
      toast.success(tr("Pago guardado", "Payment saved"));
      void cache.invalidateQueries({ queryKey: ["business", scope] });
    } catch (e) {
      if (useWorkspace.getState().scope !== scope) return;
      toast.error(tr("No se pudo confirmar el pago. Revisa su estado antes de reintentar.", "Payment could not be confirmed. Review its status before retrying."));
      const uncertain =
        written &&
        !(e instanceof ApiError && e.status >= 400 && e.status < 500);
      patch({
        busy: false,
        uncertain,
        message: uncertain
          ? t("docUncertain")
          : e instanceof ApiError
            ? e.message
            : t("docConflict"),
      });
    }
  }
  return (
    <EditingSurface className="invoice-payment-summary">
      <h3>{t("invoicePaymentStatus")}</h3>
      <fieldset disabled={locked}>
        <small className="payment-save-state">{draft?.busy ? tr("Guardando…", "Saving…") : draft?.dirty ? tr("Cambios de pago sin guardar", "Unsaved payment changes") : id ? tr("Pago guardado", "Saved payment") : tr("Sin pago registrado", "No payment recorded")}</small>
        <div
          className="section-tabs"
          role="group"
          aria-label={t("invoicePaymentStatus")}
        >
          {(["unpaid", "paid", "partial"] as const).map((status) => (
            <Button
              type="button"
              key={status}
              variant="ghost"
              aria-pressed={values.status === status}
              onClick={() =>
                patch({
                  values: { ...values, status },
                  dirty: true,
                  message: "",
                })
              }
            >
              {t(
                status === "paid"
                  ? "invoicePaid"
                  : status === "partial"
                    ? "invoicePartial"
                    : "invoiceUnpaid",
              )}
            </Button>
          ))}
        </div>
        {values.status !== "unpaid" && (
          <div className="invoice-payment-fields">
            {values.status === "partial" && (
              <label>
                {tr("Importe pagado", "Paid amount")}
                <input
                  inputMode="decimal"
                  value={values.amount || ""}
                  onChange={(e) =>
                    patch({
                      values: { ...values, amount: e.target.value },
                      dirty: true,
                    })
                  }
                />
              </label>
            )}
            <label>
              {tr("Fecha del pago", "Payment date")}
              <input
                type="date"
                value={values.date || ""}
                onChange={(e) =>
                  patch({
                    values: { ...values, date: e.target.value },
                    dirty: true,
                  })
                }
              />
            </label>
            <label>
              {tr("Método de pago", "Payment method")}
              <input
                value={values.method || ""}
                onChange={(e) =>
                  patch({
                    values: { ...values, method: e.target.value },
                    dirty: true,
                  })
                }
              />
            </label>
          </div>
        )}
        <Button
          type="button"
          variant="secondary"
          disabled={!draft?.dirty}
          onClick={() => void save()}
        >
          {tr("Guardar pago", "Save payment")}
        </Button>
      </fieldset>
      {(!id || disabled) && (
        <small>
          {tr(
            "Guarda primero los cambios de la factura para actualizar el pago.",
            "Save invoice changes before updating payment.",
          )}
        </small>
      )}
      {draft?.uncertain && (
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            if (!(await confirmMessage(t("docReloadConfirm"), "discard"))) return;
            try {
              const source = parseDocument(
                await api.request(`/invoices/${encodeURIComponent(id)}`),
                groupId,
                id,
              );
              if (useWorkspace.getState().scope !== scope) return;
              onSaved(source);
              patch({
                values: {},
                dirty: false,
                uncertain: false,
                message: tr(
                  "Revisa el estado de pago actualizado.",
                  "Review the refreshed payment status.",
                ),
              });
            } catch {
              patch({ message: t("error") });
            }
          }}
        >
          {t("docReload")}
        </Button>
      )}
      {draft?.message && <p role="status">{draft.message}</p>}
    </EditingSurface>
  );
}

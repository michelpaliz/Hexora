import type { ActivityNotification } from "./contracts";
export function notificationTitle(item: ActivityNotification, locale: string) {
  const labels: Record<string, [string, string]> = {
    "notification.recurringInvoice.draftCreated.title": [
      "Recurring draft invoice created",
      "Borrador de factura recurrente creado",
    ],
    "notification.invoice.issued.title": ["Invoice issued", "Factura emitida"],
    "notification.receipt.issued.title": ["Receipt issued", "Recibo emitido"],
    "notification.presupuesto.issued.title": [
      "Quotation issued",
      "Presupuesto emitido",
    ],
    "notification.bankExpensesDetected.title": [
      "Bank expenses detected",
      "Gastos bancarios detectados",
    ],
  };
  return (
    labels[item.titleKey ?? ""]?.[locale.startsWith("es") ? 1 : 0] ||
    item.fallbackTitle ||
    (locale.startsWith("es") ? "Notificación" : "Notification")
  );
}
export function notificationAmount(item: ActivityNotification, locale: string) {
  const n = item.args?.amount ?? item.args?.totalAmount;
  if (n == null) return "";
  const currency = item.args?.currency;
  return new Intl.NumberFormat(
    locale,
    currency && /^[A-Z]{3}$/.test(currency)
      ? { style: "currency", currency }
      : { maximumFractionDigits: 2 },
  ).format(n);
}
export function notificationSummary(
  item: ActivityNotification,
  locale: string,
) {
  if (item.args?.count != null)
    return `${item.args.count} ${locale.startsWith("es") ? "movimientos" : "transactions"} · ${notificationAmount(item, locale) || "—"}`;
  return (
    [
      item.args?.documentNumber,
      item.args?.clientName,
      item.args?.seriesName,
      notificationAmount(item, locale),
    ]
      .filter(Boolean)
      .join(" · ") ||
    item.fallbackMessage ||
    ""
  );
}
export function notificationMessage(
  item: ActivityNotification,
  locale: string,
) {
  const a = item.args;
  if (
    item.titleKey === "notification.recurringInvoice.draftCreated.title" &&
    a?.clientName &&
    a.seriesName
  ) {
    const amount = notificationAmount(item, locale);
    return locale.startsWith("es")
      ? `Se ha creado un borrador de factura para ${a.clientName} a partir de la recurrencia «${a.seriesName}»${amount ? ` por ${amount}` : ""}.`
      : `A draft invoice for ${a.clientName} was created from recurrence “${a.seriesName}”${amount ? ` for ${amount}` : ""}.`;
  }
  if (
    item.titleKey === "notification.bankExpensesDetected.title" &&
    a?.count != null
  )
    return locale.startsWith("es")
      ? `Se han detectado ${a.count} gastos bancarios${notificationAmount(item, locale) ? ` por ${notificationAmount(item, locale)}` : ""}.`
      : `${a.count} bank expenses were detected${notificationAmount(item, locale) ? ` totaling ${notificationAmount(item, locale)}` : ""}.`;
  return item.fallbackMessage || "";
}
export function relativeNotificationTime(
  timestamp: string | null | undefined,
  locale: string,
) {
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return "—";
  const hours = (Date.parse(timestamp) - Date.now()) / 3600000;
  const unit =
    Math.abs(hours) < 1 ? "minute" : Math.abs(hours) < 24 ? "hour" : "day";
  return new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
    style: "short",
  }).format(
    Math.round(
      unit === "minute" ? hours * 60 : unit === "day" ? hours / 24 : hours,
    ),
    unit,
  );
}

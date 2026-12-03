import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  MailCheck,
  Landmark,
  Sparkles,
  Route,
  Check,
  CircleCheck,
  Info,
} from "lucide-react";
import { useSession } from "@/app/session";
import { permissionsSchema } from "@/services/contracts";
import { api, ApiError } from "@/services/api";
import type { PremiumKey } from "./contracts";
import "./premium.css";
import { useBusiness } from "@/app/business-context";
import { flutterUrl } from "@/app/session";
import { entityId } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { EditingSurface, State } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { premiumAccess, premiumKeys, subscriptionSchema } from "./contracts";
const titles = {
  email: "premiumEmailTitle",
  banking: "premiumBankTitle",
  aiChat: "premiumAiTitle",
  routeOptimization: "premiumRoutesTitle",
} as const;
const descriptions = {
  email: "premiumEmailInfo",
  banking: "premiumBankInfo",
  aiChat: "premiumAiInfo",
  routeOptimization: "premiumRoutesInfo",
} as const;
const statusLabels = {
  active: "premiumActive",
  trial: "premiumTrial",
  past_due: "premiumPastDue",
  unpaid: "premiumUnpaid",
  cancelled: "premiumCancelled",
  expired: "premiumExpired",
  inactive: "premiumInactive",
  pending: "premiumPending",
} as const;
export default function PremiumView() {
  const { business } = useBusiness();
  const { user } = useSession();
  return <PremiumContent key={`${entityId(user)}:${entityId(business)}`} />;
}
function PremiumContent() {
  const { business } = useBusiness();
  const { t, locale } = useLocale();
  const { user } = useSession(),
    navigate = useNavigate(),
    cache = useQueryClient();
  const scope = `${entityId(user)}:${entityId(business)}`;
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const [tab, setTab] = useState("features");
  const [request, setRequest] = useState<PremiumKey | null>(null),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const flight = useRef(false);
  const requestPanel = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (request) requestPanel.current?.focus();
  }, [request]);
  const pendingKey = ["business", scope, "premium-requests"];
  const pending = useQuery<Record<string, string>>({
    queryKey: pendingKey,
    queryFn: () => ({}),
    enabled: false,
    initialData: {},
    gcTime: Infinity,
  });
  const permissions = useQuery({
    queryKey: ["business", scope, "permissions"],
    queryFn: async ({ signal }) => {
      const value = permissionsSchema.parse(
        await api.request(
          `/groups/${encodeURIComponent(entityId(business))}/permissions`,
          { signal },
        ),
      );
      if (value.groupId !== entityId(business))
        throw new Error("Business scope mismatch");
      return value;
    },
  });
  const canManage =
    !permissions.isError &&
    ["owner", "admin", "co-admin"].includes(
      permissions.data?.currentUserRole || "",
    );
  async function sendRequest() {
    if (!request || flight.current || pending.data?.[request]) return;
    flight.current = true;
    setBusy(true);
    setError("");
    const feature = request;
    try {
      const response = await api.request<{ ok: boolean }>("/premium/requests", {
        method: "POST",
        body: { groupId: entityId(business), feature, message: message.trim() },
      });
      if (response?.ok !== true) throw new Error("Unconfirmed");
      cache.setQueryData(pendingKey, (old: Record<string, string> = {}) => ({
        ...old,
        [feature]: "pending",
      }));
      setRequest(null);
      setMessage("");
    } catch (e) {
      const uncertain = !(e instanceof ApiError) || e.status >= 500;
      if (uncertain)
        cache.setQueryData(pendingKey, (old: Record<string, string> = {}) => ({
          ...old,
          [feature]: "uncertain",
        }));
      setError(
        uncertain
          ? tr(
              "No se pudo confirmar el envío. Contacta con soporte antes de repetirlo.",
              "The send could not be confirmed. Contact support before trying again.",
            )
          : t("error"),
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  const icons = {
    email: MailCheck,
    banking: Landmark,
    aiChat: Sparkles,
    routeOptimization: Route,
  };
  const destinations = {
    email: "emails",
    banking: "bank",
    aiChat: "aiChat",
    routeOptimization: "map",
  };
  const capabilities = {
    email: [
      tr("Bandeja de entrada y conversaciones", "Inbox and conversations"),
      tr("Plantillas de mensajes predefinidos", "Reusable message templates"),
      tr("Envío de facturas en PDF", "Send invoice PDFs"),
    ],
    banking: [
      tr(
        "Movimientos e importación de extractos",
        "Transactions and statement imports",
      ),
      tr("Vinculación con facturas y gastos", "Link invoices and expenses"),
      tr("Análisis de ingresos y gastos", "Income and expense analysis"),
    ],
    aiChat: [
      tr(
        "Preguntas sobre ingresos, gastos y facturas pendientes",
        "Questions about income, expenses and outstanding invoices",
      ),
      tr(
        "Respuestas con tablas y resúmenes",
        "Answers with tables and summaries",
      ),
      tr("Sugerencias de preguntas editables", "Editable question suggestions"),
    ],
    routeOptimization: [
      tr("Orden automático de las paradas", "Automatic stop ordering"),
      tr("Basada en tus rutas guardadas", "Based on your saved routes"),
    ],
  };
  const parsed = subscriptionSchema.safeParse(business.subscription);
  const plan = parsed.success ? parsed.data : undefined;
  const missing = t("premiumMissing");
  const date = (value: string | null | undefined) =>
    value
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : missing;
  const money = (
    value: { amount: number; currency: string } | null | undefined,
  ) =>
    value
      ? new Intl.NumberFormat(locale, {
          style: "currency",
          currency: value.currency,
        }).format(value.amount)
      : missing;
  return (
    <section className="premium-page">
      <header className="premium-header">
        <div>
          <h1>{tr("Planes y Premium", "Plans and Premium")}</h1>
          <span className="premium-business">
            <Building2 size={18} />
            {business.name}
          </span>
        </div>
        <div
          className="section-tabs"
          role="tablist"
          aria-label={tr("Planes y Premium", "Plans and Premium")}
        >
          {["plan", "features"].map((value, index) => (
            <button
              type="button"
              role="tab"
              key={value}
              id={`premium-${value}-tab`}
              aria-controls={`premium-${value}`}
              aria-selected={tab === value}
              tabIndex={tab === value ? 0 : -1}
              onClick={() => setTab(value)}
              onKeyDown={(event) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  const next =
                    event.key === "Home"
                      ? "plan"
                      : event.key === "End"
                        ? "features"
                        : index === 0
                          ? "features"
                          : "plan";
                  setTab(next);
                  document.getElementById(`premium-${next}-tab`)?.focus();
                }
              }}
            >
              {value === "plan"
                ? tr("Mi plan", "My plan")
                : tr("Funciones Premium", "Premium features")}
            </button>
          ))}
        </div>
      </header>
      <div
        id="premium-plan"
        role="tabpanel"
        aria-labelledby="premium-plan-tab"
        hidden={tab !== "plan"}
      >
        <EditingSurface>
          <h2>{t("premiumPlan")}</h2>
          {!plan ? (
            business.subscription == null ? (
              <p>{t("premiumNoTerms")}</p>
            ) : (
              <State error>{t("premiumInvalid")}</State>
            )
          ) : (
            <>
              <h3>{plan.planName || missing}</h3>
              <dl className="premium-terms">
                <div>
                  <dt>{t("premiumTermsStatus")}</dt>
                  <dd>
                    {plan.status ? t(statusLabels[plan.status]) : missing}
                  </dd>
                </div>
                <div>
                  <dt>{t("premiumBasePrice")}</dt>
                  <dd>{money(plan.basePrice)}</dd>
                </div>
                <div>
                  <dt>{t("premiumFrequency")}</dt>
                  <dd>{plan.billingFrequency || missing}</dd>
                </div>
                <div>
                  <dt>{t("premiumFreeEnd")}</dt>
                  <dd>{date(plan.freePeriodEndsAt)}</dd>
                </div>
                <div>
                  <dt>{t("premiumPeriodEnd")}</dt>
                  <dd>{date(plan.currentPeriodEndsAt)}</dd>
                </div>
                <div>
                  <dt>{t("premiumNextPayment")}</dt>
                  <dd>{date(plan.nextPaymentAt)}</dd>
                </div>
                <div>
                  <dt>{t("premiumPaymentMethod")}</dt>
                  <dd>{plan.paymentMethodLabel || missing}</dd>
                </div>
                <div>
                  <dt>{t("premiumDiscount")}</dt>
                  <dd>{plan.discountLabel || missing}</dd>
                </div>
                <div>
                  <dt>{t("premiumRenewal")}</dt>
                  <dd>{plan.renewalConditions || missing}</dd>
                </div>
              </dl>
            </>
          )}
        </EditingSurface>
        <p>
          <Button asChild variant="secondary">
            <a href="mailto:billing@hexora.dev">
              {tr("Contactar con facturación", "Contact billing")}
            </a>
          </Button>
        </p>
      </div>
      <div
        id="premium-features"
        role="tabpanel"
        aria-labelledby="premium-features-tab"
        hidden={tab !== "features"}
      >
        <p className="premium-info">
          <Info size={20} aria-hidden="true" />
          {tr(
            "Las funciones Premium son opcionales y de pago. Se activan para cada negocio tras revisar tu solicitud; tu plan actual sigue incluyendo todo lo que ya usas.",
            "Premium features are optional paid add-ons. They are enabled for each business after your request is reviewed; your current plan keeps everything you already use.",
          )}
        </p>
        {request && (
          <EditingSurface className="premium-request">
            <h2 ref={requestPanel} tabIndex={-1}>
              {tr("Solicitar acceso", "Request access")}: {t(titles[request])}
            </h2>
            <p>
              {tr(
                "Enviar esta solicitud no activa la función ni confirma una compra. Hexora revisará las condiciones contigo.",
                "Sending this request does not activate the feature or confirm a purchase. Hexora will review the terms with you.",
              )}
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendRequest();
              }}
            >
              <label>
                {tr("Mensaje opcional", "Optional message")}
                <textarea
                  maxLength={2000}
                  value={message}
                  disabled={busy}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </label>
              {error && (
                <p role="alert">
                  {error}{" "}
                  <a href="mailto:billing@hexora.dev">
                    {tr("Contactar con soporte", "Contact support")}
                  </a>
                </p>
              )}
              <div>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setRequest(null)}
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={busy || !!pending.data?.[request]}
                >
                  {busy ? t("loading") : tr("Enviar solicitud", "Send request")}
                </Button>
              </div>
            </form>
          </EditingSurface>
        )}
        <div className="premium-feature-grid">
          {premiumKeys.map((key) => {
            const access = premiumAccess(
              entityId(business),
              business.features,
              key,
            );
            const terms = plan?.premiumEntitlements?.find(
              (item) => item.key === key,
            );
            const Icon = icons[key];
            const requestState = pending.data?.[key];
            return (
              <EditingSurface key={key} aria-label={t(titles[key])}>
                <div className="premium-card-top">
                  <span className="premium-icon">
                    <Icon size={25} aria-hidden="true" />
                  </span>
                  <span className="status-badge">
                    {access === "enabled" && (
                      <CircleCheck size={14} aria-hidden="true" />
                    )}
                    {access === "enabled"
                      ? tr("Activada", "Enabled")
                      : requestState === "pending"
                        ? t("premiumPending")
                        : requestState === "uncertain"
                          ? tr("Envío sin confirmar", "Send unconfirmed")
                          : t(
                              access === "disabled"
                                ? "premiumDisabled"
                                : "premiumUnknown",
                            )}
                  </span>
                </div>
                <h2>{t(titles[key])}</h2>
                <p>{t(descriptions[key])}</p>
                <ul className="premium-capabilities">
                  {capabilities[key].map((text) => (
                    <li key={text}>
                      <Check size={18} aria-hidden="true" />
                      {text}
                    </li>
                  ))}
                </ul>
                {terms && (
                  <dl className="premium-terms">
                    <div>
                      <dt>{t("premiumTermsStatus")}</dt>
                      <dd>{t(statusLabels[terms.status])}</dd>
                    </div>
                    <div>
                      <dt>{t("premiumPrice")}</dt>
                      <dd>{money(terms.price)}</dd>
                    </div>
                    <div>
                      <dt>{t("premiumExpiry")}</dt>
                      <dd>{date(terms.expiresAt)}</dd>
                    </div>
                    <div>
                      <dt>{t("premiumConditions")}</dt>
                      <dd>{terms.billingConditions || missing}</dd>
                    </div>
                  </dl>
                )}
                <footer className="premium-card-footer">
                  <small>
                    {access === "enabled"
                      ? tr(
                          "Activada para este negocio",
                          "Enabled for this business",
                        )
                      : requestState === "pending"
                        ? tr(
                            "Hexora revisará tu solicitud",
                            "Hexora will review your request",
                          )
                        : tr(
                            "Función opcional de pago",
                            "Optional paid feature",
                          )}
                  </small>
                  {access === "enabled" ? (
                    <Button
                      variant="secondary"
                      disabled={!canManage}
                      title={!canManage ? t("denied") : undefined}
                      onClick={() => void navigate("/" + destinations[key])}
                    >
                      {tr("Gestionar", "Manage")}
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      disabled={!!requestState || busy}
                      onClick={() => {
                        setRequest(key);
                        setMessage("");
                        setError("");
                      }}
                    >
                      {requestState === "pending"
                        ? tr("Solicitud pendiente", "Request pending")
                        : requestState === "uncertain"
                          ? tr("Envío sin confirmar", "Send unconfirmed")
                          : tr("Solicitar acceso", "Request access")}
                    </Button>
                  )}
                </footer>
              </EditingSurface>
            );
          })}
        </div>
      </div>
      <details className="premium-legacy">
        <summary>{tr("Más opciones", "More options")}</summary>
        <p>
          {tr(
            "La activación y los cambios de facturación requieren revisión de Hexora.",
            "Activation and billing changes require Hexora review.",
          )}{" "}
          <a href={flutterUrl}>{t("legacy")} ↗</a>
        </p>
      </details>
    </section>
  );
}

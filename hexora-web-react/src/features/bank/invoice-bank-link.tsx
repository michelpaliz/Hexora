import { confirmMessage } from "@/components/confirmation";
import { parseDocument } from "@/features/income/document-contracts";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useCalendarAccess } from "@/features/calendar/use-calendar";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { BankMatches } from "./bank-matches";
import {
  bankParams,
  canUseBank,
  initialBankFilters,
  parseBankEntries,
} from "./contracts";
import {
  availableInvoiceIncome,
  linkBankInvoices,
  parseInvoiceLinkSuggestions,
} from "./invoice-link-contracts";
import "./invoice-bank-link.css";

export function InvoiceBankLink({
  id,
  number,
  status,
}: {
  id: string;
  number: string;
  status: string;
}) {
  const { business } = useBusiness(),
    { scope, groupId, role, accessReady } = useCalendarAccess(),
    { locale, t } = useLocale(),
    cache = useQueryClient();
  const tr = (en: string, es: string) => (locale === "es" ? es : en);
  const allowed =
    accessReady && canUseBank(groupId, business.features, role || "");
  const key = `invoice-bank-link:${id}`,
    draft = useWorkspace((s) => s.incomeDrafts[key]);
  const [manual, setManual] = useState(false),
    [search, setSearch] = useState(""),
    [debounced, setDebounced] = useState(""),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState("");
  const flight = useRef<AbortController | null>(null);
  const same = () => useWorkspace.getState().scope === scope;
  const patch = (data: Partial<NonNullable<typeof draft>>) => {
    if (same()) useWorkspace.getState().setIncomeDraft(key, data);
  };
  useEffect(() => () => flight.current?.abort(), []);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search);
      setPage(1);
      setSelected("");
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  const enabled = allowed && status === "issued";
  const suggestions = useQuery({
    queryKey: ["business", scope, "invoiceLinkSuggestions", id],
    enabled,
    retry: false,
    queryFn: async ({ signal }) =>
      parseInvoiceLinkSuggestions(
        await api.request(
          `/invoices/group/${encodeURIComponent(groupId)}/link-suggestions?status=issued&linkStatus=unlinked&limit=100`,
          { signal },
        ),
      ).filter((s) => s.invoiceId === id),
  });
  const params = bankParams(groupId, {
    ...initialBankFilters(),
    type: "income",
    search: debounced,
    page,
  });
  const entries = useQuery({
    queryKey: ["business", scope, "invoiceLinkEntries", id, params.toString()],
    enabled: enabled && manual,
    retry: false,
    queryFn: async ({ signal }) =>
      parseBankEntries(
        await api.request(`/statements/entries?${params}`, { signal }),
        groupId,
        page,
      ),
  });
  const rows = entries.data?.items.filter(availableInvoiceIncome) || [];
  const selectedRow = rows.find((r) => r._id === selected);
  const locked = !!(draft?.busy || draft?.uncertain);
  async function save(entryId: string, ids: string[], isManual: boolean) {
    if (
      !same() ||
      !enabled ||
      flight.current ||
      useWorkspace.getState().incomeDrafts[key]?.busy ||
      useWorkspace.getState().incomeDrafts[key]?.uncertain ||
      !ids.includes(id)
    )
      return;
    if (
      !(await confirmMessage(tr(
          `Link the transaction to invoice ${number}${ids.length > 1 ? ` and ${ids.length - 1} other invoice(s)` : ""}? This replaces the transaction’s invoice links and updates payment reconciliation.`,
          `¿Vincular el movimiento a la factura ${number}${ids.length > 1 ? ` y ${ids.length - 1} factura(s) más` : ""}? Sustituye sus vínculos de facturas y actualiza la conciliación de pagos.`,
        ), "replace"))
    )
      return;
    const controller = new AbortController();
    flight.current = controller;
    patch({ busy: true, message: "" });
    let sent = false;
    try {
      if (isManual) {
        const latest = parseBankEntries(
          await api.request(`/statements/entries?${params}`, {
            signal: controller.signal,
          }),
          groupId,
          page,
        );
        const row = latest.items.find((r) => r._id === entryId);
        if (!row || !availableInvoiceIncome(row))
          throw new ApiError(
            409,
            tr(
              "This transaction is no longer available. Refresh and select again.",
              "Este movimiento ya no está disponible. Actualiza y selecciona de nuevo.",
            ),
          );
      }
      const current = parseDocument(
        await api.request(`/invoices/${encodeURIComponent(id)}`, {
          signal: controller.signal,
        }),
        groupId,
        id,
      );
      if (current.status !== "issued")
        throw new ApiError(
          409,
          tr(
            "This invoice is no longer issued. Refresh its details.",
            "Esta factura ya no está emitida. Actualiza sus datos.",
          ),
        );
      if (!same()) return;
      sent = true;
      await linkBankInvoices(groupId, entryId, ids, controller.signal);
      if (same()) {
        patch({
          message: tr(
            "Invoice linked. Payment reconciliation has been refreshed.",
            "Factura vinculada. Se ha actualizado la conciliación de pagos.",
          ),
          dirty: false,
        });
        setSelected("");
        await cache.invalidateQueries({ queryKey: ["business", scope] });
      }
    } catch (e) {
      if (same())
        patch({
          uncertain:
            sent &&
            !(e instanceof ApiError && e.status >= 400 && e.status < 500),
          message:
            e instanceof ApiError && e.status >= 400 && e.status < 500
              ? e.message
              : tr(
                  "The result could not be confirmed. Review the invoice and bank transaction before trying again.",
                  "No se pudo confirmar el resultado. Revisa la factura y el movimiento antes de volver a intentarlo.",
                ),
        });
    } finally {
      flight.current = null;
      patch({ busy: false });
    }
  }
  if (!accessReady) return <State>{t("loading")}</State>;
  if (!allowed)
    return (
      <State>
        {tr(
          "Linking requires banking access and a business administrator role.",
          "La vinculación requiere acceso bancario y un rol de administrador de empresa.",
        )}
      </State>
    );
  if (status !== "issued")
    return (
      <State>
        {tr(
          "Only issued invoices can be linked to bank transactions.",
          "Solo las facturas emitidas se pueden vincular a movimientos bancarios.",
        )}
      </State>
    );
  return (
    <section className="invoice-bank-link" aria-label={t("detailLinks")}>
      {draft?.message && <p role="status">{draft.message}</p>}
      {draft?.uncertain && (
        <Button
          variant="secondary"
          onClick={async () => {
            const result = await suggestions.refetch();
            const refreshed = manual ? await entries.refetch() : null;
            if (
              result.isSuccess &&
              (!refreshed || refreshed.isSuccess) &&
              (await confirmMessage(tr(
                  "I have reviewed the invoice and transaction and want to enable linking again.",
                  "He revisado la factura y el movimiento y quiero volver a habilitar la vinculación.",
                ), "link"))
            )
              patch({ uncertain: false });
          }}
        >
          {tr("Review result", "Revisar resultado")}
        </Button>
      )}
      <div className="invoice-bank-link-modes">
        <Button
          variant="secondary"
          disabled={locked}
          aria-pressed={!manual}
          onClick={() => setManual(false)}
        >
          {tr("Suggested matches", "Coincidencias sugeridas")}
        </Button>
        <Button
          variant="secondary"
          disabled={locked}
          aria-pressed={manual}
          onClick={() => setManual(true)}
        >
          {tr("Link manually", "Vincular manualmente")}
        </Button>
      </div>
      {!manual ? (
        suggestions.isPending ? (
          <State>{t("loading")}</State>
        ) : suggestions.isError ? (
          <State error>
            {t("error")}
            <Button onClick={() => void suggestions.refetch()}>
              {t("retry")}
            </Button>
          </State>
        ) : suggestions.data?.length ? (
          <>
            {suggestions.data.map((s) => (
              <div key={s.entryId}>
                <p>
                  {s.concept ||
                    s.entryConcept ||
                    s.description ||
                    tr("Bank transaction", "Movimiento bancario")}{" "}
                  {s.amountFormatted}
                </p>
                <BankMatches
                  key={`${id}:${s.entryId}`}
                  row={{ _id: s.entryId, groupId }}
                  groupId={groupId}
                  scope={scope}
                  requiredInvoiceId={id}
                  disabled={locked}
                  onManual={() => setManual(true)}
                  onLink={(ids) => void save(s.entryId, ids, false)}
                />
              </div>
            ))}
          </>
        ) : (
          <State>
            {tr(
              "No suggested transaction found. You can link an incoming transaction manually.",
              "No se encontró un movimiento sugerido. Puedes vincular un ingreso manualmente.",
            )}
          </State>
        )
      ) : (
        <>
          <input
            aria-label={tr(
              "Search bank transactions",
              "Buscar movimientos bancarios",
            )}
            placeholder={tr("Search description…", "Buscar concepto…")}
            value={search}
            disabled={locked}
            onChange={(e) => setSearch(e.target.value)}
          />
          <p>
            {tr(
              "Only unlinked incoming transactions on this page are available. Browse further pages if needed.",
              "Solo se muestran los ingresos sin vincular de esta página. Puedes consultar más páginas.",
            )}
          </p>
          {entries.isPending ? (
            <State>{t("loading")}</State>
          ) : entries.isError ? (
            <State error>
              {t("error")}
              <Button onClick={() => void entries.refetch()}>
                {t("retry")}
              </Button>
            </State>
          ) : (
            <>
              <div className="invoice-bank-link-rows">
                {rows.map((row) => (
                  <label key={row._id}>
                    <input
                      type="radio"
                      name={`bank-entry-${id}`}
                      checked={selected === row._id}
                      disabled={
                        locked || entries.isFetching || search !== debounced
                      }
                      onChange={() => setSelected(row._id)}
                    />
                    <span>
                      <strong>
                        {row.description ||
                          row.details ||
                          tr("Bank transaction", "Movimiento bancario")}
                      </strong>
                      <small>
                        {(row.valueDate || row.date || "").slice(0, 10)}
                      </small>
                    </span>
                    <strong>
                      {new Intl.NumberFormat(locale, {
                        style: "currency",
                        currency: "EUR",
                      }).format(row.amount!)}
                    </strong>
                  </label>
                ))}
              </div>
              {!rows.length && (
                <State>
                  {tr(
                    "No available transactions on this page.",
                    "No hay movimientos disponibles en esta página.",
                  )}
                </State>
              )}
              <div className="invoice-bank-link-modes">
                <Button
                  variant="secondary"
                  disabled={locked || entries.isFetching || page === 1}
                  onClick={() => {
                    setPage(page - 1);
                    setSelected("");
                  }}
                >
                  {tr("Previous", "Anterior")}
                </Button>
                <span>
                  {page} / {entries.data?.totalPages || 1}
                </span>
                <Button
                  variant="secondary"
                  disabled={
                    locked ||
                    entries.isFetching ||
                    page >= (entries.data?.totalPages || 1)
                  }
                  onClick={() => {
                    setPage(page + 1);
                    setSelected("");
                  }}
                >
                  {tr("Next", "Siguiente")}
                </Button>
              </div>
            </>
          )}
          <Button
            disabled={
              locked ||
              !selectedRow ||
              entries.isFetching ||
              search !== debounced
            }
            onClick={() =>
              selectedRow && void save(selectedRow._id, [id], true)
            }
          >
            {tr("Link transaction", "Vincular movimiento")}
          </Button>
        </>
      )}
    </section>
  );
}

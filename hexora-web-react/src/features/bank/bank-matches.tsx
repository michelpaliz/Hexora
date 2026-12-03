import { confirmMessage } from "@/components/confirmation";
import "./bank.css";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, Link, ListTodo as ListPen } from "lucide-react";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { type BankEntry } from "./contracts";
import {
  parseBankMatches,
  matchLinked,
  type BankMatch,
} from "./match-contracts";

export function BankMatches({
  row,
  groupId,
  scope,
  disabled,
  onManual,
  onLink,
  requiredInvoiceId,
}: {
  row: BankEntry;
  groupId: string;
  scope: string;
  disabled: boolean;
  onManual: () => void;
  onLink: (ids: string[]) => void;
  requiredInvoiceId?: string;
}) {
  const { locale } = useLocale();
  const tr = (en: string, es: string) => (locale.startsWith("es") ? es : en);
  const [selectedId, select] = useState<string>();
  const [sort, setSort] = useState("score");
  const matches = useQuery({
    queryKey: ["business", scope, "bankMatches", row._id, locale],
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 60000,
    queryFn: async ({ signal }) =>
      parseBankMatches(
        await api.request(
          `/statements/entries/${encodeURIComponent(row._id)}/ai-match-suggestions`,
          {
            method: "POST",
            signal,
            body: {
              groupId,
              direction: "auto",
              maxCombinationSize: 3,
              limit: 12,
              tolerance: 0.05,
              maxWindowDays: 180,
              method: "auto",
              includeLinked: true,
              locale,
            },
          },
        ),
        row._id,
        (row.amount ?? 0) < 0,
      ),
  });
  const all = [...(matches.data?.suggestions ?? [])].filter(s => !requiredInvoiceId || s.documents.some(d => d.documentKind === "invoice" && d.id === requiredInvoiceId)).sort(
    (a, b) => a.rank - b.rank,
  );
  const best = all[0];
  const selected = all.find(
    (s) => s.suggestionId === (selectedId ?? best?.suggestionId),
  );
  const date = (s: BankMatch) =>
    s.documents
      .map((d) => d.issueDate ?? "")
      .sort()
      .at(-1) ?? "";
  const money = (n: number, currency = "EUR") =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: /^[A-Z]{3}$/.test(currency) ? currency : "EUR",
    }).format(n);
  const displayDate = (value: string) =>
    Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat(locale).format(new Date(value))
      : "—";
  const others = all
    .filter((s) => s !== best)
    .sort((a, b) =>
      sort === "date"
        ? date(b).localeCompare(date(a))
        : sort === "difference"
          ? Math.abs(a.amountDelta) - Math.abs(b.amountDelta)
          : a.rank - b.rank,
    );
  const groups = new Map<string, BankMatch[]>();
  for (const s of others) {
    const key = date(s).slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const card = (s: BankMatch, top = false) => (
    <article
      key={s.suggestionId}
      className="bank-match-card"
      data-selected={selected?.suggestionId === s.suggestionId}
    >
      <label className="bank-match-choice">
        <input
          type="radio"
          name={`bank-match-${row._id}`}
          checked={selected?.suggestionId === s.suggestionId}
          disabled={disabled || matches.isFetching}
          onChange={() => select(s.suggestionId)}
        />
        <span className="bank-match-info">
          <strong>
            {s.documents.map((d) => d.documentNumber || d.id).join(" · ")}
          </strong>
          <small>
            {s.counterpartyName || s.documents[0].counterpartyName || "—"} ·{" "}
            {displayDate(date(s))}
          </small>
        </span>
        <span className="bank-match-amount">
          <strong>{money(s.totalAmount, s.documents[0].currency)}</strong>
          <small>
            Δ {money(Math.abs(s.amountDelta), s.documents[0].currency)}
          </small>
        </span>
      </label>
      <div className="bank-match-badges">
        {top && <span>{tr("Best match", "Mejor coincidencia")}</span>}
        <span>
          {tr("Match", "Coincidencia")} {Math.round(s.score * 100)}%
        </span>
        {matchLinked(s) && (
          <span className="bank-match-warning">
            {tr("Already linked", "Ya vinculado")}
          </span>
        )}
      </div>
      <details>
        <summary>
          {tr("View details and explanation", "Ver detalles y explicación")}
        </summary>
        <ul>
          {s.documents.map((d) => (
            <li key={d.id}>
              {d.documentNumber || d.id} · {displayDate(d.issueDate ?? "")} ·{" "}
              {money(d.total, d.currency)}
            </li>
          ))}
        </ul>
        {s.reasonLabels.length > 0 && (
          <ul>
            {s.reasonLabels.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        )}
        {s.ai?.rationale && <p>{s.ai.rationale}</p>}
        {s.ai?.flagLabels.map((f, i) => (
          <p key={i}>{f}</p>
        ))}
        {s.ai && Math.abs(s.score - s.ai.confidence) >= 0.15 && (
          <p>
            {tr(
              "Score and AI confidence disagree. Review carefully.",
              "La puntuación y la confianza de IA difieren. Revisa con cuidado.",
            )}
          </p>
        )}
        {matchLinked(s) && (
          <p>
            {tr(
              "Already linked documents may change another reconciliation.",
              "Los documentos ya vinculados pueden modificar otra conciliación.",
            )}
          </p>
        )}
        {!s.apply.supported && (
          <p>
            {tr(
              "Use manual linking for this match.",
              "Utiliza la vinculación manual para esta coincidencia.",
            )}
          </p>
        )}
      </details>
    </article>
  );
  return (
    <div className="bank-matches">
      <div className="bank-match-scroll" aria-busy={matches.isFetching}>
        <div className="bank-match-toolbar">
          <strong role="status">
            {matches.isFetching
              ? tr("Searching for matches…", "Buscando coincidencias…")
              : `${all.length} ${tr("suggested matches", "coincidencias sugeridas")} · ${matches.data?.aiUsed ? "IA / AI" : tr("rules", "por reglas")}`}
          </strong>
          <Button
            variant="ghost"
            size="icon"
            title={tr("Refresh matches", "Actualizar coincidencias")}
            aria-label={tr("Refresh matches", "Actualizar coincidencias")}
            disabled={disabled || matches.isFetching}
            onClick={() => {
              select(undefined);
              void matches.refetch();
            }}
          >
            <RefreshCw size={18} />
          </Button>
        </div>
        {matches.isFetching && (
          <progress
            aria-label={tr("Searching for matches", "Buscando coincidencias")}
          />
        )}
        {matches.isError ? (
          <p role="alert">
            {tr(
              "Could not load matches. Retry or link manually.",
              "No se pudieron cargar las coincidencias. Reintenta o vincula manualmente.",
            )}
          </p>
        ) : !matches.isPending && !all.length ? (
          <p>
            {tr(
              "No suggested matches. You can search documents manually.",
              "No hay coincidencias sugeridas. Puedes buscar documentos manualmente.",
            )}
          </p>
        ) : null}
        {!matches.isError && best && (
          <>
            {card(best, true)}
            <div
              className="bank-match-sort"
              role="group"
              aria-label={tr("Sort matches", "Ordenar coincidencias")}
            >
              <span>{tr("Sort:", "Ordenar:")}</span>
              {[
                ["score", tr("Match", "Coincidencia")],
                ["date", tr("Document date", "Fecha documento")],
                ["difference", tr("Difference", "Diferencia")],
              ].map(([key, label]) => (
                <Button
                  key={key}
                  variant="ghost"
                  aria-pressed={sort === key}
                  onClick={() => setSort(key)}
                >
                  {label}
                </Button>
              ))}
            </div>
            {Array.from(groups, ([month, items]) => (
              <details className="bank-match-month" key={month} open>
                <summary>
                  {/^\d{4}-\d{2}$/.test(month)
                    ? new Intl.DateTimeFormat(locale, {
                        month: "long",
                        year: "numeric",
                      }).format(new Date(`${month}-01T12:00:00`))
                    : tr("No date", "Sin fecha")}{" "}
                  <span>{items.length}</span>
                </summary>
                {items.map((s) => card(s))}
              </details>
            ))}
          </>
        )}
      </div>
      <footer className="bank-match-footer">
        <small>
          {selected && !matches.isError
            ? `#${selected.rank} · ${Math.round(selected.score * 100)}% · ${selected.documents.length} ${tr("document(s)", "documento(s)")}`
            : tr(
                "Select a match to continue",
                "Selecciona una coincidencia para continuar",
              )}
        </small>
        <Button
          disabled={
            disabled ||
            matches.isFetching ||
            !matches.isSuccess ||
            !selected?.apply.supported
          }
          onClick={async () => {
            if (
              !selected ||
              !matches.isSuccess ||
              matches.isFetching ||
              disabled
            )
              return;
            if (
              (matchLinked(selected) ||
                selected.score < 0.5 ||
                (selected.ai &&
                  Math.abs(selected.score - selected.ai.confidence) >= 0.15) ||
                Math.abs(selected.amountDelta) >
                  Math.max(Math.abs(row.amount ?? 0) * 0.05, 0.01)) &&
              !(await confirmMessage(tr(
                  "This match needs extra review (existing links, low/conflicting confidence or amount difference). Continue to link confirmation?",
                  "Esta coincidencia requiere revisión adicional (vínculos existentes, confianza baja/contradictoria o diferencia de importe). ¿Continuar a la confirmación?",
                ), "link"))
            )
              return;
            onLink(selected.documents.map((d) => d.id));
          }}
        >
          <Link size={16} />
          {tr("Link match", "Vincular coincidencia")}
        </Button>
        <Button variant="secondary" disabled={disabled} onClick={onManual}>
          <ListPen size={16} />
          {tr("Link manually", "Vincular manualmente")}
        </Button>
      </footer>
    </div>
  );
}

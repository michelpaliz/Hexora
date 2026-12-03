import { useNavigate } from "react-router-dom";
import { useBusiness } from "@/app/business-context";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { resultSchema, tableRequest, type Reply } from "./contracts";

export function Results({ reply, scope, groupId }: { reply: Reply; scope: string; groupId: string }) {
  const { t, locale } = useLocale();
  const navigate = useNavigate();
  const { canRead } = useBusiness();
  const [page, setPage] = useState(1);
  const [dates, setDates] = useState({ from: "", to: "" });
  const [filter, setFilter] = useState(dates);
  const request = tableRequest(reply.tableQuery, groupId, page, filter.from, filter.to);
  const remote = useQuery({ queryKey: ["business", scope, "ai-table", request], enabled: !!request,
    queryFn: async ({ signal }) => resultSchema.parse(await api.request(request!.endpoint, { method: "POST", body: request!.body, signal })), retry: false });
  const table = request ? remote.data?.table : reply.table;
  const rows = table?.rows.filter(row => row.isSummaryRow !== true) ?? [];
  const pages = request ? Math.max(1, remote.data?.pagination.totalPages ?? 1) : Math.max(1, Math.ceil(rows.length / 10));
  const visible = request ? rows : rows.slice((page - 1) * 10, page * 10);
  return <section className="ai-results" aria-label={t("aiResults")}>
    <h2>{t("aiResults")}</h2>
    {canRead && request && <Button variant="secondary" onClick={() => void navigate(request.endpoint.endsWith("bank-movements") ? "/bank" : "/invoices")}>{request.endpoint.endsWith("bank-movements") ? (locale === "es" ? "Abrir Banco" : "Open Bank") : (locale === "es" ? "Ver facturas" : "View invoices")}</Button>}
    {request && <form className="ai-result-filter" onSubmit={e => { e.preventDefault(); setPage(1); setFilter(dates); }}>
      <label>{t("aiFrom")}<input type="date" required value={dates.from} onChange={e => setDates({ ...dates, from: e.target.value })} /></label>
      <label>{t("aiTo")}<input type="date" required min={dates.from} value={dates.to} onChange={e => setDates({ ...dates, to: e.target.value })} /></label>
      <Button type="submit" variant="secondary">{t("aiFilter")}</Button>
      <Button type="button" variant="ghost" onClick={() => { setDates({from:"",to:""}); setFilter({from:"",to:""}); setPage(1); }}>{t("aiClear")}</Button>
    </form>}
    {remote.isFetching && request && <p role="status">{t("aiThinking")}</p>}
    {remote.isError && <p role="alert">{t("aiFailure")} <Button onClick={() => void remote.refetch()}>{t("retry")}</Button></p>}
    {table && <><div className="ai-result-table"><table><thead><tr>{table.columns.map(c => <th key={c.key} style={{textAlign:c.align === "right" ? "right" : "left"}}>{c.label}</th>)}</tr></thead><tbody>{visible.map((row,i) => <tr key={i}>{table.columns.map(c => <td key={c.key} style={{textAlign:c.align === "right" ? "right" : "left"}}>{typeof row[c.key] === "string" || typeof row[c.key] === "number" ? String(row[c.key]) : "—"}</td>)}</tr>)}</tbody></table></div>
      {!rows.length && <p>{t("aiNoResults")}</p>}
      {table.summary && <div className="ai-result-summary"><strong>{table.summary.label}</strong><strong>{table.summary.amountFormatted ?? "—"}</strong></div>}
      <footer className="ai-result-summary"><span>{t("aiRows")}: {remote.data?.pagination.totalRows ?? table.totalAvailable ?? rows.length} · {page} / {pages}</span><div><Button variant="ghost" disabled={page <= 1 || remote.isFetching} onClick={() => setPage(page - 1)} aria-label={t("aiPrevious")}>‹</Button><Button variant="ghost" disabled={page >= pages || remote.isFetching} onClick={() => setPage(page + 1)} aria-label={t("aiNext")}>›</Button></div></footer>
      {(remote.data?.truncated || (!request && table.hasMore)) && <p>{t("aiPartial")}</p>}
    </>}
  </section>;
}

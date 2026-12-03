import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocale } from "@/i18n";
import { Toolbar, State } from "@/components/surfaces";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { fetchBankComparison, fetchBankStatus } from "./analytics-data";
export function BankAdvanced({
  groupId,
  scope,
  batch,
  year,
  report,
}: {
  groupId: string;
  scope: string;
  batch: string;
  year: string;
  report: "status" | "comparison";
}) {
  const { locale, t } = useLocale(),
    tr = (es: string, en: string) => (locale === "es" ? es : en);
  const [start, setStart] = useState(26),
    [end, setEnd] = useState(20);
  const valid =
    report === "status" ||
    (/^\d{4}$/.test(year) && Number(year) >= 1900 && Number(year) <= 9999);
  const status = useQuery({
    queryKey: ["business", scope, "bankStatus", batch],
    enabled: report === "status",
    queryFn: ({ signal }) => fetchBankStatus(groupId, batch, signal),
  });
  const comparison = useQuery({
    queryKey: ["business", scope, "bankComparison", batch, year, start, end],
    enabled: report === "comparison" && valid,
    queryFn: ({ signal }) =>
      fetchBankComparison(groupId, batch, Number(year), start, end, signal),
  });
  const query = report === "status" ? status : comparison;
  const money = (n: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  return (
    <section>

      {report === "comparison" && (
        <>
          <p>
            {tr(
              "Mes natural frente a ventana de liquidación: desde el día inicial hasta el día final del mes siguiente (ambos incluidos).",
              "Calendar month versus settlement window: from the start day through the end day of the following month (inclusive).",
            )}
          </p>
          <Toolbar>
            {[
              [tr("Día inicial", "Start day"), start, setStart],
              [tr("Día final", "End day"), end, setEnd],
            ].map(([label, value, set]) => (
              <label key={String(label)}>
                {String(label)}
                <select
                  value={Number(value)}
                  onChange={(e) =>
                    (set as (v: number) => void)(Number(e.target.value))
                  }
                >
                  {Array.from({ length: 31 }, (_, i) => (
                    <option key={i + 1}>{i + 1}</option>
                  ))}
                </select>
              </label>
            ))}
          </Toolbar>
        </>
      )}
      {!valid ? (
        <State>
          {tr("Selecciona un año para comparar.", "Select a year to compare.")}
        </State>
      ) : query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <>
          <div className="table-scroll">
            <DataTable>
              <thead>
                <tr>
                  {(report === "status"
                    ? [
                        tr("Extracto", "Statement"),
                        tr("Último movimiento", "Latest transaction"),
                        tr("Días transcurridos", "Days elapsed"),
                        tr("Umbral (días)", "Threshold (days)"),
                        t("status"),
                      ]
                    : [
                        tr("Mes", "Month"),
                        tr("Ingresos naturales", "Calendar income"),
                        tr("Gastos naturales", "Calendar expenses"),
                        tr("Neto natural", "Calendar net"),
                        tr("Ingresos liquidación", "Settlement income"),
                        tr("Gastos liquidación", "Settlement expenses"),
                        tr("Neto liquidación", "Settlement net"),
                      ]
                  ).map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report === "status"
                  ? status.data?.map((row) => (
                      <tr key={row.id}>
                        <td>{row.name}</td>
                        <td>
                          {row.lastDate
                            ? new Intl.DateTimeFormat(locale).format(
                                new Date(row.lastDate),
                              )
                            : "—"}
                        </td>
                        <td>{row.daysSince ?? "—"}</td>
                        <td>{row.thresholdDays}</td>
                        <td>
                          {row.stale
                            ? tr("Atrasado", "Stale")
                            : tr("Actualizado", "Fresh")}
                        </td>
                      </tr>
                    ))
                  : comparison.data?.map((row) => (
                      <tr key={row.month}>
                        <td>
                          {new Intl.DateTimeFormat(locale, {
                            month: "long",
                            timeZone: "UTC",
                          }).format(
                            new Date(Date.UTC(Number(year), row.month - 1, 1)),
                          )}
                        </td>
                        {[
                          row.calendar.income,
                          row.calendar.expense,
                          row.calendar.net,
                          row.settlement.income,
                          row.settlement.expense,
                          row.settlement.net,
                        ].map((value, index) => (
                          <td key={index} data-numeric>
                            {money(value)}
                          </td>
                        ))}
                      </tr>
                    ))}
              </tbody>
            </DataTable>
          </div>
          {report === "status" && !status.data?.length && (
            <State>{t("bankEmpty")}</State>
          )}
        </>
      )}
    </section>
  );
}

import type { ReactNode } from "react";
import "./financial-table-footer.css";

/** Presentation only: callers retain ownership of filtered totals and currency formatting. */
export function FinancialTableFooter({
  columns,
  numericColumns,
  rows,
  label,
  note,
}: {
  columns: readonly { id: string; label?: string }[];
  numericColumns: readonly string[];
  rows: readonly { key: string; values: Readonly<Record<string, ReactNode>> }[];
  label: string;
  note?: ReactNode;
}) {
  const firstNumeric = columns.findIndex((column) =>
    numericColumns.includes(column.id),
  );
  const leadingCount = Math.max(1, firstNumeric);
  const summaries = rows.length
    ? rows
    : [{ key: "empty", values: {} as Record<string, ReactNode> }];
  return (
    <tfoot className="financial-table-footer" aria-label={label}>
      {summaries.map((row, index) => (
        <tr key={row.key}>
          <th
            scope="row"
            colSpan={leadingCount}
            className="financial-footer-label"
          >
            {index === 0 ? label : <span className="sr-only">{label}</span>}
            {index === 0 && note && (
              <small className="financial-footer-note">{note}</small>
            )}
          </th>
          {columns.slice(leadingCount).map((column) => {
            const numeric = numericColumns.includes(column.id);
            return (
              <td
                key={column.id}
                data-column={column.id}
                data-numeric={numeric || undefined}
                data-label={numeric ? column.label : undefined}
                data-footer-empty={!numeric || undefined}
              >
                {numeric ? (row.values[column.id] ?? "—") : null}
              </td>
            );
          })}
        </tr>
      ))}
    </tfoot>
  );
}

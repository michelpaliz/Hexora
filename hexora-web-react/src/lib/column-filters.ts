export type CellValue = string | number | null | undefined;
export type ColumnRule = {
  text?: string;
  values?: string[];
  min?: string;
  max?: string;
};
export type TableView = {
  filters: Record<string, ColumnRule>;
  sort?: { id: string; desc: boolean };
};
export type FilterColumn<T> = {
  id: string;
  label: string;
  value: (row: T) => CellValue;
  type?: "text" | "number" | "date";
  format?: (value: CellValue) => string;
};
export const emptyTableView: TableView = { filters: {} };
export const normalizeFilter = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim();
export const cellKey = (value: CellValue) =>
  value == null ? "" : String(value);
export function filterTable<T>(
  rows: readonly T[],
  columns: FilterColumn<T>[],
  view: TableView,
): T[] {
  const result = rows.filter((row) =>
    columns.every((column) => {
      const rule = view.filters[column.id];
      if (!rule) return true;
      const value = column.value(row),
        key = cellKey(value);
      if (rule.values && !rule.values.includes(key)) return false;
      if (
        rule.text &&
        !normalizeFilter(column.format?.(value) ?? key).includes(
          normalizeFilter(rule.text),
        )
      )
        return false;
      if (rule.min || rule.max) {
        if (value == null || key === "") return false;
        if (column.type === "number") {
          const n = Number(value);
          if (
            !Number.isFinite(n) ||
            (rule.min && n < Number(rule.min)) ||
            (rule.max && n > Number(rule.max))
          )
            return false;
        } else if ((rule.min && key < rule.min) || (rule.max && key > rule.max))
          return false;
      }
      return true;
    }),
  );
  const column = columns.find((c) => c.id === view.sort?.id);
  if (column && view.sort) {
    const direction = view.sort.desc ? -1 : 1;
    result.sort((a, b) => {
      const av = column.value(a),
        bv = column.value(b);
      if (av == null || av === "") return bv == null || bv === "" ? 0 : 1;
      if (bv == null || bv === "") return -1;
      return (
        direction *
        (column.type === "number"
          ? Number(av) - Number(bv)
          : String(av).localeCompare(String(bv), undefined, {
              numeric: true,
              sensitivity: "base",
            }))
      );
    });
  }
  return result;
}

import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { proposalVariables, type ProposalContent } from "./template-contracts";
export const seasonKeys = [
  "MESES_TEMPORADA_ALTA",
  "DIAS_TEMPORADA_ALTA",
  "MESES_TEMPORADA_BAJA",
  "FRECUENCIA_TEMPORADA_BAJA",
];
export const monthLabels = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];
const fullMonths = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
export function seasonMonths(value: unknown): number[] | null {
  if (value == null) return [6, 7, 8, 9];
  if (!String(value).trim()) return [];
  const parts = String(value)
    .toLowerCase()
    .split(/[,;]+/)
    .map((s) => s.trim());
  const months = parts.map(
    (part) =>
      fullMonths.findIndex(
        (full, i) => part === full || part === monthLabels[i].toLowerCase(),
      ) + 1,
  );
  return months.every((n) => n > 0)
    ? [...new Set(months)].sort((a, b) => a - b)
    : null;
}
export function withSeasonMonths(
  content: ProposalContent,
  months: number[],
): ProposalContent {
  const high = [...new Set(months)]
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12)
    .sort((a, b) => a - b);
  const low = Array.from({ length: 12 }, (_, i) => i + 1).filter(
    (n) => !high.includes(n),
  );
  return {
    ...content,
    variables: {
      ...content.variables,
      MESES_TEMPORADA_ALTA: high.map((n) => monthLabels[n - 1]).join(", "),
      MESES_TEMPORADA_BAJA: low.map((n) => monthLabels[n - 1]).join(", "),
    },
  };
}
export function withMaintenanceService(
  content: ProposalContent,
  value: string,
): ProposalContent {
  const defaults: Record<string, string> = {
    "La limpieza de la piscina se realizará tres días por semana en temporada alta: [DIAS_TEMPORADA_ALTA]":
      "Temporada alta ([MESES_TEMPORADA_ALTA]): [SERVICIO_MANTENIMIENTO], [DIAS_TEMPORADA_ALTA]",
    "En temporada baja la limpieza de la piscina se realizará [FRECUENCIA_TEMPORADA_BAJA]":
      "Temporada baja ([MESES_TEMPORADA_BAJA]): [SERVICIO_MANTENIMIENTO], [FRECUENCIA_TEMPORADA_BAJA]",
  };
  return {
    ...content,
    variables: { ...content.variables, SERVICIO_MANTENIMIENTO: value },
    sections: content.sections.map((section) => ({
      ...section,
      items: section.items.map((item) => {
        const period = item.endsWith(".") ? "." : "";
        const key = period ? item.slice(0, -1) : item;
        return defaults[key] ? defaults[key] + period : item;
      }),
    })),
  };
}
export function ProposalSeasons({
  content,
  onChange,
  disabled,
}: {
  content: ProposalContent;
  onChange: (c: ProposalContent) => void;
  disabled: boolean;
}) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const keys = proposalVariables(content);
  const has = seasonKeys.some((k) => keys.includes(k));
  const high = seasonMonths(content.variables.MESES_TEMPORADA_ALTA);
  const locked = (key: string) =>
    disabled ||
    !!content.computedVariables?.[key] ||
    content.variableFields?.some(
      (f) => f.key === key && (f.isAutomatic || f.calculation),
    );
  return (
    <section className="proposal-seasons">
      {keys.includes("SERVICIO_MANTENIMIENTO") && (
        <fieldset disabled={locked("SERVICIO_MANTENIMIENTO")}>
          <legend>{tr("Tipo de servicio", "Service type")}</legend>
          <div className="actions">
            {[
              [
                "Jardín y piscina",
                "Garden and pool",
                "mantenimiento del jardín y la piscina",
              ],
              ["Solo jardín", "Garden only", "mantenimiento del jardín"],
              ["Solo piscina", "Pool only", "limpieza de la piscina"],
            ].map(([es, en, value]) => (
              <Button
                type="button"
                variant="secondary"
                key={value}
                aria-pressed={
                  content.variables.SERVICIO_MANTENIMIENTO === value
                }
                onClick={() => onChange(withMaintenanceService(content, value))}
              >
                {tr(es, en)}
              </Button>
            ))}
          </div>
          {!!content.variables.SERVICIO_MANTENIMIENTO && (
            <p>{String(content.variables.SERVICIO_MANTENIMIENTO)}</p>
          )}
        </fieldset>
      )}
      {has && (
        <>
          <h3>{tr("Frecuencia de trabajos", "Work frequency")}</h3>
          <p>
            {tr(
              "Selecciona los meses de temporada alta. Los restantes se asignan a temporada baja.",
              "Select high-season months. The remaining months belong to the low season.",
            )}
          </p>
          {[true, false].map((isHigh) => (
            <fieldset className="proposal-season" key={String(isHigh)}>
              <legend>
                {isHigh
                  ? tr("Temporada alta", "High season")
                  : tr("Temporada baja · Automático", "Low season · Automatic")}
              </legend>
              {high === null && (
                <p>
                  {tr(
                    "Periodo personalizado conservado",
                    "Custom period preserved",
                  )}
                  :{" "}
                  {String(
                    content.variables[
                      isHigh ? "MESES_TEMPORADA_ALTA" : "MESES_TEMPORADA_BAJA"
                    ] || "",
                  )}
                </p>
              )}
              <div className="proposal-months">
                {monthLabels.map((label, i) =>
                  isHigh ? (
                    <Button
                      type="button"
                      key={label}
                      variant="secondary"
                      disabled={
                        locked("MESES_TEMPORADA_ALTA") ||
                        locked("MESES_TEMPORADA_BAJA")
                      }
                      aria-pressed={high?.includes(i + 1) || false}
                      onClick={() =>
                        onChange(
                          withSeasonMonths(
                            content,
                            high?.includes(i + 1)
                              ? high.filter((n) => n !== i + 1)
                              : [...(high || []), i + 1],
                          ),
                        )
                      }
                    >
                      {locale === "es"
                        ? label
                        : new Intl.DateTimeFormat("en", {
                            month: "short",
                          }).format(new Date(2026, i, 1))}
                    </Button>
                  ) : (
                    <span
                      key={label}
                      data-selected={
                        (high !== null && !high.includes(i + 1)) || undefined
                      }
                    >
                      {locale === "es"
                        ? label
                        : new Intl.DateTimeFormat("en", {
                            month: "short",
                          }).format(new Date(2026, i, 1))}
                    </span>
                  ),
                )}
              </div>
              <label>
                {isHigh
                  ? tr("Frecuencia de temporada alta", "High-season frequency")
                  : tr("Frecuencia de temporada baja", "Low-season frequency")}
                <input
                  disabled={locked(
                    isHigh
                      ? "DIAS_TEMPORADA_ALTA"
                      : "FRECUENCIA_TEMPORADA_BAJA",
                  )}
                  value={String(
                    content.variables[
                      isHigh
                        ? "DIAS_TEMPORADA_ALTA"
                        : "FRECUENCIA_TEMPORADA_BAJA"
                    ] || "",
                  )}
                  onChange={(e) =>
                    onChange({
                      ...content,
                      variables: {
                        ...content.variables,
                        [isHigh
                          ? "DIAS_TEMPORADA_ALTA"
                          : "FRECUENCIA_TEMPORADA_BAJA"]: e.target.value,
                      },
                    })
                  }
                />
              </label>
            </fieldset>
          ))}
        </>
      )}
    </section>
  );
}

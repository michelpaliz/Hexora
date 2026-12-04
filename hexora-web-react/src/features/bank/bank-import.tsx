import { confirmMessage } from "@/components/confirmation";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useLocale } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";
import { api, ApiError } from "@/services/api";
import { EditingSurface } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
export function BankImport({
  groupId,
  scope,
}: {
  groupId: string;
  scope: string;
}) {
  const { locale, t } = useLocale(),
    cache = useQueryClient(),
    tr = (es: string, en: string) => (locale === "es" ? es : en);
  const [file, setFile] = useState<File>(),
    [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null),
    flight = useRef(false);
  const draft = useWorkspace((s) => s.incomeDrafts.bankImport);
  const patch = (value: Record<string, unknown>) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft("bankImport", value);
  };
  async function upload() {
    if (!file || flight.current || draft?.uncertain) return;
    if (
      !(await confirmMessage(tr(
          "¿Importar este extracto al negocio seleccionado?",
          "Import this statement into the selected business?",
        ), "import"))
    )
      return;
    flight.current = true;
    patch({ busy: true });
    setError("");
    try {
      const body = new FormData();
      body.set("groupId", groupId);
      body.set("file", file);
      const result = z
        .object({
          batchId: z.string().min(1),
          groupId: z.string(),
          insertedCount: z.number().int().nonnegative().optional(),
          inserted: z.number().int().nonnegative().optional(),
        })
        .parse(
          await api.request(
            `/statements/import?${new URLSearchParams({ groupId })}`,
            { method: "POST", body },
          ),
        );
      if (result.groupId !== groupId) throw new Error("Scope mismatch");
      patch({
        busy: false,
        dirty: false,
        values: {
          result: tr(
            "Extracto importado. Consulta los movimientos o las analíticas.",
            "Statement imported. Open transactions or analytics.",
          ),
        },
      });
      setFile(undefined);
      if (input.current) input.current.value = "";
      void cache.invalidateQueries({ queryKey: ["business", scope] });
    } catch (e) {
      const uncertain =
        !(e instanceof ApiError) || e.status >= 500 || e.status === 408;
      patch({ busy: false, uncertain });
      setError(
        e instanceof ApiError && e.status === 409
          ? tr(
              "Este archivo ya está importado. No se ha reemplazado.",
              "This file has already been imported. It has not been replaced.",
            )
          : uncertain
            ? tr(
                "No se pudo confirmar la importación. Actualiza el historial antes de volver a intentarlo.",
                "Import could not be confirmed. Refresh import history before trying again.",
              )
            : t("error"),
      );
    } finally {
      flight.current = false;
    }
  }
  return (
    <EditingSurface className="bank-import-panel">
      <h2>{tr("Importar extracto bancario", "Import bank statement")}</h2>
      <p>
        {tr(
          "Selecciona el extracto Excel (.xls o .xlsx), máximo 5 MB. Se importará al negocio actual.",
          "Choose an Excel statement (.xls or .xlsx), up to 5 MB. It will be imported into the current business.",
        )}
      </p>
      <label>
        {tr("Archivo Excel", "Excel file")}
        <input
          ref={input}
          type="file"
          accept=".xls,.xlsx"
          disabled={!!draft?.busy || !!draft?.uncertain}
          onChange={(event) => {
            const next = event.target.files?.[0];
            if (
              next &&
              (!/\.xlsx?$/i.test(next.name) || next.size > 5 * 1024 * 1024)
            ) {
              setError(
                tr(
                  "Selecciona un Excel de hasta 5 MB.",
                  "Choose an Excel file up to 5 MB.",
                ),
              );
              event.target.value = "";
              setFile(undefined);
              patch({dirty:false,values:{}});
              return;
            }
            setFile(next);
            setError("");
            patch({ dirty: !!next, values: {} });
          }}
        />
      </label>
      <Button
        disabled={!file || !!draft?.busy || !!draft?.uncertain}
        onClick={() => void upload()}
      >
        {draft?.busy
          ? t("loading")
          : tr("Importar extracto", "Import statement")}
      </Button>
      {error && <p role="alert">{error}</p>}
      {draft?.uncertain && (
        <p role="status">
          {tr(
            "Importación sin confirmar: revisa el historial. No se repetirá automáticamente.",
            "Unconfirmed import: check history. It will not be retried automatically.",
          )}
        </p>
      )}
      {draft?.values.result && <p role="status">{draft.values.result}</p>}
    </EditingSurface>
  );
}

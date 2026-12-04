import { confirmMessage } from "@/components/confirmation";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/services/api";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { State, Toolbar } from "@/components/surfaces";
import { useProposal } from "./use-proposal";
import { parsePresupuestos } from "./contracts";
import {
  automaticVariable,
  parseVariables,
  variableChanges,
} from "./variable-contracts";
import "./proposals.css";

export default function ProposalVariables() {
  const w = useProposal("proposalVariables");
  const values = w.draft?.values || {};
  const id = values.id || "";
  const edits: Record<string, string> = values.edits
    ? JSON.parse(values.edits)
    : {};
  const list = useQuery({
    queryKey: ["business", w.scope, "proposal-variable-documents"],
    enabled: w.canRead,
    queryFn: async ({ signal }) =>
      parsePresupuestos(
        await api.request(
          `/presupuestos/group/${encodeURIComponent(w.groupId)}?presupuestoKind=document`,
          { signal },
        ),
        w.groupId,
      ).filter((r) => r.kind === "document"),
  });
  const selected = !list.isError && list.data?.find((r) => r.id === id);
  const variables = useQuery({
    queryKey: ["business", w.scope, "proposal-variables", id],
    enabled: w.canRead && !!selected,
    queryFn: async ({ signal }) =>
      parseVariables(
        await api.request(
          `/presupuestos/${encodeURIComponent(id)}/template-variables`,
          { signal },
        ),
        id,
      ),
  });
  const patch = (p: Record<string, string>, dirty = w.draft?.dirty || false) =>
    w.patch({ values: { ...values, ...p }, dirty });
  const change = (key: string, value: string) =>
    patch({ edits: JSON.stringify({ ...edits, [key]: value }) }, true);
  const status = variables.data?.status;
  const editable =
    !!selected &&
    !list.isError &&
    w.allowed &&
    !w.blocked &&
    variables.isSuccess &&
    !variables.isError &&
    status !== "void";
  let changes: Record<string, string | null> = {};
  let validationError = false;
  try {
    changes = variableChanges(variables.data?.variables || [], edits);
  } catch {
    validationError = true;
  }
  const rows = (variables.data?.variables || []).filter((v) => {
    const filter = values.filter || "pending";
    return (
      `${v.key} ${v.label} ${v.resolvedValue ?? ""}`
        .toLocaleLowerCase(w.locale)
        .includes((values.search || "").toLocaleLowerCase(w.locale)) &&
      (filter === "all" ||
        (filter === "pending" &&
          variables.data?.unresolvedKeys.includes(v.key)) ||
        (filter === "automatic" && automaticVariable(v)) ||
        (filter === "custom" && v.value != null && String(v.value) !== ""))
    );
  });
  async function save() {
    if (
      validationError ||
      !editable ||
      !Object.keys(changes).length ||
      (status === "issued" && !values.reason?.trim())
    )
      return;
    await w.mutate(
      async () => {
        // The variables endpoint does not return groupId; verify document ownership before writing.
        const current = z
          .object({
            groupId: z.string(),
            status: z.enum(["draft", "issued", "void"]),
          })
          .parse(await api.request(`/presupuestos/${encodeURIComponent(id)}`));
        if (
          current.groupId !== w.groupId ||
          current.status === "void" ||
          (current.status === "issued" && !values.reason?.trim())
        )
          throw new Error("Document changed; reload before saving");
        const result = z
          .object({ ok: z.literal(true), presupuestoId: z.string() })
          .parse(
            await api.request(
              `/presupuestos/${encodeURIComponent(id)}/template-variables`,
              {
                method: "PATCH",
                body: {
                  variables: changes,
                  ...(values.reason?.trim()
                    ? { reason: values.reason.trim() }
                    : {}),
                },
              },
            ),
          );
        if (result.presupuestoId !== id)
          throw new Error("Variable save identity mismatch");
        w.patch({ values: { ...values, edits: "{}", reason: "" } });
      },
      w.tr(
        "¿Guardar los cambios de variables de este presupuesto?",
        "Save variable changes for this quotation?",
      ),
    );
  }
  if (!w.canRead) return <State>{w.t("denied")}</State>;
  return (
    <section className="proposal-variable-workspace">
      <header className="page-heading">
        <h1>{w.tr("Variables de propuestas", "Proposal variables")}</h1>
      </header>
      <Toolbar>
        <label>
          {w.tr("Propuesta", "Proposal")}
          <select
            aria-label={w.tr("Propuesta", "Proposal")}
            value={id}
            disabled={w.blocked}
            onChange={async (e) => {
              const selectedId = e.target.value;
              if (w.draft?.dirty && !(await confirmMessage(w.t("docLeave"), "discard"))) return;
              w.patch({
                values: { id: selectedId },
                dirty: false,
                message: "",
              });
            }}
          >
            <option value="">
              {w.tr("Selecciona un presupuesto", "Select a quotation")}
            </option>
            {list.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.presupuestoNumber || w.t("draft")} · {r.clientName}
              </option>
            ))}
          </select>
        </label>
      </Toolbar>
      {list.isPending ? (
        <State>{w.t("loading")}</State>
      ) : list.isError ? (
        <State error>
          {w.t("error")}
          <Button onClick={() => void list.refetch()}>{w.t("retry")}</Button>
        </State>
      ) : !list.data?.length ? (
        <State>{w.t("presupuestoEmpty")}</State>
      ) : null}
      {id && variables.isFetching && <State>{w.t("loading")}</State>}
      {id && variables.isError && (
        <State error>
          {w.t("error")}
          <Button onClick={() => void variables.refetch()}>
            {w.t("retry")}
          </Button>
        </State>
      )}
      {selected && variables.data && !variables.isError && (
        <>
          <Toolbar>
            <label>
              {w.t("search")}
              <input
                value={values.search || ""}
                onChange={(e) => patch({ search: e.target.value })}
              />
            </label>
            <label>
              {w.tr("Mostrar variables", "Show variables")}
              <select
                aria-label={w.tr("Mostrar variables", "Show variables")}
                value={values.filter || "pending"}
                onChange={(e) => patch({ filter: e.target.value })}
              >
                {[
                  ["pending", w.tr("Pendientes", "Unresolved")],
                  ["all", w.tr("Todas", "All")],
                  ["custom", w.tr("Personalizadas", "Custom")],
                  ["automatic", w.tr("Automáticas", "Automatic")],
                ].map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </Toolbar>
          <p>
            {w.tr(
              "Los valores automáticos se calculan en el servidor. Deja una personalización vacía para restaurar el valor automático.",
              "Automatic values are calculated by the server. Clear a custom value to restore its automatic value.",
            )}
          </p>
          <div className="table-scroll">
            <DataTable className="proposal-variable-table">
              <thead>
                <tr>
                  {[
                    w.tr("Variable", "Variable"),
                    w.tr("Valor actual", "Current value"),
                    w.tr("Personalización", "Custom value"),
                    w.tr("Apariciones", "Occurrences"),
                  ].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.key}>
                    <td data-multiline>
                      <strong>{v.label}</strong>
                      <br />
                      {v.key}
                    </td>
                    <td data-multiline>{String(v.resolvedValue ?? "—")}</td>
                    <td>
                      <input
                        aria-label={`${w.tr("Personalización", "Custom value")}: ${v.key}`}
                        maxLength={2000}
                        disabled={!editable || automaticVariable(v)}
                        value={edits[v.key] ?? String(v.value ?? "")}
                        placeholder={String(v.automaticValue ?? "")}
                        onChange={(e) => change(v.key, e.target.value)}
                      />
                    </td>
                    <td data-multiline>{v.occurrences.join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>
          {!rows.length && (
            <State>
              {w.tr(
                "No hay variables con estos filtros.",
                "No variables match these filters.",
              )}
            </State>
          )}
          {w.allowed && status !== "void" && (
            <div className="proposal-variable-save">
              <label>
                {w.tr("Motivo del cambio", "Reason for change")}
                <textarea
                  disabled={w.blocked}
                  value={values.reason || ""}
                  required={status === "issued"}
                  onChange={(e) => patch({ reason: e.target.value }, true)}
                />
              </label>
              {status === "issued" && (
                <p>
                  {w.tr(
                    "El motivo es obligatorio para modificar un presupuesto emitido.",
                    "A reason is required to change an issued quotation.",
                  )}
                </p>
              )}
              <Button
                disabled={
                  !editable ||
                  !Object.keys(changes).length ||
                  (status === "issued" && !values.reason?.trim())
                }
                onClick={() => void save()}
              >
                {w.tr(
                  "Revisar y guardar variables",
                  "Review and save variables",
                )}
              </Button>
            </div>
          )}
        </>
      )}
      {validationError && (
        <State error>
          {w.tr(
            "Guarda como máximo 100 variables, de hasta 2000 caracteres cada una.",
            "Save at most 100 variables, with up to 2000 characters each.",
          )}
        </State>
      )}
      {w.draft?.message && (
        <State error={!!w.draft.uncertain}>{w.draft.message}</State>
      )}
    </section>
  );
}

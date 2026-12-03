import { confirmMessage } from "@/components/confirmation";
import "./proposals.css";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { useBusiness } from "@/app/business-context";
import { api } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { useProposal } from "./use-proposal";
import { ProposalAction } from "./proposal-action";
import {
  advancePayload,
  duplicateProposalPayload,
  parseCreatedProposal,
} from "./template-contracts";
import { parseVariables } from "./variable-contracts";
export function ProposalOperations({
  id,
  status,
  document = false,
  onDeleted,
}: {
  id: string;
  status: string;
  /** Template-based proposal (presupuestoKind "document"). */
  document?: boolean;
  onDeleted: () => void;
}) {
  const w = useProposal(`proposal:${id}`),
    { canWriteDocuments } = useBusiness(),
    navigate = useNavigate();
  const values = w.draft?.values || {};
  const change = (key: string, value: string) =>
    w.patch({ values: { ...values, [key]: value }, dirty: true });
  const variables = useQuery({
    queryKey: ["business", w.scope, "proposal-variables", id],
    enabled: w.canRead && document && status !== "void",
    queryFn: async ({ signal }) =>
      parseVariables(
        await api.request(
          `/presupuestos/${encodeURIComponent(id)}/template-variables`,
          { signal },
        ),
        id,
      ),
  });
  const unresolved = variables.data?.unresolvedKeys ?? [];
  async function duplicate() {
    if (!document || w.blocked) return;
    let body: ReturnType<typeof duplicateProposalPayload>;
    try {
      body = duplicateProposalPayload(
        await api.request(
          `/presupuestos/${encodeURIComponent(id)}/template-content`,
        ),
        w.groupId,
        id,
        w.tr("(copia)", "(copy)"),
      );
    } catch {
      w.patch({ message: w.t("error") });
      return;
    }
    await w.mutate(
      async () => {
        const duplicateId = parseCreatedProposal(
          await api.request("/presupuestos/documents", {
            method: "POST",
            body,
          }),
          w.groupId,
        );
        w.patch({ values: { ...values, duplicateId } });
      },
      w.tr(
        "¿Duplicar esta propuesta como un nuevo borrador?",
        "Duplicate this proposal as a new draft?",
      ),
    );
  }
  async function run() {
    const operation = values.operation || "convert-to-invoice";
    let body = {};
    try {
      if (operation === "create-advance-invoice")
        body = advancePayload(
          values.percent || "",
          values.base || "",
          values.tax || "",
        );
      else if (operation === "create-final-invoice" && values.advanceId?.trim())
        body = { advanceInvoiceId: values.advanceId.trim() };
    } catch {
      w.patch({
        message: w.tr(
          "Revisa el porcentaje y los importes.",
          "Check percentage and amounts.",
        ),
      });
      return;
    }
    if (!canWriteDocuments || status !== "issued" || values.resultId) return;
    await w.mutate(
      async () => {
        const fresh = z
          .object({ groupId: z.string(), status: z.literal("issued") })
          .parse(await api.request(`/presupuestos/${encodeURIComponent(id)}`));
        if (fresh.groupId !== w.groupId) throw new Error("Scope mismatch");
        const result = z
          .object({
            presupuestoId: z.string(),
            invoiceId: z.string().optional(),
            receiptId: z.string().optional(),
          })
          .parse(
            await api.request(
              `/presupuestos/${encodeURIComponent(id)}/${operation}`,
              { method: "POST", body },
            ),
          );
        const resultId =
          operation === "convert-to-receipt"
            ? result.receiptId
            : result.invoiceId;
        if (result.presupuestoId !== id || !resultId)
          throw new Error("Conversion identity mismatch");
        w.patch({
          values: {
            ...values,
            resultId,
            resultKind:
              operation === "convert-to-receipt" ? "receipt" : "invoice",
          },
        });
      },
      w.tr(
        "¿Crear este documento a partir del presupuesto?",
        "Create this document from the quotation?",
      ),
    );
  }
  if (!w.allowed) return null;
  return (
    <div className="proposal-operations">
      {unresolved.length > 0 && (
        <p className="proposal-warning" role="note">
          {w.tr(
            `Variables sin valor: ${unresolved.map((key) => `[${key}]`).join(", ")}. Aparecerán entre corchetes en el PDF.`,
            `Variables without a value: ${unresolved.map((key) => `[${key}]`).join(", ")}. They will appear in brackets in the PDF.`,
          )}
        </p>
      )}
      {document && status !== "void" && (
        <Button
          variant="ghost"
          disabled={w.blocked}
          onClick={() => void duplicate()}
        >
          {w.tr("Duplicar como borrador", "Duplicate as draft")}
        </Button>
      )}
      {values.duplicateId && (
        <ProposalAction id={values.duplicateId}>
          {w.tr("Abrir copia", "Open copy")}
        </ProposalAction>
      )}
      {status === "draft" && (
        <Button
          variant="ghost"
          disabled={w.blocked}
          onClick={() =>
            void w.mutate(
              async () => {
                const current = z
                  .object({ groupId: z.string(), status: z.literal("draft") })
                  .parse(
                    await api.request(
                      `/presupuestos/${encodeURIComponent(id)}`,
                    ),
                  );
                if (current.groupId !== w.groupId)
                  throw new Error("Scope mismatch");
                await api.request(`/presupuestos/${encodeURIComponent(id)}`, {
                  method: "DELETE",
                  responseType: "none",
                });
                onDeleted();
              },
              w.tr("¿Eliminar este borrador?", "Delete this draft?"),
            )
          }
        >
          {w.tr("Eliminar borrador", "Delete draft")}
        </Button>
      )}
      {status === "issued" && canWriteDocuments && (
        <details>
          <summary>
            {w.tr("Crear factura o recibo", "Create invoice or receipt")}
          </summary>
          <fieldset disabled={w.blocked || !!values.resultId}>
            <label>
              {w.tr("Tipo de documento", "Document type")}
              <select
                value={values.operation || "convert-to-invoice"}
                onChange={(e) => change("operation", e.target.value)}
              >
                {[
                  [
                    "convert-to-invoice",
                    w.tr("Factura completa", "Full invoice"),
                  ],
                  ["convert-to-receipt", w.tr("Recibo", "Receipt")],
                  [
                    "create-advance-invoice",
                    w.tr("Factura de anticipo", "Advance invoice"),
                  ],
                  [
                    "create-final-invoice",
                    w.tr("Factura final", "Final invoice"),
                  ],
                ].map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {values.operation === "create-advance-invoice" &&
              [
                [
                  "percent",
                  w.tr("Porcentaje de anticipo", "Advance percentage"),
                ],
                [
                  "base",
                  w.tr(
                    "Base del proyecto (opcional)",
                    "Project base (optional)",
                  ),
                ],
                ["tax", w.tr("IVA % (opcional)", "Tax % (optional)")],
              ].map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    inputMode="decimal"
                    value={values[key] || ""}
                    onChange={(e) => change(key, e.target.value)}
                  />
                </label>
              ))}
            {values.operation === "create-final-invoice" && (
              <label>
                {w.tr(
                  "ID del anticipo (opcional)",
                  "Advance invoice ID (optional)",
                )}
                <input
                  value={values.advanceId || ""}
                  onChange={(e) => change("advanceId", e.target.value)}
                />
              </label>
            )}
            <Button onClick={() => void run()}>
              {w.tr("Crear documento", "Create document")}
            </Button>
          </fieldset>
        </details>
      )}
      {values.resultId && (
        <Button
          onClick={async () => {
            const kind =
              values.resultKind === "receipt" ? "receipt" : "invoice";
            const store = useWorkspace.getState(),
              old = store.documentEditors[kind];
            if (old?.busy || old?.uncertain) return;
            if (old?.dirty && !(await confirmMessage(w.t("docLeave"), "discard"))) return;
            store.setDocumentEditor(kind, { id: values.resultId });
            void navigate(
              kind === "receipt" ? "/createReceipt" : "/createInvoice",
            );
          }}
        >
          {w.tr("Abrir documento creado", "Open created document")}
        </Button>
      )}
      {w.draft?.message && <p role="status">{w.draft.message}</p>}
    </div>
  );
}

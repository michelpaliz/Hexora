import { confirmMessage } from "@/components/confirmation";
import { ResponsiveStepper } from "@/components/mobile-navigation";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { UploadCloud, Save } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { flutterUrl, useSession } from "@/app/session";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/features/invoices/summary";
import {
  expenseAmount,
  expenseDataValid,
  expensePayload,
  validExpenseFile,
} from "./create-contracts";
import "./expense-editor.css";

export function ExpenseEditor() {
  const { business, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const draft = useWorkspace((s) => s.incomeDrafts.expenseCreate);
  const patch = useWorkspace((s) => s.setIncomeDraft);
  const cache = useQueryClient();
  const [url, setUrl] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const v = draft?.values || {};
  const step = Number(v.step || 0),
    file = draft?.file;
  const locked = !!(draft?.busy || draft?.uncertain || v.savedId);
  const valid = expenseDataValid(v);
  const current = () => useWorkspace.getState().scope === scope;
  const update = (values: Record<string, string>) =>
    patch("expenseCreate", {
      values: {
        ...useWorkspace.getState().incomeDrafts.expenseCreate?.values,
        ...values,
      },
    });
  useEffect(() => {
    setUrl("");
    if (!file) return;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  const choose = (next?: File) => {
    if (!next || locked) return;
    if (!validExpenseFile(next)) {
      patch("expenseCreate", {
        message: tr(
          "Elige un PDF, PNG, JPG o WebP de hasta 10 MB.",
          "Choose a PDF, PNG, JPG or WebP up to 10 MB.",
        ),
      });
      return;
    }
    patch("expenseCreate", { file: next, dirty: true, message: "" });
  };
  const close = async () => {
    if (draft?.busy) return;
    if (
      (draft?.dirty || draft?.uncertain) &&
      !(await confirmMessage(tr(
          "¿Descartar este borrador? Si el guardado es incierto, comprueba la lista antes de crear otro gasto.",
          "Discard this draft? If saving is uncertain, check the list before creating another expense.",
        ), "discard"))
    )
      return;
    patch("expenseCreate", {
      values: {},
      file: undefined,
      dirty: false,
      busy: false,
      uncertain: false,
      message: "",
    });
  };
  const save = async () => {
    const latest = useWorkspace.getState().incomeDrafts.expenseCreate;
    if (
      !current() ||
      !canWriteDocuments ||
      !file ||
      !valid ||
      step !== 2 ||
      latest?.busy ||
      latest?.uncertain ||
      latest?.values.savedId
    )
      return;
    patch("expenseCreate", { busy: true, message: "" });
    try {
      const result = z
        .object({ ok: z.literal(true), expenseId: z.string().min(1) })
        .parse(
          await api.request("/expenses", {
            method: "POST",
            body: expensePayload(v, file, groupId),
          }),
        );
      if (!current()) return;
      patch("expenseCreate", {
        busy: false,
        dirty: false,
        values: { ...v, step: "3", savedId: result.expenseId },
      });
      void cache.invalidateQueries({
        queryKey: ["business", scope, "expenses"],
      });
    } catch (error) {
      if (!current()) return;
      const uncertain =
        !(error instanceof ApiError) ||
        error.status >= 500 ||
        error.status === 408;
      patch("expenseCreate", {
        busy: false,
        uncertain,
        message: uncertain
          ? tr(
              "No se pudo confirmar el guardado. Comprueba Gastos antes de repetir para evitar duplicados.",
              "Saving could not be confirmed. Check Expenses before repeating to avoid duplicates.",
            )
          : error instanceof ApiError && error.status === 409
            ? tr(
                "Ya existe una factura de este proveedor con ese número. Revisa la lista.",
                "An invoice from this provider with that number already exists. Check the list.",
              )
            : tr(
                "No se pudo guardar el gasto. Revisa los datos y tus permisos.",
                "The expense could not be saved. Check the details and your permissions.",
              ),
      });
    }
  };
  if (!canWriteDocuments)
    return (
      <p>
        {tr(
          "No tienes permiso para crear gastos.",
          "You do not have permission to create expenses.",
        )}
      </p>
    );
  const steps = [
    tr("Documento", "Document"),
    tr("Datos", "Details"),
    tr("Revisión", "Review"),
    tr("Guardado", "Saved"),
  ];
  const fields: [string, string, string?][] = [
    ["vendorName", tr("Proveedor", "Supplier")],
    ["vendorTaxId", tr("NIF / CIF", "Tax ID")],
    ["invoiceNumber", tr("Número de factura", "Invoice number")],
    ["issueDate", tr("Fecha de factura", "Invoice date"), "date"],
    ["dueDate", tr("Vencimiento", "Due date"), "date"],
    ["currency", tr("Moneda", "Currency")],
    ["subtotal", tr("Base imponible", "Subtotal")],
    ["taxTotal", tr("IVA", "Tax")],
    ["total", "Total"],
  ];
  return (
    <section className="workspace-fill expense-wizard">
      <ResponsiveStepper current={step} total={steps.length} label={steps[step]}><nav aria-label={tr("Pasos del gasto", "Expense steps")}>
        <h1>{tr("Nuevo gasto", "New expense")}</h1>
        <p>
          {tr("Paso", "Step")} {step + 1} {tr("de", "of")} 4
        </p>
        {steps.map((label, index) => (
          <button
            key={label}
            aria-current={step === index ? "step" : undefined}
            disabled={
              locked ||
              (index > 0 && !file) ||
              (index > 1 && !valid) ||
              index === 3
            }
            onClick={() => update({ step: String(index) })}
          >
            <span>{index + 1}</span>
            {label}
          </button>
        ))}
      </nav></ResponsiveStepper>
      <div className="expense-wizard-main" data-motion-key={step}>
        {step === 0 && (
          <p className="expense-guidance">
            {tr(
              "Adjunta o sustituye el documento desde el panel derecho. La vista previa permanecerá visible mientras completas el gasto.",
              "Attach or replace the document in the preview panel. It remains visible while you complete the expense.",
            )}
          </p>
        )}
        {step === 1 && (
          <div className="expense-form-surface">
            <h2>{tr("Datos del gasto", "Expense details")}</h2>
            <p>
              {tr(
                "Introduce los totales del documento. Base + IVA debe coincidir con el total (tolerancia 0,05).",
                "Enter the document totals. Subtotal + tax must match the total (0.05 tolerance).",
              )}
            </p>
            <fieldset disabled={locked}>
              <div className="expense-fields">
                {fields.map(([key, label, type]) => (
                  <label key={key}>
                    {label}
                    <input
                      type={type || "text"}
                      inputMode={
                        ["subtotal", "taxTotal", "total"].includes(key)
                          ? "decimal"
                          : undefined
                      }
                      value={v[key] || ""}
                      required={[
                        "vendorName",
                        "issueDate",
                        "currency",
                        "subtotal",
                        "taxTotal",
                        "total",
                      ].includes(key)}
                      maxLength={key === "currency" ? 3 : undefined}
                      onChange={(e) => {
                        update({
                          [key]:
                            key === "currency"
                              ? e.target.value.toUpperCase()
                              : e.target.value,
                        });
                        patch("expenseCreate", { dirty: true });
                      }}
                    />
                  </label>
                ))}
              </div>
              <label>
                {tr("Notas", "Notes")}
                <textarea
                  value={v.notes || ""}
                  onChange={(e) => {
                    update({ notes: e.target.value });
                    patch("expenseCreate", { dirty: true });
                  }}
                />
              </label>
            </fieldset>
          </div>
        )}
        {step === 2 && (
          <div className="expense-form-surface">
            <h2>{tr("Revisar gasto", "Review expense")}</h2>
            <dl>
              {fields.map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{v[key] || "—"}</dd>
                </div>
              ))}
              <div><dt>{tr("Notas", "Notes")}</dt>
              <dd>{v.notes || "—"}</dd></div>
            </dl>
            <p>
              {tr(
                "Revisa el documento adjunto y los importes antes de guardar.",
                "Review the attachment and amounts before saving.",
              )}
            </p>
          </div>
        )}
        {step === 3 && (
          <div className="expense-form-surface" role="status">
            <h2>{tr("Gasto guardado", "Expense saved")}</h2>
            <p>
              {v.vendorName} · {v.invoiceNumber}
            </p>
            <Button onClick={close}>
              {tr("Volver a gastos", "Back to expenses")}
            </Button>
          </div>
        )}
        <p className="muted">
          {tr(
            "Formulario manual con totales del documento. OCR, líneas, retenciones, anticipos y liquidaciones:",
            "Manual document totals form. OCR, lines, withholding, advances and settlements:",
          )}{" "}
          <a href={`${flutterUrl}#/gastos`}>
            {tr("Abrir en Hexora Flutter", "Open in Hexora Flutter")}
          </a>
        </p>
      </div>
      <aside className="expense-preview-column">
        <section className="expense-form-surface">
          <h2>{tr("Documento", "Document")}</h2>
          {!locked && (
            <div
              className="expense-dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                choose(e.dataTransfer.files[0]);
              }}
            >
              <UploadCloud size={32} />
              <p>{tr("Arrastra el archivo aquí", "Drag the file here")}</p>
              <Button
                variant="secondary"
                onClick={() => input.current?.click()}
              >
                {file
                  ? tr("Sustituir archivo", "Replace file")
                  : tr("Elegir archivo", "Choose file")}
              </Button>
              <input
                ref={input}
                hidden
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                aria-label={tr("Documento del gasto", "Expense document")}
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          )}
          <p>{file?.name || tr("Selecciona un archivo", "Select a file")}</p>
          {url &&
            (file?.type === "application/pdf" ? (
              <HexoraPdfViewer url={url} filename={file.name} />
            ) : (
              <img
                src={url}
                alt={tr("Vista previa del documento", "Document preview")}
              />
            ))}
        </section>
        <section className="expense-form-surface expense-summary">
          <h2>{tr("Resumen financiero", "Financial summary")}</h2>
          <p className="muted">
            {tr("Importes introducidos", "Entered amounts")}
          </p>
          {[
            ["subtotal", tr("Base", "Subtotal")],
            ["taxTotal", tr("IVA", "Tax")],
            ["total", "Total"],
          ].map(([key, label]) => (
            <div key={key}>
              <span>{label}</span>
              <strong>
                {formatMoney(
                  expenseAmount(v[key]) ?? 0,
                  /^[A-Z]{3}$/.test(v.currency || "") ? v.currency : "EUR",
                  locale,
                )}
              </strong>
            </div>
          ))}
        </section>
      </aside>
      <footer className="expense-wizard-footer">
        <div>
          {draft?.message ? (
            <p role="alert">{draft.message}</p>
          ) : (
            tr(
              "Revisa los datos antes de guardar.",
              "Review the details before saving.",
            )
          )}
        </div>
        <div className="actions">
          <Button variant="secondary" disabled={draft?.busy} onClick={close}>
            {tr("Cancelar", "Cancel")}
          </Button>
          {step < 2 && (
            <Button
              disabled={locked || !file || (step === 1 && !valid)}
              onClick={() => update({ step: String(step + 1) })}
            >
              {tr("Continuar", "Continue")}
            </Button>
          )}
          <Button
            disabled={locked || !file || !valid || step !== 2}
            onClick={() => void save()}
          >
            <Save size={16} />
            {draft?.busy
              ? tr("Guardando…", "Saving…")
              : tr("Guardar gasto", "Save expense")}
          </Button>
        </div>
      </footer>
    </section>
  );
}

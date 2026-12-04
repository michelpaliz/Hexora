import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { useLocale } from "@/i18n";
import { entityId } from "@/services/contracts";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { confirmMessage } from "@/components/confirmation";
import { toast } from "@/components/toast/toast";
import { parseClient } from "./contracts";
import { clientEditValues, clientEditPayload } from "./edit-contracts";
import {
  billingFields,
  customerTypes,
  propertyTypes,
  relationships,
  documentMode,
  documentModeValues,
} from "./create-contracts";
import "@/components/catalog-editor.css";
import "./client-editor.css";

export const clientEditorKey = (id: string) => `clientEditor:${id}`;
export function ClientEditor({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const { business, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const key = clientEditorKey(id),
    path = `/clients/${encodeURIComponent(id)}`;
  const draft = useWorkspace((s) => s.incomeDrafts[key]);
  const v = draft?.values || {};
  const dialog = useRef<HTMLDialogElement>(null);
  const allowed = useRef(canWriteDocuments);
  allowed.current = canWriteDocuments;
  const cache = useQueryClient();
  const current = () => useWorkspace.getState().incomeDrafts[key];
  const sameScope = () => useWorkspace.getState().scope === scope;
  const patch = (p: Partial<NonNullable<typeof draft>>) => {
    if (sameScope()) useWorkspace.getState().setIncomeDraft(key, p);
  };
  const client = useQuery({
    queryKey: ["business", scope, "client-edit", id],
    queryFn: async ({ signal }) =>
      parseClient(await api.request(path, { signal }), groupId, id),
    enabled: canWriteDocuments,
    staleTime: 0,
  });
  function hydrate(data: NonNullable<typeof client.data>) {
    const values = clientEditValues(data);
    patch({
      values: {
        ...values,
        baseline: JSON.stringify(values),
        revision: data.updatedAt || "",
        open: "true",
      },
      dirty: false,
      busy: false,
      uncertain: false,
      message: "",
    });
  }
  useEffect(() => {
    if (client.data && !current()?.values.baseline && sameScope())
      hydrate(client.data);
  }, [client.data]);
  useEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    el?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el?.close();
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);
  const locked =
    !canWriteDocuments || !v.baseline || !!draft?.busy || !!draft?.uncertain;
  const baseline = () =>
    JSON.parse(current()?.values.baseline || "{}") as Record<string, string>;
  function change(values: Record<string, string>) {
    if (locked || current()?.busy || current()?.uncertain || !sameScope())
      return;
    const next = { ...current()?.values, ...values };
    const base = baseline();
    patch({
      values: next,
      dirty: Object.keys(base).some(
        (k) => (base[k] || "").trim() !== (next[k] || "").trim(),
      ),
      message: "",
    });
  }
  async function close() {
    if (current()?.busy) return;
    if (
      current()?.dirty &&
      !current()?.uncertain &&
      !(await confirmMessage(t("docLeave"), "discard"))
    )
      return;
    if (!sameScope() || current()?.busy) return;
    if (current()?.uncertain)
      patch({ values: { ...current()?.values, open: "false" } });
    else patch({ values: {}, dirty: false, message: "" });
    onClose();
  }
  async function reload() {
    if (current()?.busy || !sameScope()) return;
    if (
      !(await confirmMessage(
        tr(
          "¿Cargar la versión guardada? Los cambios locales se sustituirán por los datos del servidor.",
          "Load the saved version? Local changes will be replaced by the server's data.",
        ),
        "discard",
      ))
    )
      return;
    if (!sameScope() || current()?.busy) return;
    patch({ busy: true });
    try {
      hydrate(parseClient(await api.request(path), groupId, id));
    } catch {
      patch({ busy: false, message: t("error") });
    }
  }
  async function save() {
    const state = current();
    if (
      !sameScope() ||
      !allowed.current ||
      state?.busy ||
      state?.uncertain ||
      !state?.dirty ||
      !state.values.baseline
    )
      return;
    let body: Record<string, unknown>;
    try {
      body = clientEditPayload(state.values, baseline());
    } catch {
      patch({
        message: tr(
          "Revisa el nombre, los correos y los documentos permitidos.",
          "Check the name, email addresses and allowed document types.",
        ),
      });
      return;
    }
    if (!Object.keys(body).length) return;
    patch({ busy: true, message: "" });
    let sent = false;
    try {
      const fresh = parseClient(await api.request(path), groupId, id);
      if (!sameScope() || !allowed.current) {
        patch({ busy: false });
        return;
      }
      if (
        JSON.stringify(clientEditValues(fresh)) !== state.values.baseline ||
        (state.values.revision && fresh.updatedAt !== state.values.revision)
      ) {
        patch({
          busy: false,
          message: tr(
            "El cliente ha cambiado. Carga la versión guardada antes de guardar; tus cambios siguen aquí.",
            "The client has changed. Load the saved version before saving; your changes are still here.",
          ),
        });
        return;
      }
      sent = true;
      const saved = parseClient(
        await api.request(path, { method: "PATCH", body }),
        groupId,
        id,
      );
      if (!sameScope()) return;
      hydrate(saved);
      void cache.invalidateQueries({ queryKey: ["business", scope] });
      toast.success(tr("Cliente actualizado.", "Client updated."));
      patch({ values: {}, dirty: false });
      onClose();
    } catch (error) {
      const uncertain =
        sent &&
        !(
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500 &&
          error.status !== 408
        );
      patch({
        busy: false,
        uncertain,
        message: uncertain
          ? tr(
              "No se pudo confirmar el guardado. Conservamos tus cambios. Carga la versión guardada para comprobar el resultado antes de repetir.",
              "The save could not be confirmed. Your changes are retained. Load the saved version to check the result before trying again.",
            )
          : error instanceof ApiError && error.status === 403
            ? t("denied")
            : tr(
                "No se pudo guardar. Conservamos tus cambios; revisa los datos e inténtalo de nuevo.",
                "Could not save. Your changes are retained; check the details and try again.",
              ),
      });
    }
  }
  const field = (key: string, es: string, en: string, type = "text") => (
    <label key={key}>
      {tr(es, en)}
      <input
        type={type}
        required={key === "name"}
        value={v[key] || ""}
        onChange={(e) => change({ [key]: e.target.value })}
      />
    </label>
  );
  const names: Record<string, string> = {
    particular: tr("Particular", "Individual"),
    community: tr("Comunidad de propietarios", "Owners association"),
    company: tr("Empresa", "Company"),
    other: tr("Otro", "Other"),
    chalet: tr("Chalet", "Detached house"),
    apartment: tr("Apartamento", "Apartment"),
    building: tr("Edificio / Urbanización", "Building / Development"),
    hotel: "Hotel",
    commercial_premises: tr("Local comercial", "Commercial premises"),
    owner: tr("Propietario", "Owner"),
    administrator: tr("Administrador", "Administrator"),
    tenant: tr("Inquilino", "Tenant"),
  };
  const billingNames: Record<string, [string, string]> = {
    legalName: ["Nombre fiscal", "Legal name"],
    taxId: ["NIF / CIF", "Tax ID"],
    addressStreet: ["Dirección fiscal", "Billing street"],
    addressExtra: ["Dirección adicional", "Additional address"],
    addressCity: ["Ciudad", "City"],
    addressProvince: ["Provincia", "Province"],
    addressPostalCode: ["Código postal", "Postal code"],
    addressCountry: ["País", "Country"],
    email: ["Correo de facturación", "Billing email"],
    phone: ["Teléfono de facturación", "Billing phone"],
  };
  return (
    <dialog
      ref={dialog}
      className="record-editor client-edit-dialog"
      aria-labelledby="client-edit-title"
      onCancel={(e) => {
        e.preventDefault();
        void close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <header className="page-heading">
          <h2 id="client-edit-title">{tr("Editar cliente", "Edit client")}</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title={t("closeDetail")}
            aria-label={t("closeDetail")}
            disabled={!!draft?.busy}
            onClick={() => void close()}
          >
            <X size={18} />
          </Button>
        </header>
        <div className="client-edit-body">
          {!canWriteDocuments ? (
            <p role="alert">{t("denied")}</p>
          ) : !v.baseline ? (
            <p role="status">
              {client.isError ? t("error") : t("loading")}
              {client.isError && (
                <Button type="button" onClick={() => void client.refetch()}>
                  {t("retry")}
                </Button>
              )}
            </p>
          ) : (
            <fieldset disabled={locked}>
              <div className="record-editor-grid">
                {field("name", "Nombre del cliente", "Client name")}
                {field("email", "Correo electrónico", "Email", "email")}
                {field("phone", "Teléfono", "Phone", "tel")}
                <label>
                  {t("status")}
                  <select
                    value={v.isActive}
                    onChange={(e) => change({ isActive: e.target.value })}
                  >
                    <option value="true">{t("active")}</option>
                    <option value="false">{t("inactive")}</option>
                  </select>
                </label>
              </div>
              <fieldset>
                <legend>{tr("Documentos", "Documents")}</legend>
                <div className="record-editor-grid">
                  <label>
                    {tr("Documentos permitidos", "Allowed documents")}
                    <select
                      value={documentMode(v) || ""}
                      onChange={(e) =>
                        change(
                          documentModeValues(
                            e.target.value as "invoices" | "receipts" | "both",
                            v.billingDocumentType,
                          ),
                        )
                      }
                    >
                      <option value="invoices">
                        {tr("Facturas", "Invoices")}
                      </option>
                      <option value="receipts">
                        {tr("Recibos", "Receipts")}
                      </option>
                      <option value="both">{tr("Ambos", "Both")}</option>
                    </select>
                  </label>
                  <label>
                    {tr("Documento predeterminado", "Default document")}
                    <select
                      value={v.billingDocumentType}
                      onChange={(e) =>
                        change({ billingDocumentType: e.target.value })
                      }
                    >
                      {v.invoices === "true" && (
                        <option value="invoice">
                          {tr("Factura", "Invoice")}
                        </option>
                      )}
                      {v.receipts === "true" && (
                        <option value="receipt">
                          {tr("Recibo", "Receipt")}
                        </option>
                      )}
                    </select>
                  </label>
                </div>
              </fieldset>
              <details open>
                <summary>
                  {tr("Datos de facturación", "Billing details")}
                </summary>
                <div className="record-editor-grid">
                  {billingFields.map((k) =>
                    field(
                      `billing.${k}`,
                      ...billingNames[k],
                      k === "email" ? "email" : k === "phone" ? "tel" : "text",
                    ),
                  )}
                  {field("pdfPrefix", "Prefijo en PDF", "PDF prefix")}
                  {field("pdfAlias", "Alias en PDF", "PDF alias")}
                </div>
                <small>
                  {tr(
                    "Los datos fiscales se validan al emitir la factura.",
                    "Fiscal completeness is checked when issuing an invoice.",
                  )}
                </small>
              </details>
              <details>
                <summary>{tr("Clasificación", "Classification")}</summary>
                <div className="record-editor-grid">
                  {(
                    [
                      [
                        "customerType",
                        "Tipo de cliente",
                        "Customer type",
                        customerTypes,
                      ],
                      [
                        "propertyType",
                        "Tipo de propiedad",
                        "Property type",
                        propertyTypes,
                      ],
                      [
                        "propertyRelationship",
                        "Relación con la propiedad",
                        "Property relationship",
                        relationships,
                      ],
                    ] as const
                  ).map(([key, es, en, options]) => (
                    <label key={key}>
                      {tr(es, en)}
                      <select
                        value={v[key]}
                        onChange={(e) => change({ [key]: e.target.value })}
                      >
                        <option value="">
                          {tr("Sin clasificar", "Not classified")}
                        </option>
                        {options.map((option) => (
                          <option key={option} value={option}>
                            {names[option]}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </details>
            </fieldset>
          )}
          {draft?.message && <p role="alert">{draft.message}</p>}
          {(draft?.uncertain || draft?.message) && v.baseline && (
            <Button
              type="button"
              variant="secondary"
              disabled={!!draft?.busy}
              onClick={() => void reload()}
            >
              {tr("Cargar versión guardada", "Load saved version")}
            </Button>
          )}
        </div>
        <footer className="record-editor-footer" data-toast-avoid>
          <Button
            type="button"
            variant="ghost"
            disabled={!!draft?.busy}
            onClick={() => void close()}
          >
            {tr("Cancelar", "Cancel")}
          </Button>
          <Button
            type="submit"
            disabled={locked || !draft?.dirty}
            aria-busy={!!draft?.busy}
          >
            {draft?.busy
              ? tr("Guardando…", "Saving…")
              : tr("Guardar cambios", "Save changes")}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}

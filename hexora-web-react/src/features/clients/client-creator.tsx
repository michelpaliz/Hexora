import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  CheckCircle2,
  ClipboardList,
  MapPin,
  ReceiptText,
  UserRound,
} from "lucide-react";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { scopedRecord } from "@/features/income/workflow-contracts";
import type { W } from "@/features/income/income-workflows";
import {
  billingFields,
  clientCreatePayload,
  clientLocationPayload,
  customerTypes,
  propertyTypes,
  relationships,
} from "./create-contracts";
import "./client-creator.css";

export default function ClientCreator({
  w,
  picker,
}: {
  w: W;
  picker: ReactNode;
}) {
  const { tr, t, values: v } = w;
  const cache = useQueryClient();
  const tab = v.clientTab || "general";
  const busy = !!w.state?.busy,
    locked = busy || !!w.state?.uncertain || !w.canWrite;
  const saved = !!v.savedClientId;
  const lock = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState("");
  useEffect(() => {
    if (!w.state?.file) {
      setPhoto("");
      return;
    }
    const url = URL.createObjectURL(w.state.file);
    setPhoto(url);
    return () => URL.revokeObjectURL(url);
  }, [w.state?.file]);
  const current = () =>
    useWorkspace.getState().incomeDrafts.createClientService;
  const sameScope = () => useWorkspace.getState().scope === w.scope;
  const merge = (values: Record<string, string>, dirty = true) =>
    w.patch({ values: { ...current()?.values, ...values }, dirty });
  const tabs = [
    ["general", tr("General", "General"), UserRound],
    ["location", tr("Ubicación", "Location"), MapPin],
    ["classification", tr("Clasificación", "Classification"), ClipboardList],
    ["billing", tr("Facturación", "Billing"), ReceiptText],
  ] as const;
  const labels: Record<string, string> = {
    name: tr("Nombre", "Name"),
    email: tr("Correo electrónico", "Email"),
    phone: tr("Teléfono", "Phone"),
    legalName: tr("Nombre de facturación", "Billing name"),
    taxId: tr("NIF / CIF", "Tax ID"),
    addressStreet: tr("Dirección", "Street address"),
    addressExtra: tr("Dirección adicional", "Additional address"),
    addressCity: tr("Ciudad", "City"),
    addressProvince: tr("Provincia", "Province"),
    addressPostalCode: tr("Código postal", "Postal code"),
    addressCountry: tr("País", "Country"),
    customerType: tr("Tipo de cliente", "Customer type"),
    propertyType: tr("Tipo de propiedad", "Property type"),
    propertyRelationship: tr(
      "Relación con la propiedad",
      "Property relationship",
    ),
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
  const field = (
    key: string,
    label: string,
    type = "text",
    required = false,
  ) => (
    <label className={key === "name" ? "client-full" : ""}>
      {label}
      {required ? " *" : ""}
      <input
        aria-label={label}
        type={type}
        required={required}
        value={v[key] || ""}
        onChange={(e) =>
          ["latitude", "longitude", "radiusMeters", "locationLabel"].includes(
            key,
          )
            ? merge({ [key]: e.target.value, locationDirty: "true" })
            : w.field(key, e.target.value)
        }
      />
    </label>
  );
  const select = (key: string, options: readonly string[]) => (
    <label>
      {labels[key]}
      <select
        aria-label={labels[key]}
        value={v[key] || ""}
        onChange={(e) => w.field(key, e.target.value)}
      >
        <option value="">{t("select")}</option>
        {options.map((value) => (
          <option key={value} value={value}>
            {labels[value]}
          </option>
        ))}
      </select>
    </label>
  );
  const documents = [
    v.invoices !== "false" && "invoice",
    v.receipts !== "false" && "receipt",
  ].filter(Boolean) as string[];
  function toggleDocument(key: "invoices" | "receipts", checked: boolean) {
    const invoices = key === "invoices" ? checked : v.invoices !== "false";
    const receipts = key === "receipts" ? checked : v.receipts !== "false";
    const previous = v.billingDocumentType || "invoice";
    const documentType =
      (previous === "invoice" && invoices) ||
      (previous === "receipt" && receipts)
        ? previous
        : invoices
          ? "invoice"
          : receipts
            ? "receipt"
            : "";
    merge({ [key]: String(checked), billingDocumentType: documentType });
  }

  async function save(mode: "client" | "photo" | "location") {
    if (locked || lock.current || current()?.busy) return;
    let body: unknown;
    try {
      body =
        mode === "client"
          ? clientCreatePayload(w.groupId, v)
          : mode === "location"
            ? clientLocationPayload(v)
            : undefined;
    } catch {
      const next =
        mode === "location"
          ? "location"
          : !v.name?.trim() ||
              !documents.length ||
              (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))
            ? "general"
            : "billing";
      merge({ clientTab: next }, !!w.state?.dirty);
      w.patch({
        message:
          mode === "location"
            ? tr(
                "Indica coordenadas válidas y un radio entre 10 y 1.000 metros.",
                "Enter valid coordinates and a radius between 10 and 1,000 metres.",
              )
            : tr(
                "Revisa el nombre, los correos y el documento predeterminado. Selecciona Facturas, Recibos o ambos.",
                "Check the name, email addresses and default document. Select Invoices, Receipts or both.",
              ),
      });
      return;
    }
    if (
      !window.confirm(
        mode === "client"
          ? tr(
              `¿Crear «${v.name}» en este negocio?`,
              `Create “${v.name}” in this business?`,
            )
          : tr(
              "¿Guardar estos cambios del cliente?",
              "Save these client changes?",
            ),
      )
    )
      return;
    lock.current = true;
    w.patch({ busy: true, message: "" });
    let id = v.savedClientId;
    try {
      if (mode === "client") {
        if (id) return;
        const result = scopedRecord(
          await api.request("/clients", { method: "POST", body }),
          w.groupId,
        );
        if (!sameScope()) return;
        id = result.id;
        merge({ savedClientId: id, radiusMeters: "75" }, !!w.state?.file);
      }
      if (!id || !sameScope()) return;
      if (mode === "location") {
        await api.request(
          `/clients/${encodeURIComponent(id)}/service-location`,
          { method: "PATCH", body },
        );
        if (!sameScope()) return;
      }
      if ((mode === "client" || mode === "photo") && current()?.file) {
        const upload = new FormData();
        upload.append("file", current()!.file!);
        const result = scopedRecord(
          await api.request(`/clients/${encodeURIComponent(id)}/image`, {
            method: "POST",
            body: upload,
          }),
          w.groupId,
        );
        if (result.id !== id) throw new Error("Client mismatch");
        if (!sameScope()) return;
        merge({ photoSaved: "true" }, false);
        w.patch({ file: undefined });
      }
      if (mode === "location")
        merge({ locationDirty: "false" }, !!current()?.file);
      w.patch({
        dirty: !!current()?.file || current()?.values.locationDirty === "true",
        uncertain: false,
        message: tr("Cambios guardados.", "Changes saved."),
      });
    } catch (error) {
      if (!sameScope()) return;
      const uncertain =
        !id &&
        !(
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        );
      w.patch({
        uncertain,
        dirty: true,
        message: id
          ? tr(
              "El cliente ya está creado. No se pudo confirmar el cambio adicional; puedes reintentar guardarlo sin crear otro cliente.",
              "The client is already created. The additional change could not be confirmed; retry saving it without creating another client.",
            )
          : uncertain
            ? tr(
                "Resultado incierto. Comprueba los clientes antes de repetir la creación. El borrador se conserva.",
                "Uncertain result. Check clients before repeating creation. Your draft is retained.",
              )
            : tr(
                "No se pudo crear el cliente. Revisa los datos y permisos; el borrador se conserva.",
                "Could not create the client. Check the data and permissions; your draft is retained.",
              ),
      });
    } finally {
      lock.current = false;
      w.patch({ busy: false });
      if (sameScope())
        void cache.invalidateQueries({ queryKey: ["business", w.scope] });
    }
  }
  return (
    <section className="client-create-page">
      <header className="page-heading">
        <h1>
          {saved
            ? tr("Cliente creado", "Client created")
            : tr("Crear cliente", "Create client")}
        </h1>
        {picker}
      </header>
      {w.state?.message && (
        <p
          className="client-create-message"
          role={
            w.state.message === tr("Cambios guardados.", "Changes saved.")
              ? "status"
              : "alert"
          }
        >
          {w.state.message}
        </p>
      )}
      <div className="client-create-identity">
        <button
          type="button"
          className="client-photo"
          disabled={locked || saved}
          aria-label={tr("Añadir foto del cliente", "Add client photo")}
          title={tr("Añadir foto del cliente", "Add client photo")}
          onClick={() => fileInput.current?.click()}
        >
          {photo ? (
            <img src={photo} alt="" />
          ) : (
            <span>{Array.from(v.name || "?")[0]}</span>
          )}
          <Camera size={16} />
        </button>
        <input
          ref={fileInput}
          className="sr-only"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={tr("Foto del cliente", "Client photo")}
          disabled={locked || saved}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (
              !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
              !file.size ||
              file.size > 5 * 1024 * 1024
            ) {
              w.patch({
                message: tr(
                  "Elige una imagen JPG, PNG o WebP de hasta 5 MB.",
                  "Choose a JPG, PNG or WebP image up to 5 MB.",
                ),
              });
              return;
            }
            w.patch({ file, dirty: true, message: "" });
          }}
        />
        {w.state?.file && (
          <>
            <span>{w.state.file.name}</span>
            <Button
              variant="ghost"
              disabled={locked}
              onClick={() =>
                w.patch({
                  file: undefined,
                  dirty: !saved || v.locationDirty === "true",
                })
              }
            >
              {tr("Quitar foto", "Remove photo")}
            </Button>
          </>
        )}
        {v.photoSaved === "true" && (
          <span>{tr("Foto guardada", "Photo saved")}</span>
        )}
        {saved && (
          <Button
            variant="secondary"
            disabled={locked}
            onClick={() => {
              if (w.state?.dirty && !window.confirm(t("docLeave"))) return;
              w.patch({
                values: {},
                file: undefined,
                dirty: false,
                uncertain: false,
                message: "",
              });
            }}
          >
            {tr("Crear otro cliente", "Create another client")}
          </Button>
        )}
      </div>
      <div
        className="section-tabs client-create-tabs"
        role="tablist"
        aria-label={tr("Datos del cliente", "Client details")}
      >
        {tabs.map(([id, label, Icon], index) => (
          <button
            key={id}
            id={`client-tab-${id}`}
            role="tab"
            type="button"
            aria-selected={tab === id}
            aria-controls={`client-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => merge({ clientTab: id }, !!w.state?.dirty)}
            onKeyDown={(e) => {
              const next =
                e.key === "ArrowRight"
                  ? (index + 1) % 4
                  : e.key === "ArrowLeft"
                    ? (index + 3) % 4
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? 3
                        : -1;
              if (next < 0) return;
              e.preventDefault();
              merge({ clientTab: tabs[next][0] }, !!w.state?.dirty);
              document.getElementById(`client-tab-${tabs[next][0]}`)?.focus();
            }}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save(saved ? "location" : "client");
        }}
      >
        {tabs.map(([id]) => (
          <section
            key={id}
            id={`client-panel-${id}`}
            role="tabpanel"
            aria-labelledby={`client-tab-${id}`}
            hidden={tab !== id}
            className="client-create-panel"
          >
            <fieldset disabled={locked || (saved && id !== "location")}>
              {id === "general" && (
                <>
                  <div className="client-create-fields">
                    {field("name", labels.name, "text", true)}
                    {field("email", labels.email, "email")}
                    {field("phone", labels.phone, "tel")}
                  </div>
                  <h2>{tr("Documentos del cliente", "Client documents")}</h2>
                  <p className="muted">
                    {tr(
                      "Selecciona los documentos que puedes crear para este cliente.",
                      "Select the documents you can create for this client.",
                    )}
                  </p>
                  {(["invoices", "receipts"] as const).map((key) => (
                    <label className="client-document-option" key={key}>
                      <input
                        type="checkbox"
                        checked={v[key] !== "false"}
                        onChange={(e) => toggleDocument(key, e.target.checked)}
                      />
                      <span>
                        <strong>
                          {key === "invoices"
                            ? tr("Facturas", "Invoices")
                            : tr("Recibos", "Receipts")}
                        </strong>
                        <small>
                          {key === "invoices"
                            ? tr(
                                "Documentos fiscales y facturación.",
                                "Tax documents and invoicing.",
                              )
                            : tr(
                                "Cobros y recibos independientes.",
                                "Independent payments and receipts.",
                              )}
                        </small>
                      </span>
                    </label>
                  ))}
                  <label className="client-active-option">
                    <CheckCircle2 size={20} />
                    <span>
                      <strong>{tr("Activo", "Active")}</strong>
                      <small>
                        {v.isActive !== "false"
                          ? tr(
                              "El cliente estará activo.",
                              "The client will be active.",
                            )
                          : tr(
                              "El cliente estará inactivo.",
                              "The client will be inactive.",
                            )}
                      </small>
                    </span>
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={tr("Activo", "Active")}
                      checked={v.isActive !== "false"}
                      onChange={(e) =>
                        w.field("isActive", String(e.target.checked))
                      }
                    />
                  </label>
                </>
              )}
              {id === "classification" && (
                <div className="client-create-fields">
                  {select("customerType", customerTypes)}
                  {select("propertyType", propertyTypes)}
                  {select("propertyRelationship", relationships)}
                </div>
              )}
              {id === "billing" && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      merge({
                        "billing.legalName": v.name || "",
                        "billing.email": v.email || "",
                        "billing.phone": v.phone || "",
                      })
                    }
                  >
                    {tr("Copiar nombre y contacto", "Copy name and contact")}
                  </Button>
                  <div className="client-create-fields">
                    {billingFields.map((key) => (
                      <div key={key}>
                        {field(
                          `billing.${key}`,
                          key === "email"
                            ? tr("Correo de facturación", "Billing email")
                            : key === "phone"
                              ? tr("Teléfono de facturación", "Billing phone")
                              : labels[key],
                          key === "email" ? "email" : "text",
                        )}
                      </div>
                    ))}
                    {field("pdfPrefix", tr("Prefijo en PDF", "PDF prefix"))}
                    {field("pdfAlias", tr("Alias en PDF", "PDF alias"))}
                    <label>
                      {tr("Documento predeterminado", "Default document")}
                      <select
                        aria-label={tr(
                          "Documento predeterminado",
                          "Default document",
                        )}
                        value={v.billingDocumentType || documents[0] || ""}
                        onChange={(e) =>
                          w.field("billingDocumentType", e.target.value)
                        }
                      >
                        {documents.map((doc) => (
                          <option key={doc} value={doc}>
                            {doc === "invoice"
                              ? tr("Factura", "Invoice")
                              : tr("Recibo", "Receipt")}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="muted">
                    {tr(
                      "La información fiscal se valida al emitir una factura.",
                      "Fiscal completeness is checked when issuing an invoice.",
                    )}
                  </p>
                </>
              )}
              {id === "location" && (
                <>
                  <h2>{tr("Ubicación del servicio", "Service location")}</h2>
                  {!saved ? (
                    <p>
                      {tr(
                        "Guarda el cliente para configurar su ubicación y geocerca.",
                        "Save the client first to set up its location and geofence.",
                      )}
                    </p>
                  ) : (
                    <div className="client-create-fields">
                      {field(
                        "locationLabel",
                        tr("Dirección del servicio", "Service address"),
                      )}
                      {field("latitude", tr("Latitud", "Latitude"), "number")}
                      {field(
                        "longitude",
                        tr("Longitud", "Longitude"),
                        "number",
                      )}
                      {field(
                        "radiusMeters",
                        tr(
                          "Radio (10–1.000 metros)",
                          "Radius (10–1,000 metres)",
                        ),
                        "number",
                      )}
                      <label className="client-document-option">
                        <input
                          type="checkbox"
                          checked={v.locationEnabled === "true"}
                          onChange={(e) =>
                            merge({
                              locationEnabled: String(e.target.checked),
                              locationDirty: "true",
                            })
                          }
                        />
                        {tr("Activar geocerca", "Enable geofence")}
                      </label>
                    </div>
                  )}
                </>
              )}
            </fieldset>
          </section>
        ))}
        <div className="actions client-create-actions">
          {!saved && w.canWrite && (
            <Button type="submit" disabled={locked}>
              {busy ? t("loading") : tr("Revisar y crear", "Review and create")}
            </Button>
          )}
          {saved && tab === "location" && (
            <Button type="submit" disabled={locked}>
              {tr("Guardar ubicación", "Save location")}
            </Button>
          )}
          {saved && w.state?.file && (
            <Button
              type="button"
              disabled={locked}
              onClick={() => void save("photo")}
            >
              {tr("Reintentar foto", "Retry photo")}
            </Button>
          )}
          {!w.canWrite && <p>{t("denied")}</p>}
        </div>
      </form>
    </section>
  );
}

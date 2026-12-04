import { confirmMessage } from "@/components/confirmation";
import { AnimatedCollapse } from "@/components/motion/animated-collapse";
import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Copy,
  FileText,
  Files,
  MapPin,
  Pencil,
  ReceiptText,
  UserRound,
  X,
  type LucideProps,
} from "lucide-react";
import { api, ApiError } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import { toast } from "@/components/toast/toast";
import { scopedRecord } from "@/features/income/workflow-contracts";
import type { W } from "@/features/income/income-workflows";
import {
  advancedBillingFields,
  clientCreateErrors,
  clientCreatePayload,
  clientLocationPayload,
  copyContactToBilling,
  customerTypes,
  documentMode,
  documentModeValues,
  essentialBillingFields,
  propertyTypes,
  relationships,
  type ClientFieldError,
  type ClientSection,
  type DocumentMode,
} from "./create-contracts";
import "./client-creator.css";

type Panel = "billing" | "billingAdvanced" | "classification";
type FieldOptions = {
  type?: string;
  required?: boolean;
  span?: number;
  autoComplete?: string;
  inputMode?: "text" | "email" | "tel" | "numeric" | "decimal";
};
/** Proportional widths on a 12-column grid, by expected content length. */
const billingSpans: Record<string, number> = {
  legalName: 8,
  taxId: 4,
  addressStreet: 12,
  addressCity: 4,
  addressProvince: 3,
  addressPostalCode: 2,
  addressCountry: 3,
  addressExtra: 12,
  email: 7,
  phone: 5,
};
const fieldId = (key: string) => `client-field-${key.replace(".", "-")}`;
function initials(name = "") {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (
    words
      .slice(0, 2)
      .map((word) => Array.from(word)[0])
      .join("")
      .toLocaleUpperCase() || ""
  );
}

export default function ClientCreator({
  w,
  picker,
}: {
  w: W;
  picker: ReactNode;
}) {
  const { tr, t, values: v } = w;
  const cache = useQueryClient();
  const busy = !!w.state?.busy,
    locked = busy || !!w.state?.uncertain || !w.canWrite;
  const saved = !!v.savedClientId;
  const lock = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState("");
  const [errors, setErrors] = useState<ClientFieldError[]>([]);
  const [reviewing, setReviewing] = useState(false);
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
  /** Presentation-only state lives in the scoped draft without dirtying it. */
  const ui = (values: Record<string, string>) =>
    merge(values, !!current()?.dirty);
  const open = new Set((v.openSections || "").split(",").filter(Boolean));
  const setOpen = (panels: Panel[], value: boolean) => {
    const next = new Set(open);
    for (const panel of panels) value ? next.add(panel) : next.delete(panel);
    ui({ openSections: [...next].join(",") });
  };
  const mode = documentMode(v);
  const invoicesEnabled = mode === "invoices" || mode === "both";
  const errorFor = (key: string) => errors.find((e) => e.field === key);
  const errorText = (error: ClientFieldError) =>
    error.code === "required"
      ? tr("Indica el nombre del cliente.", "Enter the client name.")
      : error.code === "email"
        ? tr(
            "Introduce un correo válido, por ejemplo nombre@empresa.com.",
            "Enter a valid email, for example name@company.com.",
          )
        : error.code === "documents"
          ? tr(
              "Selecciona Facturas, Recibos o Ambos.",
              "Select Invoices, Receipts or Both.",
            )
          : error.code === "default"
            ? tr(
                "Elige un documento predeterminado disponible.",
                "Choose an available default document.",
              )
            : tr("Selecciona una opción de la lista.", "Select a listed option.");
  const change = (key: string, value: string) => {
    if (errorFor(key)) setErrors((all) => all.filter((e) => e.field !== key));
    if (
      ["latitude", "longitude", "radiusMeters", "locationLabel"].includes(key)
    )
      merge({ [key]: value, locationDirty: "true" });
    else merge({ [key]: value });
  };
  const labels: Record<string, string> = {
    name: tr("Nombre del cliente", "Client name"),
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
    "billing.email": tr("Correo de facturación", "Billing email"),
    "billing.phone": tr("Teléfono de facturación", "Billing phone"),
    pdfPrefix: tr("Prefijo en PDF", "PDF prefix"),
    pdfAlias: tr("Alias en PDF", "PDF alias"),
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
  const billingLabel = (key: string) =>
    labels[key === "email" || key === "phone" ? `billing.${key}` : key];
  const placeholders: Record<string, string> = {
    customerType: tr("Selecciona el tipo de cliente", "Select customer type"),
    propertyType: tr("Selecciona el tipo de propiedad", "Select property type"),
    propertyRelationship: tr("Selecciona la relación", "Select relationship"),
  };
  const field = (key: string, label: string, options: FieldOptions = {}) => {
    const error = errorFor(key);
    const id = fieldId(key);
    return (
      <label
        className="client-field"
        style={
          options.span
            ? ({ "--span": options.span } as CSSProperties)
            : undefined
        }
        key={key}
      >
        <span className="client-field-label">
          {label}
          {options.required && (
            <span className="client-required" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </span>
        <input
          id={id}
          aria-label={label}
          type={options.type || "text"}
          required={options.required}
          autoComplete={options.autoComplete}
          inputMode={options.inputMode}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          value={v[key] || ""}
          onChange={(e) => change(key, e.target.value)}
        />
        {error && (
          <small className="client-field-error" id={`${id}-error`}>
            {errorText(error)}
          </small>
        )}
      </label>
    );
  };
  const select = (key: string, options: readonly string[]) => {
    const error = errorFor(key);
    return (
      <label className="client-field" key={key}>
        <span className="client-field-label">{labels[key]}</span>
        <select
          id={fieldId(key)}
          aria-label={labels[key]}
          aria-invalid={error ? true : undefined}
          value={v[key] || ""}
          onChange={(e) => change(key, e.target.value)}
        >
          <option value="">{placeholders[key]}</option>
          {options.map((value) => (
            <option key={value} value={value}>
              {labels[value]}
            </option>
          ))}
        </select>
        {error && <small className="client-field-error">{errorText(error)}</small>}
      </label>
    );
  };
  const documentOptions: [DocumentMode, string, ComponentType<LucideProps>][] =
    [
      ["invoices", tr("Facturas", "Invoices"), FileText],
      ["receipts", tr("Recibos", "Receipts"), ReceiptText],
      ["both", tr("Ambos", "Both"), Files],
    ];
  const documentName = (doc: string) =>
    doc === "invoice" ? tr("Factura", "Invoice") : tr("Recibo", "Receipt");
  const defaultDocument =
    v.billingDocumentType || (mode === "receipts" ? "receipt" : "invoice");

  /** Expands the sections containing errors and focuses the first one. */
  function showErrors(found: ClientFieldError[]) {
    setErrors(found);
    if (!found.length) {
      w.patch({
        message: tr(
          "No se pudo validar el cliente. Revisa los datos.",
          "The client could not be validated. Check the details.",
        ),
      });
      return;
    }
    const panels = new Set<Panel>();
    for (const error of found) {
      if (error.section === "billing") panels.add("billing");
      if (error.advanced) panels.add("billingAdvanced");
      if (error.section === "classification") panels.add("classification");
    }
    if (panels.size) setOpen([...panels], true);
    w.patch({
      message: tr(
        "Revisa los campos marcados antes de crear el cliente.",
        "Check the highlighted fields before creating the client.",
      ),
    });
    requestAnimationFrame(() => {
      const first = found[0];
      const target =
        first.field === "documents"
          ? document.querySelector<HTMLInputElement>(
              ".client-doc-options input",
            )
          : document.getElementById(fieldId(first.field));
      target?.focus();
    });
  }
  function editSection(section: ClientSection) {
    setReviewing(false);
    if (section !== "general") setOpen([section], true);
    requestAnimationFrame(() =>
      document
        .getElementById(`client-section-${section}`)
        ?.querySelector<HTMLElement>("input:not(.sr-only), select")
        ?.focus(),
    );
  }
  function review() {
    if (locked || lock.current || current()?.busy) return;
    const found = clientCreateErrors(v);
    if (found.length) return showErrors(found);
    try {
      clientCreatePayload(w.groupId, v);
    } catch {
      return showErrors([
        { field: "name", section: "general", code: "required" },
      ]);
    }
    setErrors([]);
    w.patch({ message: "" });
    setReviewing(true);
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
      if (mode === "client") return showErrors(clientCreateErrors(v));
      w.patch({
        message: tr(
          "Indica coordenadas válidas y un radio entre 10 y 1.000 metros.",
          "Enter valid coordinates and a radius between 10 and 1,000 metres.",
        ),
      });
      return;
    }
    // Client creation is confirmed in the review dialog; other saves keep
    // their existing confirmation.
    if (
      mode !== "client" &&
      !(await confirmMessage(tr("¿Guardar estos cambios del cliente?", "Save these client changes?"), "save"))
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
        // Confirmed by the server; a later photo failure is reported separately.
        toast.success(
          tr("Cliente creado correctamente", "Client created successfully"),
          { key: "client-create", description: v.name?.trim() || undefined },
        );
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
        if (mode === "photo")
          toast.success(tr("Foto del cliente guardada", "Client photo saved"), {
            key: "client-photo",
          });
        w.patch({ file: undefined });
      }
      if (mode === "location")
        merge({ locationDirty: "false" }, !!current()?.file);
      if (mode === "location")
        toast.success(tr("Ubicación guardada", "Location saved"), {
          key: "client-location",
        });
      w.patch({
        dirty: !!current()?.file || current()?.values.locationDirty === "true",
        uncertain: false,
        // Outcomes are confirmed by toasts; the inline area is for problems.
        message: "",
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
      if (mode === "client") setReviewing(false);
      if (sameScope())
        void cache.invalidateQueries({ queryKey: ["business", w.scope] });
    }
  }

  const billingFilled = [
    ...essentialBillingFields,
    ...advancedBillingFields,
  ].filter((key) => v[`billing.${key}`]?.trim()).length;
  const advancedFilled =
    advancedBillingFields.filter((key) => v[`billing.${key}`]?.trim())
      .length +
    (v.pdfPrefix?.trim() ? 1 : 0) +
    (v.pdfAlias?.trim() ? 1 : 0);
  const classified = (
    ["customerType", "propertyType", "propertyRelationship"] as const
  )
    .map((key) => v[key] && labels[v[key]])
    .filter(Boolean) as string[];
  const copyable = Object.keys(copyContactToBilling(v)).length > 0;
  const locationStep = v.locationStep;

  return (
    <section className="client-create-page">
      <header className="page-heading client-create-heading">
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
          role="alert"
        >
          {w.state.message}
        </p>
      )}
      {saved && (
        <section
          className="client-created"
          aria-label={tr("Cliente creado", "Client created")}
        >
          <CheckCircle2 size={20} aria-hidden="true" />
          <p>
            {tr(
              `«${v.name}» se ha creado.`,
              `“${v.name}” has been created.`,
            )}{" "}
            {locationStep !== "open" &&
              locationStep !== "skipped" &&
              tr(
                "Ahora puedes configurar su ubicación de servicio y geocerca, o hacerlo más tarde.",
                "You can now set up its service location and geofence, or do it later.",
              )}
          </p>
          <div className="client-created-actions">
            {locationStep !== "open" && w.canWrite && (
              <Button
                type="button"
                disabled={locked}
                onClick={() => {
                  ui({ locationStep: "open" });
                  requestAnimationFrame(() =>
                    document.getElementById(fieldId("locationLabel"))?.focus(),
                  );
                }}
              >
                <MapPin size={17} aria-hidden="true" />
                {tr("Configurar ubicación", "Set up location")}
              </Button>
            )}
            {!locationStep && (
              <Button
                type="button"
                variant="ghost"
                disabled={locked}
                onClick={() => ui({ locationStep: "skipped" })}
              >
                {tr("Omitir por ahora", "Skip for now")}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={locked}
              onClick={async () => {
                if (w.state?.dirty && !(await confirmMessage(t("docLeave"), "discard"))) return;
                setErrors([]);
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
          </div>
        </section>
      )}
      <form
        noValidate
        className="client-create-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (saved) void save("location");
          else review();
        }}
      >
        <fieldset disabled={locked || saved} className="client-create-stack">
          <section
            id="client-section-general"
            className="client-card"
            aria-labelledby="client-general-title"
          >
            <header className="client-card-header">
              <h2 id="client-general-title">
                <UserRound size={18} aria-hidden="true" />
                {tr("Información general", "General information")}
              </h2>
              <label className="client-active-toggle">
                <span aria-hidden="true">
                  {v.isActive !== "false"
                    ? tr("Activo", "Active")
                    : tr("Inactivo", "Inactive")}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={tr("Activo", "Active")}
                  checked={v.isActive !== "false"}
                  onChange={(e) =>
                    merge({ isActive: String(e.target.checked) })
                  }
                />
              </label>
            </header>
            <div className="client-general">
              <div className="client-avatar">
                <span className="client-avatar-image" aria-hidden="true">
                  {photo ? (
                    <img src={photo} alt="" />
                  ) : initials(v.name) ? (
                    initials(v.name)
                  ) : (
                    <UserRound size={24} />
                  )}
                </span>
                <Help
                  label={
                    photo
                      ? tr("Cambiar foto", "Change photo")
                      : tr("Añadir foto del cliente", "Add client photo")
                  }
                >
                  <button
                    type="button"
                    className="client-avatar-upload"
                    aria-label={
                      photo
                        ? tr("Cambiar foto", "Change photo")
                        : tr("Añadir foto del cliente", "Add client photo")
                    }
                    onClick={() => fileInput.current?.click()}
                  >
                    <Camera size={14} aria-hidden="true" />
                  </button>
                </Help>
                {w.state?.file && !saved && (
                  <Help label={tr("Quitar foto", "Remove photo")}>
                    <button
                      type="button"
                      className="client-avatar-remove"
                      aria-label={tr("Quitar foto", "Remove photo")}
                      onClick={() =>
                        w.patch({ file: undefined, dirty: true })
                      }
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </Help>
                )}
                <input
                  ref={fileInput}
                  className="sr-only"
                  type="file"
                  tabIndex={-1}
                  accept="image/jpeg,image/png,image/webp"
                  aria-label={tr("Foto del cliente", "Client photo")}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (
                      !["image/jpeg", "image/png", "image/webp"].includes(
                        file.type,
                      ) ||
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
              </div>
              <div className="client-grid">
                {field("name", labels.name, {
                  required: true,
                  span: 12,
                  autoComplete: "off",
                })}
                {field("email", labels.email, {
                  type: "email",
                  span: 7,
                  autoComplete: "off",
                  inputMode: "email",
                })}
                {field("phone", labels.phone, {
                  type: "tel",
                  span: 5,
                  autoComplete: "off",
                  inputMode: "tel",
                })}
              </div>
            </div>
            {v.photoSaved === "true" && (
              <p className="client-hint">{tr("Foto guardada", "Photo saved")}</p>
            )}
            <fieldset
              className="client-documents"
              aria-describedby={
                errorFor("documents") ? "client-documents-error" : undefined
              }
            >
              <legend>{tr("Documentos del cliente", "Client documents")}</legend>
              <div className="client-doc-options">
                {documentOptions.map(([value, label, Icon]) => (
                  <label key={value} className="client-doc-option">
                    <input
                      className="sr-only"
                      type="radio"
                      name="client-document-mode"
                      value={value}
                      checked={mode === value}
                      onChange={() => {
                        setErrors((all) =>
                          all.filter(
                            (e) =>
                              e.field !== "documents" &&
                              e.field !== "billingDocumentType",
                          ),
                        );
                        merge(documentModeValues(value, v.billingDocumentType));
                      }}
                    />
                    <Icon size={18} aria-hidden="true" />
                    <span>{label}</span>
                    <CheckCircle2
                      className="client-doc-check"
                      size={16}
                      aria-hidden="true"
                    />
                  </label>
                ))}
                {mode === "both" && (
                  <label className="client-default-doc">
                    <span>{tr("Predeterminado", "Default")}</span>
                    <select
                      id={fieldId("billingDocumentType")}
                      aria-label={tr(
                        "Documento predeterminado",
                        "Default document",
                      )}
                      value={defaultDocument}
                      onChange={(e) =>
                        change("billingDocumentType", e.target.value)
                      }
                    >
                      <option value="invoice">{documentName("invoice")}</option>
                      <option value="receipt">{documentName("receipt")}</option>
                    </select>
                  </label>
                )}
              </div>
              {errorFor("documents") ? (
                <small
                  className="client-field-error"
                  id="client-documents-error"
                >
                  {errorText(errorFor("documents")!)}
                </small>
              ) : (
                mode !== "both" &&
                mode && (
                  <small className="client-hint">
                    {tr(
                      `Se usará ${mode === "invoices" ? "la factura" : "el recibo"} como documento predeterminado.`,
                      `${mode === "invoices" ? "Invoices" : "Receipts"} will be the default document.`,
                    )}
                  </small>
                )
              )}
            </fieldset>
          </section>

          <Disclosure
            id="billing"
            icon={ReceiptText}
            title={
              mode === "receipts"
                ? tr("Datos para recibos", "Receipt details")
                : tr("Datos de facturación", "Billing details")
            }
            badge={tr("Opcional", "Optional")}
            summary={
              billingFilled
                ? tr(
                    `${billingFilled} ${billingFilled === 1 ? "dato" : "datos"}`,
                    `${billingFilled} ${billingFilled === 1 ? "field" : "fields"}`,
                  )
                : undefined
            }
            invalid={errors.some((e) => e.section === "billing")}
            open={open.has("billing")}
            onToggle={(value) => setOpen(["billing"], value)}
          >
            <div className="client-copy">
              <Button
                type="button"
                variant="ghost"
                disabled={!copyable}
                aria-describedby="client-copy-help"
                onClick={() => merge(copyContactToBilling(v))}
              >
                <Copy size={15} aria-hidden="true" />
                {tr("Usar datos generales", "Use general details")}
              </Button>
              <small id="client-copy-help" className="client-hint">
                {tr(
                  "Copia nombre, correo y teléfono solo en los campos de facturación vacíos. Puedes mantener datos fiscales distintos.",
                  "Copies name, email and phone only into empty billing fields. You can keep different fiscal details.",
                )}
              </small>
            </div>
            <div className="client-grid">
              {essentialBillingFields.map((key) =>
                field(`billing.${key}`, billingLabel(key), {
                  span: billingSpans[key],
                  autoComplete: "off",
                }),
              )}
            </div>
            <Disclosure
              id="billingAdvanced"
              nested
              title={tr("Más opciones", "More options")}
              summary={
                advancedFilled
                  ? tr(
                      `${advancedFilled} ${advancedFilled === 1 ? "dato" : "datos"}`,
                      `${advancedFilled} ${advancedFilled === 1 ? "field" : "fields"}`,
                    )
                  : undefined
              }
              invalid={errors.some((e) => e.advanced)}
              open={open.has("billingAdvanced")}
              onToggle={(value) => setOpen(["billingAdvanced"], value)}
            >
              <div className="client-grid">
                {advancedBillingFields.map((key) =>
                  field(`billing.${key}`, billingLabel(key), {
                    span: billingSpans[key],
                    type:
                      key === "email" ? "email" : key === "phone" ? "tel" : "text",
                    autoComplete: "off",
                  }),
                )}
                {field("pdfPrefix", labels.pdfPrefix, { span: 4 })}
                {field("pdfAlias", labels.pdfAlias, { span: 8 })}
              </div>
            </Disclosure>
            <p className="client-hint">
              {invoicesEnabled
                ? tr(
                    "Ningún dato fiscal es obligatorio ahora: la información fiscal se valida al emitir una factura.",
                    "No fiscal field is required now: fiscal completeness is checked when issuing an invoice.",
                  )
                : tr(
                    "Estos datos aparecen en los recibos del cliente. Si no los indicas, se usan el nombre y el contacto generales.",
                    "These details appear on the client's receipts. If left empty, the general name and contact are used.",
                  )}
            </p>
          </Disclosure>

          <Disclosure
            id="classification"
            icon={ClipboardList}
            title={tr("Clasificación", "Classification")}
            badge={tr("Opcional", "Optional")}
            summary={classified.length ? classified.join(" · ") : undefined}
            invalid={errors.some((e) => e.section === "classification")}
            open={open.has("classification")}
            onToggle={(value) => setOpen(["classification"], value)}
          >
            <div className="client-grid client-grid-thirds">
              {select("customerType", customerTypes)}
              {select("propertyType", propertyTypes)}
              {select("propertyRelationship", relationships)}
            </div>
          </Disclosure>

          {!saved && (
            <p className="client-location-note">
              <MapPin size={16} aria-hidden="true" />
              {tr(
                "La ubicación del servicio y la geocerca se configuran después de crear el cliente.",
                "The service location and geofence are set up after creating the client.",
              )}
            </p>
          )}
        </fieldset>

        {saved && locationStep === "open" && (
          <fieldset disabled={locked} className="client-card client-location">
            <header className="client-card-header">
              <h2>
                <MapPin size={18} aria-hidden="true" />
                {tr("Ubicación del servicio", "Service location")}
              </h2>
            </header>
            <div className="client-grid">
              {field(
                "locationLabel",
                tr("Dirección del servicio", "Service address"),
                { span: 12 },
              )}
              {field("latitude", tr("Latitud", "Latitude"), {
                type: "number",
                span: 4,
                inputMode: "decimal",
              })}
              {field("longitude", tr("Longitud", "Longitude"), {
                type: "number",
                span: 4,
                inputMode: "decimal",
              })}
              {field(
                "radiusMeters",
                tr("Radio (10–1.000 metros)", "Radius (10–1,000 metres)"),
                { type: "number", span: 4, inputMode: "numeric" },
              )}
            </div>
            <label className="client-inline-check">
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
          </fieldset>
        )}

        <div className="client-create-actions" data-toast-avoid>
          {!w.canWrite && <p>{t("denied")}</p>}
          {saved && w.state?.file && (
            <Button
              type="button"
              variant="ghost"
              disabled={locked}
              onClick={() =>
                w.patch({
                  file: undefined,
                  dirty: v.locationDirty === "true",
                })
              }
            >
              {tr("Quitar foto", "Remove photo")}
            </Button>
          )}
          {saved && w.state?.file && (
            <Button
              type="button"
              variant="secondary"
              disabled={locked}
              onClick={() => void save("photo")}
            >
              {tr("Reintentar foto", "Retry photo")}
            </Button>
          )}
          {saved && locationStep === "open" && (
            <>
              <Button
                type="button"
                variant="ghost"
                disabled={locked}
                onClick={() => ui({ locationStep: "skipped" })}
              >
                {tr("Omitir", "Skip")}
              </Button>
              <Button type="submit" disabled={locked}>
                {tr("Guardar ubicación", "Save location")}
              </Button>
            </>
          )}
          {!saved && w.canWrite && (
            <Button type="submit" disabled={locked}>
              {busy ? t("loading") : tr("Revisar y crear", "Review and create")}
            </Button>
          )}
        </div>
      </form>
      {reviewing && !saved && (
        <ReviewDialog
          tr={tr}
          busy={busy}
          locked={locked}
          onClose={() => !busy && setReviewing(false)}
          onEdit={editSection}
          onConfirm={() => void save("client")}
          groups={[
            {
              section: "general",
              title: tr("Información general", "General information"),
              rows: [
                [labels.name, v.name?.trim()],
                [labels.email, v.email?.trim()],
                [labels.phone, v.phone?.trim()],
                [
                  tr("Estado", "Status"),
                  v.isActive !== "false"
                    ? tr("Activo", "Active")
                    : tr("Inactivo", "Inactive"),
                ],
                [
                  tr("Documentos", "Documents"),
                  `${documentOptions.find(([m]) => m === mode)?.[1] ?? ""}${
                    mode === "both"
                      ? ` · ${tr("predeterminado", "default")}: ${documentName(defaultDocument).toLocaleLowerCase()}`
                      : ""
                  }`,
                ],
                [tr("Foto", "Photo"), w.state?.file?.name],
              ],
            },
            {
              section: "billing",
              title:
                mode === "receipts"
                  ? tr("Datos para recibos", "Receipt details")
                  : tr("Datos de facturación", "Billing details"),
              empty: tr("Sin datos de facturación", "No billing details"),
              rows: [
                ...[...essentialBillingFields, ...advancedBillingFields].map(
                  (key) =>
                    [billingLabel(key), v[`billing.${key}`]?.trim()] as const,
                ),
                [labels.pdfPrefix, v.pdfPrefix?.trim()],
                [labels.pdfAlias, v.pdfAlias?.trim()],
              ],
            },
            {
              section: "classification",
              title: tr("Clasificación", "Classification"),
              empty: tr("Sin clasificar", "Not classified"),
              rows: (
                ["customerType", "propertyType", "propertyRelationship"] as const
              ).map((key) => [labels[key], v[key] && labels[v[key]]] as const),
            },
          ]}
        />
      )}
    </section>
  );
}

function Disclosure({
  id,
  title,
  icon: Icon,
  badge,
  summary,
  invalid,
  nested,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  icon?: ComponentType<LucideProps>;
  badge?: string;
  summary?: string;
  invalid?: boolean;
  nested?: boolean;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  const Heading = nested ? "h3" : "h2";
  return (
    <section
      id={`client-section-${id}`}
      className={nested ? "client-disclosure-nested" : "client-card"}
      data-open={open || undefined}
      data-invalid={invalid || undefined}
    >
      <Heading className="client-disclosure-heading">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`client-panel-${id}`}
          onClick={() => onToggle(!open)}
        >
          {Icon && <Icon size={18} aria-hidden="true" />}
          <span className="client-disclosure-title">{title}</span>
          {badge && <span className="client-optional">{badge}</span>}
          {summary && !open && (
            <span className="client-disclosure-summary">{summary}</span>
          )}
          <ChevronDown
            className="client-disclosure-chevron"
            size={16}
            aria-hidden="true"
          />
        </button>
      </Heading>
      {/* Retain fields and their local state while the shared grid closes. */}
      <AnimatedCollapse open={open} keepMounted><div
        id={`client-panel-${id}`}
        className="client-disclosure-panel"
      >
        {children}
      </div></AnimatedCollapse>
    </section>
  );
}

type ReviewGroup = {
  section: ClientSection;
  title: string;
  empty?: string;
  rows: readonly (readonly [string, string | undefined | false | ""])[];
};
function ReviewDialog({
  tr,
  groups,
  busy,
  locked,
  onClose,
  onEdit,
  onConfirm,
}: {
  tr: (es: string, en: string) => string;
  groups: ReviewGroup[];
  busy: boolean;
  locked: boolean;
  onClose: () => void;
  onEdit: (section: ClientSection) => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="client-review-dialog"
      aria-labelledby="client-review-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2 id="client-review-title">
          {tr("Revisar y crear cliente", "Review and create client")}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={tr("Cerrar", "Close")}
          title={tr("Cerrar", "Close")}
          disabled={busy}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </Button>
      </header>
      <div className="client-review-body">
        {groups.map((group) => {
          const rows = group.rows.filter(([, value]) => value);
          return (
            <section key={group.section}>
              <header>
                <h3>{group.title}</h3>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onEdit(group.section)}
                  aria-label={`${tr("Editar", "Edit")}: ${group.title}`}
                >
                  <Pencil size={14} aria-hidden="true" />
                  {tr("Editar", "Edit")}
                </Button>
              </header>
              {rows.length ? (
                <dl>
                  {rows.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="client-hint">{group.empty}</p>
              )}
            </section>
          );
        })}
      </div>
      <footer>
        <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
          {tr("Volver", "Back")}
        </Button>
        <Button
          type="button"
          disabled={locked}
          onClick={onConfirm}
          aria-busy={busy || undefined}
        >
          {busy
            ? tr("Creando…", "Creating…")
            : tr("Crear cliente", "Create client")}
        </Button>
      </footer>
    </dialog>,
    document.body,
  );
}

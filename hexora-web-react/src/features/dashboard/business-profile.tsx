import { useEffect, useRef, useState } from "react";
import {
  Building2,
  Camera,
  CheckCircle2,
  FileImage,
  Pencil,
  TriangleAlert,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { IdentityAvatar } from "@/components/identity-avatar";
import { EditingSurface, State } from "@/components/surfaces";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { api } from "@/services/api";
import { businessSetup } from "./business-profile-contracts";
import { useBusinessProfile } from "./use-business-profile";
import "./business-profile.css";

type Model = ReturnType<typeof useBusinessProfile>;
export default function BusinessProfile() {
  const m = useBusinessProfile();
  const { business, billing, tr, t, state, values: v } = m;
  const p = billing.data;
  const setup = businessSetup(business, p);
  const busy = !!state?.busy,
    locked = busy || !!state?.uncertain;
  const [allIssues, setAllIssues] = useState(false);
  const photo = useRef<HTMLInputElement>(null),
    logo = useRef<HTMLInputElement>(null);
  const issues: Record<string, string> = {
    fiscal: tr(
      "Fiscal details are missing for invoicing.",
      "Faltan los datos fiscales para facturar.",
    ),
    legalName: tr("The legal name is missing.", "Falta la razón social."),
    taxId: tr("The tax ID is missing.", "Falta el NIF/CIF."),
    address: tr(
      "The fiscal address is incomplete.",
      "Falta completar la dirección fiscal.",
    ),
    review: tr(
      "Review the billing details.",
      "Revisa los datos de facturación.",
    ),
    logo: tr("Add an invoice logo.", "Añade el logotipo de facturación."),
    website: tr("Add the business website.", "Añade la web del negocio."),
    photo: tr("Add a profile image.", "Añade una imagen de perfil."),
    description: tr("Add a description.", "Añade una descripción."),
  };
  const pending = [...setup.critical, ...setup.optional];
  const missing = t("dashboardMissing");
  const fields = [
    ...(p?.legalName?.trim().toLowerCase() !==
    business.name.trim().toLowerCase()
      ? [[t("dashboardLegal"), p?.legalName]]
      : []),
    [t("taxId"), p?.taxId],
    [
      t("dashboardAddress"),
      [
        p?.addressStreet,
        p?.addressExtra,
        p?.addressPostalCode,
        p?.addressCity,
        p?.addressProvince,
        p?.addressCountry,
      ]
        .filter(Boolean)
        .join(", "),
    ],
    [t("dashboardWebsite"), p?.website],
    [t("email"), p?.email],
  ];
  const uploadInput = (isLogo: boolean) => (
    <input
      ref={isLogo ? logo : photo}
      type="file"
      hidden
      accept={
        isLogo ? "image/png,image/jpeg" : "image/png,image/jpeg,image/webp"
      }
      aria-label={
        isLogo
          ? tr("Upload invoice logo", "Subir logo de facturación")
          : tr("Upload business image", "Subir imagen del negocio")
      }
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void m.upload(file, isLogo);
      }}
    />
  );
  return (
    <EditingSurface id="home-business" className="business-profile-card">
      <div className="business-profile-photo">
        <IdentityAvatar
          name={business.name}
          photoUrl={business.photoUrl}
          fit="cover"
          fallback={<Building2 size={64} />}
        />
        {m.canEdit && (
          <button
            className="business-photo-control"
            disabled={locked}
            onClick={() => photo.current?.click()}
            aria-label={tr(
              "Change business image",
              "Cambiar imagen del negocio",
            )}
            title={tr("Change business image", "Cambiar imagen del negocio")}
          >
            <Camera size={19} />
            <span>{tr("Change image", "Cambiar imagen")}</span>
          </button>
        )}
        {uploadInput(false)}
      </div>
      <div className="business-profile-info">
        <h2>{business.name}</h2>
        {business.description && (
          <p className="business-description">{business.description}</p>
        )}
        {v.mode === "quick" ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void m.save();
            }}
          >
            <fieldset
              disabled={locked || !m.canEdit}
              className="business-profile-fields"
            >
              <label>
                {tr("Business name", "Nombre comercial")}
                <input
                  required
                  maxLength={50}
                  value={v.name || ""}
                  onChange={(e) => m.update("name", e.target.value)}
                />
              </label>
              <label>
                {tr("Description", "Descripción")}
                <textarea
                  required
                  maxLength={200}
                  rows={2}
                  value={v.description || ""}
                  onChange={(e) => m.update("description", e.target.value)}
                />
              </label>
              <label>
                {t("dashboardWebsite")}
                <input
                  disabled={!p || !m.canBill}
                  value={v.website || ""}
                  onChange={(e) => m.update("website", e.target.value)}
                />
              </label>
              <label>
                {tr("Contact email", "Email de contacto")}
                <input
                  type="email"
                  disabled={!p || !m.canBill}
                  value={v.email || ""}
                  onChange={(e) => m.update("email", e.target.value)}
                />
              </label>
            </fieldset>
            {!p && (
              <small>
                {tr(
                  "Contact fields become available after fiscal details are set up.",
                  "Los campos de contacto estarán disponibles al configurar los datos fiscales.",
                )}
              </small>
            )}
            <p>
              <small>
                {tr(
                  "Edit legal name, tax ID and fiscal address in fiscal details.",
                  "La razón social, el NIF/CIF y la dirección se editan en los datos fiscales.",
                )}
              </small>
            </p>
            <div className="business-profile-buttons">
              <Button
                type="button"
                variant="secondary"
                disabled={locked}
                onClick={m.close}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={locked || !state?.dirty || !m.canEdit}
              >
                {busy ? t("docSaving") : tr("Save changes", "Guardar cambios")}
              </Button>
            </div>
          </form>
        ) : billing.isPending ? (
          <State>{t("loading")}</State>
        ) : billing.isError ? (
          <State error>
            {t("error")}
            <Button type="button" onClick={() => void billing.refetch()}>
              {t("retry")}
            </Button>
          </State>
        ) : (
          <>
            <dl className="business-profile-fields">
              {fields.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd title={value || undefined}>{value?.trim() || missing}</dd>
                </div>
              ))}
            </dl>
            {m.canBill && (
              <Button
                type="button"
                variant="ghost"
                disabled={locked}
                onClick={() => m.start("fiscal")}
              >
                {p
                  ? tr("Edit fiscal details", "Editar datos fiscales")
                  : tr("Set up fiscal details", "Configurar datos fiscales")}
              </Button>
            )}
          </>
        )}
      </div>
      <aside className="business-profile-config">
        <div
          className="business-setup-status"
          role="status"
          data-complete={billing.isSuccess && setup.state === "complete"}
        >
          {billing.isSuccess && setup.state === "complete" ? (
            <CheckCircle2 size={16} />
          ) : (
            <TriangleAlert size={16} />
          )}
          {billing.isPending
            ? tr("Checking setup…", "Comprobando configuración…")
            : billing.isError
              ? tr("Status unavailable", "Estado no disponible")
              : setup.state === "complete"
                ? t("dashboardComplete")
                : setup.state === "attention"
                  ? tr("Needs attention", "Requiere atención")
                  : t("dashboardIncomplete")}
        </div>
        {billing.isSuccess && pending.length > 0 && (
          <div className="business-setup-issues">
            <ul>
              {(allIssues ? pending : pending.slice(0, 1)).map((issue) => (
                <li key={issue}>{issues[issue]}</li>
              ))}
            </ul>
            {pending.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                aria-expanded={allIssues}
                onClick={() => setAllIssues(!allIssues)}
              >
                {allIssues
                  ? tr("Show less", "Ver menos")
                  : tr(
                      `View all (${pending.length})`,
                      `Ver todo (${pending.length})`,
                    )}
              </Button>
            )}
          </div>
        )}
        <div className="business-logo-row">
          <IdentityAvatar
            name={t("dashboardLogo")}
            photoUrl={p?.logoPreviewUrl || p?.logoUrl}
            fit="contain"
            fallback={<FileImage size={20} />}
          />
          <div>
            <small>{t("dashboardLogo")}</small>
            <strong>
              {billing.isSuccess
                ? p?.logoUrl
                  ? t("dashboardConfigured")
                  : missing
                : "—"}
            </strong>
          </div>
          {m.canBill && p && (
            <Button
              type="button"
              variant="secondary"
              disabled={locked}
              onClick={() => logo.current?.click()}
              aria-label={tr(
                "Change invoice logo",
                "Cambiar logo de facturación",
              )}
            >
              {p.logoUrl ? tr("Change", "Cambiar") : tr("Add", "Añadir")}
            </Button>
          )}
          {uploadInput(true)}
        </div>
        {(v.mode || busy) && (
          <small>
            {tr(
              "Images save automatically. For other edits, select Save changes.",
              "Las imágenes se guardan automáticamente. Para el resto, pulsa Guardar cambios.",
            )}
          </small>
        )}
        {state?.message && (
          <p role="status" className="business-profile-message">
            {state.message}
          </p>
        )}
        {busy && <p role="status">{t("docSaving")}</p>}
        {(state?.uncertain || (state?.message && state.dirty)) && (
          <Button type="button" disabled={busy} onClick={() => void m.reload()}>
            {tr("Reload saved data", "Recargar datos guardados")}
          </Button>
        )}
        {!v.mode && m.canEdit && (
          <Button
            type="button"
            disabled={locked || billing.isPending}
            onClick={() => m.start("quick")}
          >
            <Pencil size={15} />
            {tr("Edit profile", "Editar perfil")}
          </Button>
        )}
        {!v.mode && m.canBill && (
          <Button
            type="button"
            variant="secondary"
            disabled={locked || !billing.isSuccess}
            onClick={() => m.start("fiscal")}
          >
            {t("dashboardSettings")}
          </Button>
        )}
      </aside>
      {v.mode === "fiscal" && <FiscalEditor m={m} />}
    </EditingSurface>
  );
}

function FiscalEditor({ m }: { m: Model }) {
  const { values: v, tr, t, state } = m;
  const ref = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState("");
  const [previewError, setPreviewError] = useState(false),
    [previewBusy, setPreviewBusy] = useState(false);
  const previewFlight = useRef<AbortController | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      previewFlight.current?.abort();
    };
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  // Never leave an old preview visible after changing its inputs.
  useEffect(() => {
    previewFlight.current?.abort();
    setPreview("");
    setPreviewBusy(false);
  }, [
    v.invoiceLayout,
    v.invoiceAccentColor,
    v.documentFontFamily,
    v.documentFontScale,
    v.language,
  ]);
  const locked = !!state?.busy || !!state?.uncertain || !m.canBill;
  const tab = v.tab || "general";
  const field = (
    key: string,
    label: string,
    type = "text",
    required = false,
  ) => (
    <label key={key}>
      {label}
      <input
        type={type}
        required={required}
        onInvalid={() =>
          m.update("tab", key === "email" ? "contact" : "general")
        }
        value={v[key] || ""}
        onChange={(e) => m.update(key, e.target.value)}
      />
    </label>
  );
  const select = (
    key: string,
    label: string,
    items: readonly (readonly [string, string])[],
  ) => (
    <label>
      {label}
      <select
        value={v[key] || ""}
        onChange={(e) => m.update(key, e.target.value)}
      >
        {!items.some(([id]) => id === v[key]) && (
          <option value={v[key] || ""}>{v[key] || "—"}</option>
        )}
        {items.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  const tabs = [
    ["general", "General"],
    ["contact", tr("Contact", "Contacto")],
    ["documents", tr("Documents", "Documentos")],
    ["region", tr("Region", "Región")],
  ];
  async function showPreview() {
    if (previewFlight.current) return;
    const abort = new AbortController();
    previewFlight.current = abort;
    setPreviewBusy(true);
    setPreviewError(false);
    setPreview("");
    try {
      const blob = await api.request<Blob>(
        `/billing-profiles/group/${encodeURIComponent(m.groupId)}/invoice-design/preview`,
        {
          method: "POST",
          body: {
            layout: v.invoiceLayout,
            accentColor: v.invoiceAccentColor,
            fontFamily: v.documentFontFamily,
            fontScale: Number(v.documentFontScale),
            language: v.language || "es",
          },
          blob: true,
          signal: abort.signal,
        },
      );
      if (!abort.signal.aborted) setPreview(URL.createObjectURL(blob));
    } catch {
      if (!abort.signal.aborted) setPreviewError(true);
    } finally {
      if (previewFlight.current === abort) {
        previewFlight.current = null;
        setPreviewBusy(false);
      }
    }
  }
  return (
    <dialog
      ref={ref}
      className="business-fiscal-dialog"
      aria-labelledby="business-fiscal-title"
      onCancel={(event) => {
        event.preventDefault();
        m.close();
      }}
    >
      <header>
        <h2 id="business-fiscal-title">
          {tr("Business fiscal settings", "Configuración fiscal del negocio")}
        </h2>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={t("close")}
          disabled={locked}
          onClick={m.close}
        >
          <X size={20} />
        </Button>
      </header>
      <nav
        className="section-tabs"
        aria-label={tr("Fiscal sections", "Secciones fiscales")}
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => m.update("tab", id)}
          >
            {label}
          </button>
        ))}
      </nav>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void m.save();
        }}
      >
        <div className="business-fiscal-body">
          <fieldset disabled={locked} className="business-profile-fields">
            <div hidden={tab !== "general"} className="business-fiscal-tab">
              {field("legalName", t("dashboardLegal"), "text", true)}
              {field("taxId", t("taxId"), "text", true)}
              {field("addressStreet", tr("Street address", "Dirección"))}
              {field(
                "addressExtra",
                tr("Additional address", "Dirección adicional"),
              )}
              {field("addressCity", tr("City", "Ciudad"))}
              {field("addressProvince", tr("Province", "Provincia"))}
              {field("addressPostalCode", tr("Postal code", "Código postal"))}
              {field("addressCountry", tr("Country", "País"))}
            </div>
            <div hidden={tab !== "contact"} className="business-fiscal-tab">
              {field("email", t("email"), "email")}
              {field("website", t("dashboardWebsite"))}
            </div>
            <div hidden={tab !== "documents"} className="business-fiscal-tab">
              {select(
                "invoiceLayout",
                tr("Document layout", "Diseño del documento"),
                [
                  ["classic", tr("Classic", "Clásico")],
                  ["modern", tr("Modern", "Moderno")],
                  ["compact", tr("Compact", "Compacto")],
                ],
              )}
              {field(
                "invoiceAccentColor",
                tr("Accent color", "Color principal"),
                "color",
              )}
              {select(
                "documentFontFamily",
                tr("Font", "Tipografía"),
                ["Inter", "Lato", "DejaVu Serif"].map((font) => [font, font]),
              )}
              {select(
                "documentFontScale",
                tr("Text size", "Tamaño del texto"),
                ["0.9", "1", "1.1", "1.2"].map((size) => [
                  size,
                  `${Math.round(Number(size) * 100)}%`,
                ]),
              )}
              {field("iban", "IBAN")}
              {field(
                "vatRate",
                tr("Default VAT (%)", "IVA predeterminado (%)"),
              )}
              <label>
                {tr("Upload invoice logo", "Subir logo de facturación")}
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  disabled={!m.billing.data || locked}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void m.upload(file, true);
                  }}
                />
              </label>
              <label>
                {t("dashboardLogo")}
                <input value={v.logoUrl || ""} readOnly />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!v.logoUrl}
                  onClick={() => m.update("logoUrl", "")}
                >
                  {tr("Remove logo on save", "Eliminar logo al guardar")}
                </Button>
              </label>
              <p>
                <small>
                  {tr(
                    "Logo uploads save automatically after fiscal details have been created. These defaults do not modify historical documents.",
                    "Los logos se guardan automáticamente una vez creados los datos fiscales. Estos valores no modifican documentos históricos.",
                  )}
                </small>
              </p>
            </div>
            <div hidden={tab !== "region"} className="business-fiscal-tab">
              {select(
                "currency",
                tr("Currency", "Moneda"),
                [
                  "EUR",
                  "USD",
                  "GBP",
                  "MXN",
                  "COP",
                  "ARS",
                  "CLP",
                  "PEN",
                  "BRL",
                ].map((code) => [code, code]),
              )}
              {select(
                "language",
                tr("Document language", "Idioma de los documentos"),
                [
                  ["", "—"],
                  ["es", "Español"],
                  ["en", "English"],
                  ["ca", "Català"],
                  ["gl", "Galego"],
                  ["eu", "Euskara"],
                  ["fr", "Français"],
                  ["de", "Deutsch"],
                  ["pt", "Português"],
                  ["it", "Italiano"],
                ],
              )}
            </div>
          </fieldset>
          {tab === "documents" && (
            <>
              <Button
                type="button"
                disabled={previewBusy || locked}
                variant="secondary"
                onClick={() => void showPreview()}
              >
                {previewBusy
                  ? t("loading")
                  : tr("Preview document design", "Vista previa del diseño")}
              </Button>
              <p>
                <small>
                  {tr(
                    "Design preview uses the saved issuer details. Save fiscal edits to include them.",
                    "La vista previa utiliza los datos fiscales guardados. Guarda los cambios fiscales para incluirlos.",
                  )}
                </small>
              </p>
              {previewError && <p role="alert">{t("error")}</p>}
              {preview && (
                <div className="business-design-preview">
                  <HexoraPdfViewer
                    url={preview}
                    filename="business-design.pdf"
                  />
                </div>
              )}
            </>
          )}
          {state?.message && <p role="status">{state.message}</p>}
          {(state?.uncertain || (state?.message && state.dirty)) && (
            <Button
              type="button"
              disabled={state.busy}
              onClick={() => void m.reload()}
            >
              {tr("Reload saved data", "Recargar datos guardados")}
            </Button>
          )}
        </div>
        <footer>
          <span>
            {state?.dirty
              ? tr("Unsaved changes", "Hay cambios pendientes")
              : tr("Profile up to date", "Perfil actualizado")}
          </span>
          <div className="business-profile-buttons">
            <Button
              type="button"
              variant="secondary"
              disabled={locked}
              onClick={m.close}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={locked || !state?.dirty}>
              {state?.busy
                ? t("docSaving")
                : tr("Save changes", "Guardar cambios")}
            </Button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Check,
  CircleAlert,
  FileImage,
  Eye,
  History,
  ImageUp,
  LoaderCircle,
  RotateCcw,
  Settings2,
  Trash2,
  Undo2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import {
  MasterDetailLayout,
  useMasterDetail,
} from "@/components/master-detail-layout";
import { api } from "@/services/api";
import { billingValues, imageMime } from "@/features/dashboard/business-profile-contracts";
import { designKeys, useBusinessProfile } from "@/features/dashboard/use-business-profile";
import "./document-design-workspace.css";

export const DESIGN_DRAFT = "documentDesign";
const DEFAULTS = {
  invoiceLayout: "classic",
  invoiceAccentColor: "#2F7D2C",
  documentFontFamily: "Inter",
  documentFontScale: "1",
} as const;
/** Values the shared document renderer accepts (see billingPayload validation). */
const FONTS = ["Inter", "Lato", "DejaVu Serif"] as const;
const SCALES = ["0.9", "1", "1.1", "1.2"] as const;
const SWATCHES = [
  "#2F7D2C",
  "#1D4ED8",
  "#0F766E",
  "#7C3AED",
  "#BE123C",
  "#C2410C",
  "#334155",
] as const;
const HEX = /^#[0-9a-f]{6}$/i;
const fontStack: Record<string, string> = {
  Inter: "Inter, system-ui, sans-serif",
  Lato: "Lato, system-ui, sans-serif",
  "DejaVu Serif": '"DejaVu Serif", Georgia, serif',
};

/**
 * Settings → Documentos → Diseño. Edits the business's shared document
 * appearance as an independent retained draft and previews unsaved values with
 * the existing server renderer (`invoice-design/preview`), which accepts
 * temporary overrides and never persists them or issues a document.
 */
export function DocumentDesignWorkspace({
  onOpenProfile,
}: {
  onOpenProfile: () => void;
}) {
  const m = useBusinessProfile(DESIGN_DRAFT);
  const { billing, tr, t, state, values: v } = m;
  const saved = billing.data;
  const busy = !!state?.busy,
    uncertain = !!state?.uncertain,
    dirty = !!state?.dirty;
  const locked = busy || uncertain;
  const { ref: layoutRef, split } = useMasterDetail(760);
  const [view, setView] = useState<"list" | "detail">("list");
  const [justSaved, setJustSaved] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [uploading, setUploading] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);

  // Start (or silently refresh an untouched draft) from the confirmed profile,
  // e.g. after a logo upload from the business profile card.
  const designOf = (values: Record<string, string>) =>
    JSON.stringify(designKeys.map((key) => values[key] ?? ""));
  const savedDesign = saved ? designOf(billingValues(saved)) : "";
  const baseDesign = v.base ? designOf(JSON.parse(v.base)) : "";
  useEffect(() => {
    if (!m.canBill || !saved || busy || uncertain) return;
    if (!v.mode || (!dirty && baseDesign !== savedDesign)) void m.start("design");
  }, [m.canBill, savedDesign, baseDesign, v.mode, dirty, busy, uncertain]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (dirty) setJustSaved(false);
  }, [dirty]);

  const layout = v.invoiceLayout || DEFAULTS.invoiceLayout;
  const accent = v.invoiceAccentColor ?? DEFAULTS.invoiceAccentColor;
  const font = v.documentFontFamily || DEFAULTS.documentFontFamily;
  const scale = v.documentFontScale || DEFAULTS.documentFontScale;
  const validAccent = HEX.test(accent);
  const swatch = validAccent ? accent : DEFAULTS.invoiceAccentColor;
  const ready = v.mode === "design";
  const atDefaults = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).every(
    (key) => (v[key] ?? "").toLowerCase() === DEFAULTS[key].toLowerCase(),
  );

  // --- Live preview of unsaved values ----------------------------------------
  const previewBody =
    ready && validAccent && SCALES.includes(scale as (typeof SCALES)[number])
      ? {
          layout,
          accentColor: accent,
          fontFamily: font,
          fontScale: Number(scale),
          language: v.language || "es",
        }
      : null;
  // The saved logo is part of the rendered sample: refresh after an upload.
  const previewKey = previewBody
    ? JSON.stringify({ ...previewBody, logo: saved?.logoUrl || "" })
    : "";
  const [preview, setPreview] = useState<{ url: string; key: string } | null>(null);
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "error">("idle");
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  const shownUrl = useRef("");
  useEffect(() => {
    if (!previewKey) return;
    const id = ++latest.current;
    const abort = new AbortController();
    setPreviewState("loading");
    // Debounced; the first preview loads immediately.
    const timer = setTimeout(
      async () => {
        try {
          const blob = await api.request<Blob>(
            `/billing-profiles/group/${encodeURIComponent(m.groupId)}/invoice-design/preview`,
            { method: "POST", body: previewBody, blob: true, signal: abort.signal },
          );
          // Stale responses never replace a newer request's preview.
          if (abort.signal.aborted || id !== latest.current) return;
          const url = URL.createObjectURL(blob);
          const previous = shownUrl.current;
          shownUrl.current = url;
          setPreview({ url, key: previewKey });
          setPreviewState("idle");
          if (previous) URL.revokeObjectURL(previous);
        } catch {
          if (!abort.signal.aborted && id === latest.current)
            setPreviewState("error");
        }
      },
      shownUrl.current ? 450 : 0,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [previewKey, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      if (shownUrl.current) URL.revokeObjectURL(shownUrl.current);
    },
    [],
  );
  const previewCurrent = !!preview && preview.key === previewKey;

  if (!m.canBill) return null;
  if (billing.isPending) return <State>{t("loading")}</State>;
  if (billing.isError)
    return (
      <State error>
        {t("error")}
        <Button variant="secondary" onClick={() => void billing.refetch()}>
          {t("retry")}
        </Button>
      </State>
    );
  if (!saved)
    return (
      <div className="document-design-empty" role="status">
        <FileImage size={24} aria-hidden="true" />
        <p>
          {tr(
            "Set up your fiscal details first. Document design is saved with the business billing profile.",
            "Configura primero los datos fiscales. El diseño de documentos se guarda con el perfil de facturación de la empresa.",
          )}
        </p>
        <Button variant="secondary" onClick={onOpenProfile}>
          {tr("Go to business profile", "Ir al perfil de empresa")}
        </Button>
      </div>
    );

  const save = async () => {
    if (!validAccent) return;
    const ok = await m.save();
    setJustSaved(ok);
  };
  const resetDefaults = () => {
    for (const [key, value] of Object.entries(DEFAULTS)) m.update(key, value);
  };
  const chooseLogo = async (file: File) => {
    setLogoError("");
    try {
      await imageMime(file, true);
    } catch {
      setLogoError(
        tr(
          "Choose a PNG or JPG image up to 15 MB.",
          "Selecciona una imagen PNG o JPG de hasta 15 MB.",
        ),
      );
      return;
    }
    setUploading(true);
    try {
      await m.upload(file, true);
    } finally {
      setUploading(false);
    }
  };
  const savedLogo = saved.logoPreviewUrl || saved.logoUrl || "";
  const removingLogo = !!saved.logoUrl && !v.logoUrl;
  const failed = !!state?.message && dirty && !busy;
  const status = busy
    ? tr("Saving…", "Guardando…")
    : uncertain
      ? tr("Save result unconfirmed", "Resultado sin confirmar")
      : failed
        ? tr("Changes could not be saved", "No se pudieron guardar los cambios")
        : dirty
          ? tr("Unsaved changes", "Cambios sin guardar")
          : justSaved
            ? tr("Changes saved", "Cambios guardados")
            : tr("No changes", "Sin cambios");
  const tone = busy
    ? "busy"
    : uncertain || failed
      ? "error"
      : dirty
        ? "dirty"
        : justSaved
          ? "saved"
          : "idle";

  const radio = (
    name: string,
    value: string,
    checked: boolean,
    onSelect: () => void,
    className: string,
    children: ReactNode,
  ) => (
    <label className={className} key={value}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onSelect}
      />
      {children}
    </label>
  );
  const layouts: [string, string, string][] = [
    ["classic", tr("Classic", "Clásico"), tr("Balanced, traditional header", "Cabecera sobria y equilibrada")],
    ["modern", tr("Modern", "Moderno"), tr("Header in your brand colour", "Cabecera con tu color principal")],
    ["compact", tr("Compact", "Compacto"), tr("Less spacing, more lines per page", "Menos espacio, más líneas por página")],
  ];

  const controls = (
    <form
      className="document-design-controls"
      aria-label={tr("Document design settings", "Configuración del diseño")}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <fieldset disabled={locked || !ready} className="document-design-fields">
        <fieldset className="document-design-group">
          <legend>{tr("Template", "Plantilla")}</legend>
          <div className="document-design-templates">
            {layouts.map(([id, name, description]) =>
              radio(
                "document-layout",
                id,
                layout === id,
                () => m.update("invoiceLayout", id),
                "document-design-template",
                <>
                  <span
                    className="document-design-mini"
                    data-layout={id}
                    style={{ "--doc-accent": swatch } as CSSProperties}
                    aria-hidden="true"
                  >
                    <i />
                    <b />
                    <b />
                    <b />
                  </span>
                  <span className="document-design-template-text">
                    <strong>{name}</strong>
                    <small>{description}</small>
                  </span>
                  <Check className="document-design-check" size={16} aria-hidden="true" />
                </>,
              ),
            )}
          </div>
        </fieldset>

        <fieldset className="document-design-group">
          <legend>{tr("Primary colour", "Color principal")}</legend>
          <div className="document-design-swatches">
            {SWATCHES.map((color) =>
              radio(
                "document-accent",
                color,
                accent.toLowerCase() === color.toLowerCase(),
                () => m.update("invoiceAccentColor", color),
                "document-design-swatch",
                <>
                  <span style={{ background: color }} aria-hidden="true" />
                  <span className="sr-only">{color}</span>
                </>,
              ),
            )}
          </div>
          <div className="document-design-color-row">
            <input
              type="color"
              value={swatch.toLowerCase()}
              aria-label={tr("Custom colour", "Color personalizado")}
              onChange={(event) =>
                m.update("invoiceAccentColor", event.target.value.toUpperCase())
              }
            />
            <label className="document-design-hex">
              <span>HEX</span>
              <input
                value={accent}
                maxLength={7}
                spellCheck={false}
                aria-invalid={!validAccent || undefined}
                aria-describedby={validAccent ? undefined : "document-design-hex-error"}
                onChange={(event) => {
                  const raw = event.target.value.trim();
                  m.update(
                    "invoiceAccentColor",
                    raw && !raw.startsWith("#") ? `#${raw}` : raw,
                  );
                }}
              />
            </label>
          </div>
          {!validAccent && (
            <small id="document-design-hex-error" className="document-design-error" role="alert">
              {tr(
                "Enter a colour as # followed by 6 hexadecimal digits, for example #2F7D2C.",
                "Introduce un color con # y 6 dígitos hexadecimales, por ejemplo #2F7D2C.",
              )}
            </small>
          )}
        </fieldset>

        <fieldset className="document-design-group">
          <legend>{tr("Typography", "Tipografía")}</legend>
          <div className="document-design-segments">
            {(FONTS.includes(font as (typeof FONTS)[number]) ? [...FONTS] : [...FONTS, font]).map((name) =>
              radio(
                "document-font",
                name,
                font === name,
                () => m.update("documentFontFamily", name),
                "document-design-segment",
                <>
                  <span className="document-design-font-sample" style={{ fontFamily: fontStack[name] }} aria-hidden="true">
                    Aa
                  </span>
                  {name}
                </>,
              ),
            )}
          </div>
        </fieldset>

        <fieldset className="document-design-group">
          <legend>{tr("Text size", "Tamaño del texto")}</legend>
          <div className="document-design-segments">
            {SCALES.map((size) =>
              radio(
                "document-scale",
                size,
                Number(scale) === Number(size),
                () => m.update("documentFontScale", size),
                "document-design-segment",
                <>{Math.round(Number(size) * 100)}%</>,
              ),
            )}
          </div>
        </fieldset>

        <fieldset className="document-design-group">
          <legend>{tr("Billing logo", "Logo de facturación")}</legend>
          <div className="document-design-logo">
            <span className="document-design-logo-preview" data-removing={removingLogo || undefined}>
              {savedLogo ? (
                <img src={savedLogo} alt={tr("Current billing logo", "Logo de facturación actual")} />
              ) : (
                <FileImage size={22} aria-hidden="true" />
              )}
            </span>
            <div className="document-design-logo-text">
              <strong>
                {uploading
                  ? tr("Uploading logo…", "Subiendo logo…")
                  : removingLogo
                    ? tr("Will be removed when you save", "Se quitará al guardar")
                    : savedLogo
                      ? tr("Current logo", "Logo actual")
                      : tr("No logo", "Sin logo")}
              </strong>
              <small>
                {tr(
                  "PNG or JPG, up to 15 MB. A new logo is saved as soon as it uploads.",
                  "PNG o JPG, hasta 15 MB. El logo nuevo se guarda al subirlo.",
                )}
              </small>
            </div>
            <div className="document-design-logo-actions">
              <Button
                type="button"
                variant="secondary"
                disabled={locked || uploading}
                onClick={() => logoInput.current?.click()}
              >
                {uploading ? (
                  <LoaderCircle className="spin" size={16} aria-hidden="true" />
                ) : (
                  <ImageUp size={16} aria-hidden="true" />
                )}
                {savedLogo ? tr("Change logo", "Cambiar logo") : tr("Add logo", "Añadir logo")}
              </Button>
              {removingLogo ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={locked}
                  onClick={() => m.update("logoUrl", saved.logoUrl || "")}
                >
                  <Undo2 size={16} aria-hidden="true" />
                  {tr("Keep logo", "Mantener logo")}
                </Button>
              ) : (
                saved.logoUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={locked || uploading}
                    onClick={() => m.update("logoUrl", "")}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    {tr("Remove logo", "Eliminar logo")}
                  </Button>
                )
              )}
            </div>
            <input
              ref={logoInput}
              type="file"
              hidden
              accept="image/png,image/jpeg"
              aria-label={tr("Upload billing logo", "Subir logo de facturación")}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void chooseLogo(file);
              }}
            />
          </div>
          {logoError && (
            <small className="document-design-error" role="alert">
              {logoError}
            </small>
          )}
        </fieldset>
      </fieldset>
      <p className="document-design-note">
        <History size={16} aria-hidden="true" />
        {tr(
          "Changes apply to new documents. Issued documents keep their original design.",
          "Los cambios se aplicarán a los nuevos documentos. Los documentos históricos conservarán su diseño original.",
        )}
      </p>
    </form>
  );

  const previewPane = (
    <section
      className="document-design-preview"
      aria-label={tr("Preview", "Vista previa")}
      aria-busy={previewState === "loading" || undefined}
    >
      <header className="document-design-preview-header">
        <strong>{tr("Preview", "Vista previa")}</strong>
        <span className="document-design-sample">{tr("Sample invoice", "Factura de ejemplo")}</span>
        <span className="document-design-preview-status" role="status">
          {previewState === "loading" && preview ? (
            <>
              <LoaderCircle className="spin" size={14} aria-hidden="true" />
              {tr("Updating preview…", "Actualizando vista previa…")}
            </>
          ) : !validAccent ? (
            tr("Fix the colour to update the preview", "Corrige el color para actualizar la vista previa")
          ) : null}
        </span>
      </header>
      {previewState === "error" && (
        <div className="document-design-preview-error" role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          <span>
            {preview
              ? tr("The preview could not be updated and may be out of date.", "No se pudo actualizar la vista previa; puede no estar al día.")
              : tr("The preview could not be generated.", "No se pudo generar la vista previa.")}
          </span>
          <Button type="button" variant="ghost" onClick={() => setAttempt((n) => n + 1)}>
            {t("retry")}
          </Button>
        </div>
      )}
      <div className="document-design-pdf" data-stale={(!previewCurrent && !!preview) || undefined}>
        {preview ? (
          <HexoraPdfViewer
            url={preview.url}
            filename={tr("sample-invoice.pdf", "factura-ejemplo.pdf")}
            viewKey="document-design-preview"
          />
        ) : previewState !== "error" ? (
          <State>{tr("Generating preview…", "Generando vista previa…")}</State>
        ) : null}
      </div>
      <p className="document-design-preview-note">
        {tr(
          "Sample data only: no document is created and no invoice number is used. Receipts and quotations use the same design; their preview isn't available yet.",
          "Solo datos de ejemplo: no se crea ningún documento ni se consume numeración. Los recibos y presupuestos usan este mismo diseño; su vista previa aún no está disponible.",
        )}
        {removingLogo &&
          ` ${tr("The preview shows the saved logo until you save.", "La vista previa muestra el logo guardado hasta que guardes.")}`}
      </p>
    </section>
  );

  return (
    <section className="document-design" aria-labelledby="document-design-title">
      <header className="document-design-header">
        <div>
          <h2 id="document-design-title">{tr("Document design", "Diseño de documentos")}</h2>
          <p>
            {tr(
              "Customise how your invoices, receipts and quotations look.",
              "Personaliza la apariencia de tus facturas, recibos y presupuestos.",
            )}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          disabled={locked || !ready || atDefaults}
          aria-label={tr("Restore defaults", "Restablecer valores predeterminados")}
          onClick={resetDefaults}
        >
          <RotateCcw size={16} aria-hidden="true" />
          <span className="document-design-reset-long">
            {tr("Restore defaults", "Restablecer valores predeterminados")}
          </span>
          <span className="document-design-reset-short" aria-hidden="true">
            {tr("Reset", "Restablecer")}
          </span>
        </Button>
      </header>
      <p className="document-design-shared">
        <Users size={16} aria-hidden="true" />
        {tr(
          "These settings are shared with the business's members.",
          "Estos ajustes se comparten con los miembros de la empresa.",
        )}
      </p>
      {!split && (
        <div
          className="document-design-views"
          role="group"
          aria-label={tr("Document design view", "Vista del diseño")}
        >
          <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
            <Settings2 size={16} aria-hidden="true" />
            {tr("Settings", "Configuración")}
          </button>
          <button type="button" aria-pressed={view === "detail"} onClick={() => setView("detail")}>
            <Eye size={16} aria-hidden="true" />
            {tr("Preview", "Vista previa")}
          </button>
        </div>
      )}
      <MasterDetailLayout
        layoutRef={layoutRef}
        split={split}
        view={view}
        className="document-design-layout"
        list={controls}
        detail={previewPane}
      />
      <footer className="document-design-footer" data-tone={tone}>
        <span className="document-design-status" role="status">
          {busy ? (
            <LoaderCircle className="spin" size={16} aria-hidden="true" />
          ) : tone === "error" ? (
            <CircleAlert size={16} aria-hidden="true" />
          ) : tone === "saved" ? (
            <Check size={16} aria-hidden="true" />
          ) : null}
          <span>
            <strong>{status}</strong>
            {(failed || uncertain) && state?.message && <small>{state.message}</small>}
          </span>
        </span>
        <div className="document-design-actions">
          {uncertain ? (
            <Button type="button" variant="secondary" disabled={busy} onClick={() => void m.reload()}>
              {tr("Reload saved data", "Recargar datos guardados")}
            </Button>
          ) : (
            dirty && (
              <Button type="button" variant="ghost" disabled={busy} onClick={() => void m.discard()}>
                {tr("Discard changes", "Descartar cambios")}
              </Button>
            )
          )}
          <Button
            type="button"
            disabled={!dirty || locked || !validAccent}
            onClick={() => void save()}
          >
            {busy ? tr("Saving…", "Guardando…") : tr("Save changes", "Guardar cambios")}
          </Button>
        </div>
      </footer>
    </section>
  );
}

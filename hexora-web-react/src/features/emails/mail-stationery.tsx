import { confirmMessage } from "@/components/confirmation";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import { FileText, Search, ArrowLeft, Plus, PenLine } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { EditingSurface, State } from "@/components/surfaces";
import { stationeryListSchema, stationerySchema } from "./contracts";
import { useMailDraft } from "./use-mail";
import { MailHtml } from "./mail-html";
export function MailStationery({ kind }: { kind: "templates" | "footers" }) {
  const m = useMailDraft(kind),
    { values: v, text, t } = m,
    template = kind === "templates",
    base = `/mail/${kind}`;
  const [search, setSearch] = useState(""),
    [preview, setPreview] = useState<string | null>(null),
    [previewError, setPreviewError] = useState(false),
    [previewBusy, setPreviewBusy] = useState(false),
    [invalid, setInvalid] = useState(false);
  const query = useQuery({
    queryKey: ["business", m.scope, "mail", kind],
    queryFn: async ({ signal }) =>
      stationeryListSchema.parse(
        await m.api.request(`${base}?${m.params}`, { signal }),
      ),
    retry: false,
  });
  async function choose(item?: z.infer<typeof stationerySchema>) {
    if (!(await m.discard())) return;
    m.reset(
      item
        ? {
            id: item.id,
            name: item.name,
            subject: item.subject || "",
            text: item.text || "",
            html: item.html || "",
            isDefault: String(item.isDefault),
            category: item.category || "",
            locale: item.locale || "",
          }
        : { editing: "true", category: "invoice_single" },
    );
    setPreview(null);
    setInvalid(false);
  }
  async function preflight() {
    if (!v.id) return;
    const current = stationeryListSchema.parse(
      await m.api.request(`${base}?${m.params}`),
    );
    if (!current.items.some((i) => i.id === v.id))
      throw new Error("Record no longer in business");
  }
  async function save() {
    setInvalid(false);
    if (
      !v.name?.trim() ||
      (!v.text?.trim() && !v.html?.trim()) ||
      (template && !v.category)
    ) {
      setInvalid(true);
      return;
    }
    await m.run(async () => {
      await preflight();
      const saved = stationerySchema.parse(
        await m.api.request(
          `${base}${v.id ? `/${encodeURIComponent(v.id)}` : ""}?${m.params}`,
          {
            method: v.id ? "PATCH" : "POST",
            body: {
              groupId: m.groupId,
              name: v.name.trim(),
              text: v.text || null,
              html: v.html || null,
              isDefault: v.isDefault === "true",
              ...(template
                ? {
                    subject: v.subject || null,
                    category: v.category,
                    locale: v.locale || null,
                  }
                : {}),
            },
          },
        ),
      );
      m.reset({
        id: saved.id,
        name: saved.name,
        subject: saved.subject || "",
        text: saved.text || "",
        html: saved.html || "",
        isDefault: String(saved.isDefault),
        category: saved.category || "",
        locale: saved.locale || "",
      });
    });
  }
  async function remove() {
    if (
      !v.id ||
      !(await confirmMessage(text(`Delete “${v.name}”?`, `¿Eliminar «${v.name}»?`), "delete"))
    )
      return;
    await m.run(async () => {
      await preflight();
      z.object({ ok: z.literal(true) }).parse(
        await m.api.request(`${base}/${encodeURIComponent(v.id)}?${m.params}`, {
          method: "DELETE",
        }),
      );
      m.reset();
    });
    setPreview(null);
  }
  async function showPreview() {
    setPreviewError(false);
    if (template) {
      setPreview(v.html || "");
      return;
    }
    setPreviewBusy(true);
    try {
      const result = z.object({ previewHtml: z.string() }).parse(
        await m.api.request("/mail/footers/preview", {
          method: "POST",
          body: {
            groupId: m.groupId,
            text: v.text || null,
            html: v.html || null,
          },
        }),
      );
      setPreview(result.previewHtml);
    } catch {
      setPreviewError(true);
    } finally {
      setPreviewBusy(false);
    }
  }
  const editing = !!(v.id || v.editing);
  const categoryLabel = (category?: string | null) => {
    const labels: Record<string, string> = {
      invoice_single: text("Invoice · Single", "Factura · Individual"),
      invoice_multiple: text("Invoices · Multiple", "Facturas · Varias"),
      receipt_single: text("Receipt · Single", "Recibo · Individual"),
      receipt_multiple: text("Receipts · Multiple", "Recibos · Varios"),
      presupuesto_single: text(
        "Quotation · Single",
        "Presupuesto · Individual",
      ),
      presupuesto_multiple: text(
        "Quotations · Multiple",
        "Presupuestos · Varios",
      ),
    };
    return category ? labels[category] || category : text("General", "General");
  };
  const filtered =
    query.data?.items.filter((i) =>
      `${i.name} ${categoryLabel(i.category)} ${i.subject || ""}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
    ) ?? [];
  const closeEditor = async () => {
    if ((await m.discard())) {
      m.reset();
      setPreview(null);
    }
  };
  return (
    <div className="mail-stationery" data-editing={editing || undefined}>
      <div className="mail-stationery-library">
        <div className="page-heading">
          <h2>
            {template
              ? text("Templates", "Plantillas")
              : text("Email signatures", "Firmas de correo")}
          </h2>
        </div>
        <p className="mail-library-hint">
          {template
            ? text(
                "Reusable messages for your documents.",
                "Mensajes reutilizables para tus documentos.",
              )
            : text(
                "Your signature for outgoing emails.",
                "Tu firma para los correos que envías.",
              )}
        </p>
        <CompactPageToolbar
          search={
            <>
              <label className="search mail-library-search">
                <Search size={16} />
                <input
                  aria-label={text(
                    "Search saved content",
                    "Buscar contenido guardado",
                  )}
                  placeholder={text("Search…", "Buscar…")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </>
          }
          primary={
            <>
              <Button disabled={m.draft?.busy} onClick={() => choose()}>
                <Plus size={16} />
                {text("New", "Crear")}
              </Button>
            </>
          }
        />
        {query.isSuccess && (
          <p className="mail-library-count">
            {filtered.length}{" "}
            {template
              ? text("templates", "plantillas")
              : text("signatures", "firmas")}
          </p>
        )}
        {query.isPending ? (
          <State>{t("loading")}</State>
        ) : query.isError ? (
          <State error>
            {t("error")}
            <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
          </State>
        ) : (
          <ul className="mail-list">
            {filtered.map((i) => (
              <li key={i.id}>
                <button
                  className="mail-row"
                  aria-pressed={i.id === v.id}
                  onClick={() => choose(i)}
                >
                  <span className="mail-stationery-row-heading">
                    <FileText size={17} />
                    <strong>{i.name}</strong>
                  </span>
                  {i.isDefault && (
                    <span>{text("Default", "Predeterminada")}</span>
                  )}
                  <small>
                    {template
                      ? categoryLabel(i.category)
                      : text("Signature", "Firma")}{" "}
                    {i.locale ? ` · ${i.locale.toUpperCase()}` : ""}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.isSuccess && !filtered.length && (
          <State>
            {search
              ? text(
                  "No matches. Try another name or document type.",
                  "Sin resultados. Prueba otro nombre o tipo de documento.",
                )
              : text(
                  "No saved content yet. Create your first item above.",
                  "Todavía no hay contenido guardado. Crea el primero arriba.",
                )}
          </State>
        )}
        {!template && query.data?.systemDefault && (
          <details>
            <summary>{text("System signature", "Firma del sistema")}</summary>
            {query.data.systemDefault.html ? (
              <MailHtml
                html={query.data.systemDefault.html}
                title={text("System signature", "Firma del sistema")}
              />
            ) : (
              <pre className="mail-body">{query.data.systemDefault.text}</pre>
            )}
          </details>
        )}
      </div>
      {editing ? (
        <EditingSurface className="mail-editor mail-stationery-editor">
          <header className="mail-stationery-editor-heading">
            <Button
              variant="ghost"
              disabled={m.draft?.busy}
              onClick={closeEditor}
            >
              <ArrowLeft size={16} />
              {text("Back to library", "Volver a la biblioteca")}
            </Button>
            <h2>
              {v.name ||
                (template
                  ? text("New template", "Nueva plantilla")
                  : text("New signature", "Nueva firma"))}
            </h2>
          </header>
          <fieldset disabled={m.draft?.busy || m.draft?.uncertain}>
            <label>
              {text("Name", "Nombre")}
              <input
                value={v.name || ""}
                onChange={(e) => m.change({ name: e.target.value })}
              />
            </label>
            {template && (
              <>
                <label>
                  {t("mailSubject")}
                  <input
                    value={v.subject || ""}
                    onChange={(e) => m.change({ subject: e.target.value })}
                  />
                </label>
                <div className="mail-form-grid">
                  <label>
                    {text("Document purpose", "Uso del documento")}
                    <select
                      aria-label={text("Document purpose", "Uso del documento")}
                      value={v.category || ""}
                      onChange={(e) => m.change({ category: e.target.value })}
                    >
                      <option value="">
                        {text("Choose…", "Seleccionar…")}
                      </option>
                      {(["invoice", "receipt", "presupuesto"] as const).flatMap(
                        (type) =>
                          (["single", "multiple"] as const).map((mode) => (
                            <option
                              key={`${type}_${mode}`}
                              value={`${type}_${mode}`}
                            >
                              {type === "invoice"
                                ? text("Invoice", "Factura")
                                : type === "receipt"
                                  ? text("Receipt", "Recibo")
                                  : text("Quotation", "Presupuesto")}{" "}
                              ·{" "}
                              {mode === "single"
                                ? text("Single", "Individual")
                                : text("Multiple", "Varios")}
                            </option>
                          )),
                      )}
                    </select>
                  </label>
                  <label>
                    {text("Language", "Idioma")}
                    <select
                      aria-label={text("Language", "Idioma")}
                      value={v.locale || ""}
                      onChange={(e) => m.change({ locale: e.target.value })}
                    >
                      <option value="">{text("Any", "Cualquiera")}</option>
                      <option value="es">Español</option>
                      <option value="en">English</option>
                    </select>
                  </label>
                </div>
              </>
            )}
            <label>
              {text("Text", "Texto")}
              <textarea
                rows={7}
                value={v.text || ""}
                onChange={(e) => {
                  m.change({ text: e.target.value });
                  setPreview(null);
                }}
              />
            </label>
            <details>
              <summary>HTML</summary>
              <label>
                HTML
                <textarea
                  value={v.html || ""}
                  onChange={(e) => {
                    m.change({ html: e.target.value });
                    setPreview(null);
                  }}
                />
              </label>
            </details>
            <label className="mail-check">
              <input
                type="checkbox"
                checked={v.isDefault === "true"}
                onChange={(e) =>
                  m.change({ isDefault: String(e.target.checked) })
                }
              />
              {text("Use as default", "Usar por defecto")}
            </label>
            <div className="mail-controls">
              <Button onClick={() => void save()}>
                {text("Save", "Guardar")}
              </Button>
              <Button
                variant="secondary"
                disabled={previewBusy || (!v.text && !v.html)}
                onClick={() => void showPreview()}
              >
                {text("Preview", "Vista previa")}
              </Button>
              {v.id && (
                <Button variant="ghost" onClick={() => void remove()}>
                  {text("Delete", "Eliminar")}
                </Button>
              )}
            </div>
          </fieldset>
          {preview !== null &&
            (preview ? (
              <MailHtml
                html={preview}
                title={text("Preview", "Vista previa")}
              />
            ) : (
              <pre className="mail-body">{v.text}</pre>
            ))}
          {previewError && <State error>{t("error")}</State>}
          {invalid && (
            <State error>
              {text(
                "Enter a name, content and document purpose.",
                "Introduce un nombre, contenido y uso del documento.",
              )}
            </State>
          )}
          {m.draft?.message && <p role="status">{m.draft.message}</p>}
          {m.draft?.busy && <p role="status">{t("loading")}</p>}
          {m.draft?.uncertain && (
            <Button
              onClick={async () => {
                if ((await m.discard())) {
                  m.reset();
                  void query.refetch();
                }
              }}
            >
              {text("Check saved records", "Revisar registros guardados")}
            </Button>
          )}
        </EditingSurface>
      ) : (
        <div className="mail-library-welcome">
          <span className="mail-library-welcome-icon">
            {template ? <FileText size={30} /> : <PenLine size={30} />}
          </span>
          <h2>
            {template
              ? text(
                  "Make every email easier to write",
                  "Prepara tus correos en menos tiempo",
                )
              : text("A consistent signature", "Una firma para tus correos")}
          </h2>
          <p>
            {text(
              "Select an item to edit its content and preview the result, or choose New to create one.",
              "Selecciona un elemento para editar su contenido y ver el resultado, o pulsa Crear para añadir uno.",
            )}
          </p>
          <small>
            {text(
              "Changes are applied only when you save.",
              "Los cambios se aplican solo al guardar.",
            )}
          </small>
        </div>
      )}
    </div>
  );
}

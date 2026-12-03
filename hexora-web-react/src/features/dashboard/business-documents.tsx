import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { RefreshCw, Upload, X } from "lucide-react";
import { api } from "@/services/api";
import { entityId } from "@/services/contracts";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import {
  CompactPageToolbar,
  ToolbarAction,
} from "@/components/compact-page-toolbar";
import { DataTable } from "@/components/data-table";
import { TableWorkspaceLayout } from "@/components/table-workspace-layout";
import { useBusinessManagement } from "./use-business-management";
import {
  categories,
  documentStatuses,
  parsePrivateDocument,
  parsePrivateDocuments,
  validatePrivateFile,
  type PrivateDocument,
} from "./business-management-contracts";
import "./business-management.css";
export function BusinessDocuments() {
  const m = useBusinessManagement("businessDocuments"),
    { tr, t } = m;
  const search = m.view.search || "",
    category = m.view.category || "",
    status = m.view.status || "",
    page = Number(m.view.page || 1);
  const setSearch = (v: string) => m.setView("search", v),
    setCategory = (v: string) => m.setView("category", v),
    setStatus = (v: string) => m.setView("status", v),
    setPage = (v: number) => m.setView("page", String(v));
  const [preview, setPreview] = useState<{
      url: string;
      type: string;
      fileName: string;
      title: string;
    } | null>(null),
    [fileError, setFileError] = useState("");
  const [fileLoading, setFileLoading] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);
  const download = useRef<AbortController | null>(null);
  function resetPreview() {
    download.current?.abort();
    download.current = null;
    setPreview(null);
    setFileLoading(false);
    setFileError("");
  }
  useEffect(() => {
    resetPreview();
    return () => download.current?.abort();
  }, [m.scope]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  const query = useQuery({
    queryKey: ["business", m.scope, "privateDocuments"],
    enabled: m.canEdit,
    queryFn: async ({ signal }) =>
      parsePrivateDocuments(
        await api.request(`${m.base}/private-documents`, { signal }),
        m.groupId,
      ),
    retry: false,
  });
  const v = m.draft?.values || {},
    editing = !!v.mode;
  const label = (map: Record<string, readonly string[]>, key: string) =>
    map[key]?.[m.locale === "es" ? 1 : 0] || key;
  const normalizeSearch = (value: string) =>
    value
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .trim();
  const filtered = (query.data || [])
    .filter(
      (d) =>
        (!category || d.category === category) &&
        (!status || d.status === status) &&
        normalizeSearch(
          [d.title, d.fileName, ...d.tags, ...d.counterparties].join(" "),
        ).includes(normalizeSearch(search)),
    )
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  const shownPage = Math.min(
    page,
    Math.max(1, Math.ceil(filtered.length / 25)),
  );
  function start(d?: PrivateDocument) {
    if (m.locked || (m.draft?.dirty && !confirm(t("docLeave")))) return;
    resetPreview();
    setFileInputKey((key) => key + 1);
    m.patch({
      values: {
        mode: d ? "edit" : "new",
        id: d ? entityId(d) : "",
        title: d?.title || "",
        category: d?.category || "other",
        status: d?.status || "pending_review",
        expiryDate: d?.expiryDate?.slice(0, 10) || "",
        notes: d?.notes || "",
        tags: d?.tags.join(", ") || "",
        counterparties: d?.counterparties.join(", ") || "",
      },
      file: undefined,
      dirty: false,
      message: "",
    });
  }
  function close() {
    if (m.locked || (m.draft?.dirty && !confirm(t("docLeave")))) return;
    m.patch({ values: {}, dirty: false, file: undefined });
    resetPreview();
  }
  async function openFile(d: PrivateDocument) {
    download.current?.abort();
    const controller = new AbortController();
    download.current = controller;
    setFileError("");
    setPreview(null);
    setFileLoading(true);
    try {
      const raw = z
        .object({
          url: z.string().optional(),
          downloadUrl: z.string().optional(),
          fileUrl: z.string().optional(),
        })
        .parse(
          await api.request(
            `${m.base}/private-documents/${encodeURIComponent(entityId(d))}/file`,
            { signal: controller.signal },
          ),
        );
      const url = new URL(raw.url || raw.downloadUrl || raw.fileUrl || "");
      if (url.protocol !== "https:" || url.username || url.password)
        throw Error();
      const response = await fetch(url, {
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      setPreview({
        url: URL.createObjectURL(blob),
        type: blob.type || d.mimeType || "",
        fileName: d.fileName,
        title: d.title || d.fileName,
      });
    } catch {
      if (!controller.signal.aborted)
        setFileError(
          tr(
            "Could not load the file. Try Preview / download again.",
            "No se pudo cargar el archivo. Vuelve a pulsar Vista previa / descargar.",
          ),
        );
    } finally {
      if (download.current === controller) {
        setFileLoading(false);
        download.current = null;
      }
    }
  }
  const selected = query.data?.find((d) => entityId(d) === v.id);
  const field = (key: string, name: string, type = "text") => (
    <label>
      {name}
      <input
        type={type}
        required={key === "title"}
        maxLength={key === "title" ? 200 : undefined}
        value={v[key] || ""}
        onChange={(e) => m.update(key, e.target.value)}
      />
    </label>
  );
  const select = (
    key: string,
    name: string,
    map: Record<string, readonly string[]>,
  ) => (
    <label>
      {name}
      <select value={v[key]} onChange={(e) => m.update(key, e.target.value)}>
        {Object.keys(map).map((k) => (
          <option key={k} value={k}>
            {label(map, k)}
          </option>
        ))}
      </select>
    </label>
  );
  if (m.accessLoading) return <State>{t("loading")}</State>;
  if (m.accessError)
    return (
      <State error>
        {t("error")}
        <Button onClick={() => void m.retryAccess()}>{t("retry")}</Button>
      </State>
    );
  if (!m.canEdit)
    return <State>{tr("Access denied.", "Acceso denegado.")}</State>;
  return (
    <TableWorkspaceLayout
      className="business-management"
      fullHeight={!editing && !preview}
    >
      <h2>{tr("Business documents", "Documentos de empresa")}</h2>
      <CompactPageToolbar
        search={
          <input
            aria-label={tr("Search documents", "Buscar documentos")}
            placeholder={tr(
              "Search title, tags or counterparties…",
              "Buscar título, etiquetas o contrapartes…",
            )}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        }
        filters={
          <>
            <select
              aria-label={tr("Category", "Categoría")}
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">
                {tr("All categories", "Todas las categorías")}
              </option>
              {Object.keys(categories).map((k) => (
                <option key={k} value={k}>
                  {label(categories, k)}
                </option>
              ))}
            </select>
            <select
              aria-label={tr("Status", "Estado")}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">
                {tr("All statuses", "Todos los estados")}
              </option>
              {Object.keys(documentStatuses).map((k) => (
                <option key={k} value={k}>
                  {label(documentStatuses, k)}
                </option>
              ))}
            </select>
          </>
        }
        activeFilterCount={
          Number(!!search) + Number(!!category) + Number(!!status)
        }
        onClear={() => {
          setSearch("");
          setCategory("");
          setStatus("");
          setPage(1);
        }}
        actions={
          <ToolbarAction
            label={t("refresh")}
            onClick={() => void query.refetch()}
          >
            <RefreshCw size={18} />
          </ToolbarAction>
        }
        primary={
          <Button disabled={m.locked} onClick={() => start()}>
            <Upload size={18} />
            {tr("Upload document", "Subir documento")}
          </Button>
        }
      />
      {m.notice && (
        <div
          className={`business-member-toast ${m.notice.tone}`}
          role={m.notice.tone === "error" ? "alert" : "status"}
        >
          <span>{m.notice.message}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={tr("Dismiss notification", "Cerrar notificación")}
            onClick={m.dismissNotice}
          >
            <X size={18} />
          </Button>
        </div>
      )}
      {m.draft?.message && <p role="status">{m.draft.message}</p>}
      {m.draft?.uncertain && (
        <Button
          onClick={async () => {
            const result = await query.refetch();
            if (
              result.isSuccess &&
              confirm(
                tr(
                  "I have reviewed the documents and want to enable changes again.",
                  "He revisado los documentos y quiero volver a habilitar los cambios.",
                ),
              )
            )
              m.patch({ uncertain: false });
          }}
        >
          {tr("Review result", "Revisar resultado")}
        </Button>
      )}
      {editing && (
        <form
          className="business-management-form table-workspace-editor"
          onSubmit={(e) => {
            e.preventDefault();
            if (m.locked) return;
            if (
              !v.title?.trim() ||
              (v.expiryDate &&
                (!/^\d{4}-\d{2}-\d{2}$/.test(v.expiryDate) ||
                  Number.isNaN(Date.parse(v.expiryDate)) ||
                  new Date(v.expiryDate).toISOString().slice(0, 10) !==
                    v.expiryDate))
            ) {
              setFileError(
                tr(
                  "Enter a title and a valid expiry date, or leave the date empty.",
                  "Introduce un título y una fecha válida, o deja la fecha vacía.",
                ),
              );
              return;
            }
            if (v.mode === "new") {
              try {
                if (!m.draft?.file) throw Error();
                validatePrivateFile(m.draft.file);
              } catch {
                setFileError(
                  tr(
                    "Choose a PDF or image up to 20 MB.",
                    "Elige un PDF o imagen de hasta 20 MB.",
                  ),
                );
                return;
              }
            } else if (m.draft?.file) {
              setFileError(
                tr(
                  "Replace or remove the selected file before saving details.",
                  "Reemplaza o retira el archivo seleccionado antes de guardar los detalles.",
                ),
              );
              return;
            }
            setFileError("");
            void m.run(
              async (signal) => {
                const payload = {
                  title: v.title.trim(),
                  category: v.category,
                  status: v.status,
                  expiryDate: v.expiryDate
                    ? new Date(`${v.expiryDate}T12:00:00Z`).toISOString()
                    : null,
                  notes: v.notes,
                  tags: (v.tags || "")
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean),
                  counterparties: (v.counterparties || "")
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean),
                };
                if (v.mode === "new") {
                  if (!m.draft?.file) throw Error("Missing file");
                  validatePrivateFile(m.draft.file);
                  const form = new FormData();
                  form.append("file", m.draft.file);
                  for (const [k, val] of Object.entries(payload)) {
                    if (val !== null)
                      form.append(
                        k,
                        Array.isArray(val) ? JSON.stringify(val) : val,
                      );
                  }
                  parsePrivateDocument(
                    await api.request(`${m.base}/private-documents`, {
                      method: "POST",
                      body: form,
                      signal,
                    }),
                    m.groupId,
                  );
                } else
                  parsePrivateDocument(
                    await api.request(
                      `${m.base}/private-documents/${encodeURIComponent(v.id)}`,
                      { method: "PATCH", body: payload, signal },
                    ),
                    m.groupId,
                    v.id,
                  );
                resetPreview();
                m.patch({ values: {}, file: undefined });
              },
              false,
              v.mode === "new"
                ? tr("Document uploaded.", "Documento subido.")
                : tr("Document details saved.", "Detalles guardados."),
            );
          }}
        >
          <fieldset disabled={m.locked}>
            <legend>
              {v.mode === "new"
                ? tr("Upload document", "Subir documento")
                : tr("Document details", "Detalles del documento")}
            </legend>
            <div className="business-management-fields">
              {field("title", tr("Title", "Título"))}
              {select("category", tr("Category", "Categoría"), categories)}
              {select(
                "status",
                tr("Review status", "Estado de revisión"),
                documentStatuses,
              )}
              {field(
                "expiryDate",
                tr("Expiry date", "Fecha de vencimiento"),
                "date",
              )}
              {field(
                "tags",
                tr("Tags (comma separated)", "Etiquetas (separadas por comas)"),
              )}
              {field(
                "counterparties",
                tr(
                  "Counterparties (comma separated)",
                  "Contrapartes (separadas por comas)",
                ),
              )}
              <label>
                {tr("Notes", "Notas")}
                <textarea
                  maxLength={2000}
                  value={v.notes || ""}
                  onChange={(e) => m.update("notes", e.target.value)}
                />
              </label>
            </div>
            <label>
              {v.mode === "new"
                ? tr("File (maximum 20 MB)", "Archivo (máximo 20 MB)")
                : tr(
                    "Replace file (maximum 20 MB)",
                    "Reemplazar archivo (máximo 20 MB)",
                  )}
              <input
                key={fileInputKey}
                type="file"
                accept=".pdf,.jpg,.jpeg,.jpe,.png,.webp"
                required={v.mode === "new" && !m.draft?.file}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    validatePrivateFile(file);
                    setFileError("");
                    m.patch({
                      file,
                      dirty: true,
                      ...(v.mode === "new" && !v.title?.trim()
                        ? { values: { ...v, title: file.name.slice(0, 200) } }
                        : {}),
                    });
                  } catch {
                    setFileError(
                      tr(
                        "Choose a PDF or image (JPG, PNG, WebP) up to 20 MB.",
                        "Elige un PDF o imagen (JPG, PNG, WebP) de hasta 20 MB.",
                      ),
                    );
                    e.target.value = "";
                  }
                }}
              />
            </label>
            <p className="business-members-help">
              {tr(
                "PDF, JPG, PNG or WebP · maximum 20 MB. File replacement and detail changes are saved separately.",
                "PDF, JPG, PNG o WebP · máximo 20 MB. El reemplazo del archivo y los detalles se guardan por separado.",
              )}
            </p>
            {m.draft?.file && (
              <p>
                {m.draft.file.name}{" "}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    m.patch({ file: undefined });
                    setFileInputKey((key) => key + 1);
                    setFileError("");
                  }}
                >
                  {tr("Remove selection", "Retirar selección")}
                </Button>
              </p>
            )}
            <div className="business-management-actions">
              <Button
                type="submit"
                disabled={v.mode === "new" ? !m.draft?.file : !!m.draft?.file}
              >
                {tr("Save", "Guardar")}
              </Button>
              <Button variant="secondary" type="button" onClick={close}>
                {tr("Close", "Cerrar")}
              </Button>
              {selected && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={fileLoading}
                    onClick={() => void openFile(selected)}
                  >
                    {tr("Preview / download", "Vista previa / descargar")}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!m.draft?.file}
                    onClick={() => {
                      if (
                        !m.draft?.file ||
                        !confirm(
                          tr(
                            "Replace the stored file?",
                            "¿Reemplazar el archivo guardado?",
                          ),
                        )
                      )
                        return;
                      void m.run(
                        async (signal) => {
                          const form = new FormData();
                          form.append("file", m.draft!.file!);
                          parsePrivateDocument(
                            await api.request(
                              `${m.base}/private-documents/${encodeURIComponent(v.id)}/file`,
                              { method: "PATCH", body: form, signal },
                            ),
                            m.groupId,
                            v.id,
                          );
                          resetPreview();
                          setFileInputKey((key) => key + 1);
                          m.patch({ file: undefined });
                        },
                        true,
                        tr(
                          "File replaced. Save any pending detail changes separately.",
                          "Archivo reemplazado. Guarda los cambios pendientes en los detalles por separado.",
                        ),
                      );
                    }}
                  >
                    {tr("Replace file", "Reemplazar archivo")}
                  </Button>
                  <Button
                    variant="secondary"
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          tr(
                            "Permanently delete this document?",
                            "¿Eliminar este documento permanentemente?",
                          ),
                        )
                      )
                        void m.run(
                          async (signal) => {
                            await api.request(
                              `${m.base}/private-documents/${encodeURIComponent(v.id)}`,
                              {
                                method: "DELETE",
                                signal,
                                responseType: "none",
                              },
                            );
                            resetPreview();
                            m.patch({ values: {}, file: undefined });
                          },
                          false,
                          tr("Document deleted.", "Documento eliminado."),
                        );
                    }}
                  >
                    {tr("Delete", "Eliminar")}
                  </Button>
                </>
              )}
            </div>
          </fieldset>
        </form>
      )}
      {fileLoading && (
        <p role="status">{tr("Loading file…", "Cargando archivo…")}</p>
      )}
      {fileError && <p role="alert">{fileError}</p>}
      {preview && (
        <div className="business-document-preview">
          <Button type="button" variant="ghost" onClick={resetPreview}>
            {tr("Close preview", "Cerrar vista previa")}
          </Button>
          {preview.type === "application/pdf" ? (
            <iframe
              title={tr("Document preview", "Vista previa del documento")}
              src={preview.url}
            />
          ) : preview.type.startsWith("image/") ? (
            <img src={preview.url} alt={preview.title} />
          ) : (
            <p>
              {tr(
                "Preview is unavailable for this file. You can download it below.",
                "La vista previa no está disponible para este archivo. Puedes descargarlo abajo.",
              )}
            </p>
          )}
          <a href={preview.url} download={preview.fileName}>
            {tr("Download file", "Descargar archivo")}
          </a>
        </div>
      )}
      {query.isPending ? (
        <State>{t("loading")}</State>
      ) : query.isError ? (
        <State error>
          {t("error")}
          <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
        </State>
      ) : (
        <>
          <div className="table-scroll">
            <DataTable>
              <thead>
                <tr>
                  {[
                    tr("Document", "Documento"),
                    tr("Category", "Categoría"),
                    tr("Status", "Estado"),
                    tr("Expiry date", "Fecha de vencimiento"),
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered
                  .slice((shownPage - 1) * 25, shownPage * 25)
                  .map((d) => (
                    <tr key={entityId(d)}>
                      <td>
                        <button
                          className="text-action"
                          onClick={() => start(d)}
                        >
                          {d.title || d.fileName}
                        </button>
                        <small>{d.fileName}</small>
                      </td>
                      <td>{label(categories, d.category)}</td>
                      <td>{label(documentStatuses, d.status)}</td>
                      <td>{d.expiryDate?.slice(0, 10) || "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </DataTable>
            {!filtered.length && (
              <State>
                {search || category || status
                  ? tr(
                      "No documents match these filters. Clear the filters to see all documents.",
                      "No hay documentos con estos filtros. Limpia los filtros para ver todos.",
                    )
                  : tr(
                      "No business documents yet. Upload a contract, insurance policy or other company file to get started.",
                      "Todavía no hay documentos de empresa. Sube un contrato, póliza u otro archivo para empezar.",
                    )}
              </State>
            )}
          </div>
          <div className="pagination">
            <span>
              {filtered.length} {tr("documents", "documentos")}
            </span>
            <Button
              variant="secondary"
              disabled={shownPage === 1}
              onClick={() => setPage(shownPage - 1)}
            >
              {tr("Previous", "Anterior")}
            </Button>
            <span>
              {shownPage} / {Math.max(1, Math.ceil(filtered.length / 25))}
            </span>
            <Button
              variant="secondary"
              disabled={shownPage * 25 >= filtered.length}
              onClick={() => setPage(shownPage + 1)}
            >
              {tr("Next", "Siguiente")}
            </Button>
          </div>
        </>
      )}
    </TableWorkspaceLayout>
  );
}

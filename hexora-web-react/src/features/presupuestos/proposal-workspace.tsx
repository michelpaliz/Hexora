import { confirmMessage } from "@/components/confirmation";
import { ProposalClientPicker } from "./proposal-client-picker";
import { ProposalQuickPreview } from "./proposal-quick-preview";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import { HexoraChatComposer } from "@/components/chat/hexora-chat-composer";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { HexoraPdfViewer } from "@/components/hexora-pdf-viewer";
import { useProposal } from "./use-proposal";
import { ProposalContentFields } from "./proposal-content-fields";
import { ProposalTemplateBrowser } from "./proposal-template-browser";
import { Help } from "@/components/ui/tooltip";
import { LayoutTemplate, Plus } from "lucide-react";
import {
  proposalContentSchema,
  proposalPayload,
  parseTemplates,
  parseDocumentContent,
  type ProposalContent,
} from "./template-contracts";
import { parseVariables } from "./variable-contracts";
import "./proposals.css";
const blank = proposalContentSchema.parse({ variables: { CLIENTE: "" } });
export default function ProposalWorkspace({
  templates = false,
}: {
  templates?: boolean;
}) {
  const [panel, setPanel] = useState<"base" | "data" | "sections" | "images">(
    "base",
  );
  const [mobileView, setMobileView] = useState<"editor" | "preview">("editor");
  const [browsing, setBrowsing] = useState(false);
  const key = templates ? "proposalTemplates" : "createProposal";
  const w = useProposal(key);
  const values = w.draft?.values || {};
  const id = values.id || "";
  const [pdf, setPdf] = useState<string>(),
    [previewing, setPreviewing] = useState(false);
  const alive = useRef(true);
  const previewRequest = useRef<AbortController | null>(null);
  const aiRequest = useRef<AbortController | null>(null);
  useEffect(() => () => {
    if (aiRequest.current) {
      aiRequest.current.abort();
      aiRequest.current = null;
      if (useWorkspace.getState().scope === w.scope)
        useWorkspace.getState().setIncomeDraft(key, { busy: false });
    }
  }, [w.scope, key, id]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      previewRequest.current?.abort();
    };
  }, []);
  useEffect(
    () => () => {
      if (pdf) URL.revokeObjectURL(pdf);
    },
    [pdf],
  );
  useEffect(() => {
    setPdf(undefined);
    previewRequest.current?.abort();
    previewRequest.current = null;
    setPreviewing(false);
  }, [id, values.content, w.scope]);
  const library = useQuery({
    queryKey: ["business", w.scope, "proposal-templates"],
    enabled: w.canRead,
    queryFn: async ({ signal }) =>
      parseTemplates(
        await api.request(
          `/presupuestos/templates/group/${encodeURIComponent(w.groupId)}`,
          { signal },
        ),
        w.groupId,
      ),
  });
  const defaults = useQuery({
    queryKey: ["business", w.scope, "proposal-defaults"],
    enabled: w.canRead,
    queryFn: async ({ signal }) =>
      z
        .object({
          templates: z.array(
            proposalContentSchema.and(z.object({ key: z.string() })),
          ),
        })
        .parse(
          await api.request("/presupuestos/templates/defaults", { signal }),
        ).templates,
  });
  const document = useQuery({
    queryKey: ["business", w.scope, "proposal-content", id],
    enabled: !templates && !!id && w.canRead,
    queryFn: async ({ signal }) =>
      parseDocumentContent(
        await api.request(
          `/presupuestos/${encodeURIComponent(id)}/template-content`,
          { signal },
        ),
        w.groupId,
        id,
      ),
  });
  const saved = templates
    ? library.data?.find((t) => t.id === id)?.content
    : document.data?.content;
  const content: ProposalContent = values.content
    ? {
        ...proposalContentSchema.parse(JSON.parse(values.content)),
        ...(saved?.variableFields
          ? { variableFields: saved.variableFields }
          : {}),
      }
    : saved || blank;
  const status = templates
    ? "template"
    : document.data?.status || values.status || "draft";
  const ready = templates ? !id || !!saved : !id || document.isSuccess;
  const disabled = !w.allowed || w.blocked || !ready || status === "void";
  const edit = (next: ProposalContent) =>
    w.patch({
      values: { ...values, content: JSON.stringify(next) },
      dirty: true,
      message: "",
    });
  const choose = async (
    next: ProposalContent,
    selectedId = "",
    sourceTemplateId = "",
    preset = "",
  ) => {
    if (w.blocked || (w.draft?.dirty && !(await confirmMessage(w.t("docLeave"), "discard")))) return false;
    w.patch({
      values: {
        id: selectedId,
        content: JSON.stringify(next),
        sourceTemplateId,
        preset,
      },
      dirty: !selectedId,
      message: "",
      uncertain: false,
    });
    return true;
  };
  async function save() {
    if (disabled) return;
    if (
      !templates &&
      !id &&
      Object.prototype.hasOwnProperty.call(
        content.variables,
        "SERVICIO_MANTENIMIENTO",
      ) &&
      !String(content.variables.SERVICIO_MANTENIMIENTO || "").trim()
    ) {
      setPanel("data");
      setMobileView("editor");
      w.patch({
        message: w.tr(
          "Selecciona el tipo de servicio.",
          "Select a service type.",
        ),
      });
      return;
    }
    if (
      !content.name.trim() ||
      !content.title.trim() ||
      (status === "issued" && !values.reason?.trim())
    ) {
      w.patch({
        message: w.tr(
          "Completa nombre, título y motivo de modificación si está emitido.",
          "Complete name, title and the change reason for issued documents.",
        ),
      });
      return;
    }
    await w.mutate(
      async () => {
        const path = templates
          ? `/presupuestos/templates${id ? `/${encodeURIComponent(id)}` : ""}`
          : id
            ? `/presupuestos/${encodeURIComponent(id)}/template-content`
            : "/presupuestos/documents";
        const body = {
          ...proposalPayload(content),
          ...(!id ? { groupId: w.groupId } : {}),
          ...(!templates && !id && values.clientId
            ? { clientId: values.clientId }
            : {}),
          ...(!templates && values.sourceTemplateId
            ? { templateId: values.sourceTemplateId }
            : {}),
          ...(status === "issued" ? { reason: values.reason.trim() } : {}),
        };
        const result = await api.request<Record<string, unknown>>(path, {
          method: id ? "PATCH" : "POST",
          body,
        });
        let savedId: string;
        let savedContent: ProposalContent;
        if (templates) {
          const [record] = parseTemplates({ templates: [result] }, w.groupId);
          savedId = record.id;
          savedContent = record.content;
        } else {
          const raw = z
            .object({
              id: z.string().optional(),
              _id: z.string().optional(),
              groupId: z.string(),
              status: z.string(),
              proposalTemplate: proposalContentSchema,
            })
            .parse(result.presupuesto || result);
          if (raw.groupId !== w.groupId || !(raw.id || raw._id))
            throw new Error("Proposal scope mismatch");
          savedId = (raw.id || raw._id)!;
          savedContent = raw.proposalTemplate;
        }
        if (id && id !== savedId) throw new Error("Proposal identity mismatch");
        w.patch({
          values: {
            ...values,
            id: savedId,
            content: JSON.stringify(savedContent),
            reason: "",
          },
        });
      },
      w.tr("¿Guardar los cambios?", "Save these changes?"),
    );
  }
  const previewSnapshot = useRef("");
  previewSnapshot.current = `${w.scope}:${id}:${JSON.stringify(proposalPayload(content))}`;
  async function preview(download = false) {
    const snapshot = previewSnapshot.current;
    if (previewRequest.current || previewing || !ready || w.blocked) return;
    const controller = new AbortController();
    previewRequest.current = controller;
    setPreviewing(true);
    w.patch({ message: "" });
    try {
      const blob = await api.request<Blob>(
        "/presupuestos/templates/pdf/preview",
        {
          method: "POST",
          body: { groupId: w.groupId, template: proposalPayload(content) },
          blob: true,
          signal: controller.signal,
        },
      );
      if (
        !controller.signal.aborted &&
        alive.current &&
        useWorkspace.getState().scope === w.scope &&
        previewSnapshot.current === snapshot
      ) {
        const url = URL.createObjectURL(blob);
        setPdf(url);
        setMobileView("preview");
        if (download) {
          const link = window.document.createElement("a");
          link.href = url;
          link.download = templates
            ? "template-preview.pdf"
            : "proposal-preview.pdf";
          link.click();
        }
      }
    } catch {
      if (
        !controller.signal.aborted &&
        alive.current &&
        previewSnapshot.current === snapshot
      )
        w.patch({ message: w.t("error") });
    } finally {
      if (previewRequest.current === controller) {
        previewRequest.current = null;
        if (alive.current) setPreviewing(false);
      }
    }
  }
  async function issue() {
    if (disabled || !id || w.draft?.dirty || status !== "draft") return;
    let unresolved: string[];
    try {
      unresolved = parseVariables(
        await api.request(
          `/presupuestos/${encodeURIComponent(id)}/template-variables`,
        ),
        id,
      ).unresolvedKeys;
    } catch {
      w.patch({ message: w.t("error") });
      return;
    }
    if (!alive.current || useWorkspace.getState().scope !== w.scope) return;
    const keys = unresolved.map((key) => `[${key}]`).join(", ");
    await w.mutate(
      async () => {
        const current = z
          .object({ groupId: z.string(), status: z.string() })
          .parse(await api.request(`/presupuestos/${encodeURIComponent(id)}`));
        if (current.groupId !== w.groupId || current.status !== "draft")
          throw new Error("Document changed");
        const result = z
          .object({
            id: z.string().optional(),
            _id: z.string().optional(),
            groupId: z.string(),
            status: z.literal("issued"),
          })
          .parse(
            await api.request(`/presupuestos/${encodeURIComponent(id)}/issue`, {
              method: "POST",
            }),
          );
        if (result.groupId !== w.groupId || (result.id || result._id) !== id)
          throw new Error("Issue scope mismatch");
        w.patch({ values: { ...values, status: "issued" } });
      },
      w.tr(
        "¿Emitir esta propuesta? Se asignará la numeración del servidor.",
        "Issue this proposal? The server will assign its number.",
      ) +
        (keys
          ? w.tr(
              `\n\nAtención: siguen sin valor ${keys}. Aparecerán entre corchetes en el PDF.`,
              `\n\nWarning: ${keys} still have no value. They will appear in brackets in the PDF.`,
            )
          : ""),
    );
  }
  async function ai() {
    if (!templates || disabled || aiRequest.current || !values.aiInput?.trim()) return;
    const controller = new AbortController();
    aiRequest.current = controller;
    w.patch({ busy: true, message: "" });
    try {
      const history = values.aiHistory
        ? z
            .array(z.object({ role: z.string(), text: z.string() }))
            .parse(JSON.parse(values.aiHistory))
        : [];
      const result = z
        .object({
          reply: z.string(),
          outOfScope: z.boolean().optional(),
          draftTemplate: proposalContentSchema,
        })
        .parse(
          await api.request("/presupuestos/templates/ai-chat", {
            signal: controller.signal,
            method: "POST",
            body: {
              groupId: w.groupId,
              message: values.aiInput,
              currentTemplate: proposalPayload(content),
              history,
              locale: w.locale,
            },
          }),
        );
      if (controller.signal.aborted || !alive.current) return;
      w.patch({
        busy: false,
        values: {
          ...values,
          aiInput: "",
          aiHistory: JSON.stringify([
            ...history,
            { role: "user", text: values.aiInput },
            { role: "assistant", text: result.reply },
          ]),
          aiReply: result.reply,
          aiBase: JSON.stringify(proposalPayload(content)),
          aiProposal: result.outOfScope
            ? ""
            : JSON.stringify(result.draftTemplate),
        },
      });
    } catch {
      if (!controller.signal.aborted && alive.current)
        w.patch({ busy: false, message: w.t("error") });
    } finally {
      if (aiRequest.current === controller) aiRequest.current = null;
    }
  }
  const toolbar = (
    <div className="proposal-toolbar">
      <label>
        {w.tr(
          templates ? "Plantilla" : "Partir de una plantilla",
          templates ? "Template" : "Start from a template",
        )}
        <select
          disabled={w.blocked || (!templates && !!id)}
          value={templates ? id : values.sourceTemplateId || ""}
          onChange={(e) => {
            const selected = library.data?.find((v) => v.id === e.target.value);
            if (selected)
              return choose(
                selected.content,
                templates ? selected.id : "",
                templates ? "" : selected.id,
              );
            else choose(blank);
          }}
        >
          <option value="">
            {values.preset ? content.name : w.tr("En blanco", "Blank")}
          </option>
          {library.data?.map((v) => (
            <option key={v.id} value={v.id}>
              {v.content.name}
            </option>
          ))}
        </select>
      </label>
      <div className="proposal-toolbar-actions">
        <Button
          variant="secondary"
          disabled={!library.data?.length && !defaults.data?.length}
          aria-haspopup="dialog"
          onClick={() => setBrowsing(true)}
        >
          <LayoutTemplate size={16} aria-hidden="true" />
          {w.tr("Explorar plantillas", "Browse templates")}
        </Button>
        {w.allowed && (
          <Help
            label={w.tr(
              templates
                ? "Empezar una plantilla en blanco"
                : "Empezar una propuesta en blanco",
              templates ? "Start a blank template" : "Start a blank proposal",
            )}
          >
            <Button
              variant="ghost"
              disabled={w.blocked}
              onClick={() => choose(blank)}
            >
              <Plus size={16} aria-hidden="true" />
              {w.tr(
                templates ? "Nueva plantilla" : "Nueva propuesta",
                templates ? "New template" : "New proposal",
              )}
            </Button>
          </Help>
        )}
      </div>
      {browsing && (
        <ProposalTemplateBrowser
          library={library.data ?? []}
          recommended={defaults.data ?? []}
          businessName={w.business.name}
          libraryDisabled={!templates && !!id}
          disabled={disabled}
          selectedId={
            values.preset || (templates ? id : values.sourceTemplateId || "")
          }
          onSelectLibrary={(templateId) => {
            const selected = library.data?.find((v) => v.id === templateId);
            if (selected)
              return choose(
                selected.content,
                templates ? selected.id : "",
                templates ? "" : selected.id,
              );
            return false;
          }}
          onSelectRecommended={(key) => {
            const selected = defaults.data?.find((v) => v.key === key);
            return selected ? choose(selected, "", "", selected.key) : false;
          }}
          onClose={() => setBrowsing(false)}
        />
      )}
    </div>
  );
  if (!w.canRead) return <State>{w.t("denied")}</State>;
  return (
    <section
      className="workspace-fill proposal-workspace template-workspace"
      data-mobile-view={mobileView}
    >
      <h1 className="sr-only">
        {w.tr(
          templates ? "Plantillas" : "Propuesta",
          templates ? "Templates" : "Proposal",
        )}
      </h1>
      {
        <>
          <header className="template-workspace-heading">
            <h2>
              {w.tr(
                templates ? "Plantilla PDF" : "Presupuesto PDF",
                templates ? "PDF template" : "Proposal PDF",
              )}
            </h2>
            <span>
              {content.name || w.tr("Sin título", "Untitled")}
            </span>
            <small>
              {content.sections.length} {w.tr("secciones", "sections")}
            </small>
          </header>
          <div
            className="template-mobile-switch"
            role="group"
            aria-label={w.tr("Vista del espacio de trabajo", "Workspace view")}
          >
            <Button
              variant="ghost"
              aria-pressed={mobileView === "editor"}
              onClick={() => setMobileView("editor")}
            >
              {w.tr("Editor", "Editor")}
            </Button>
            <Button
              variant="ghost"
              aria-pressed={mobileView === "preview"}
              onClick={() => setMobileView("preview")}
            >
              {w.tr("Vista previa", "Preview")}
            </Button>
          </div>
        </>
      }
      {defaults.isError && (
        <State error>
          {w.t("error")}
          <Button onClick={() => void defaults.refetch()}>
            {w.t("retry")}
          </Button>
        </State>
      )}
      {library.isError && (
        <State error>
          {w.t("error")}
          <Button onClick={() => void library.refetch()}>{w.t("retry")}</Button>
        </State>
      )}
      {w.draft?.message && <p role="status">{w.draft.message}</p>}
      {!templates && id && document.isError ? (
        <State error>
          {w.t("error")}
          <Button onClick={() => void document.refetch()}>
            {w.t("retry")}
          </Button>
        </State>
      ) : !ready ? (
        <State>{w.t("loading")}</State>
      ) : (
        <div className="proposal-content-layout has-preview">
          <div className="proposal-editor-pane">
            {
              <>
                <div
                  className="section-tabs template-editor-tabs"
                  role="tablist"
                  aria-label={w.tr(
                    templates ? "Editar plantilla" : "Editar propuesta",
                    templates ? "Edit template" : "Edit proposal",
                  )}
                >
                  {(["base", "data", "sections", "images"] as const).map(
                    (tab, index, tabs) => (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        id={`template-tab-${tab}`}
                        aria-controls="template-editor-panel"
                        aria-selected={panel === tab}
                        aria-pressed={panel === tab}
                        tabIndex={panel === tab ? 0 : -1}
                        onClick={() => setPanel(tab)}
                        onKeyDown={(event) => {
                          if (
                            ![
                              "ArrowLeft",
                              "ArrowRight",
                              "Home",
                              "End",
                            ].includes(event.key)
                          )
                            return;
                          event.preventDefault();
                          const next =
                            event.key === "Home"
                              ? tabs[0]
                              : event.key === "End"
                                ? tabs[3]
                                : tabs[
                                    (index +
                                      (event.key === "ArrowLeft" ? 3 : 1)) %
                                      4
                                  ];
                          setPanel(next);
                          window.document
                            .getElementById(`template-tab-${next}`)
                            ?.focus();
                        }}
                      >
                        {
                          [
                            w.tr("Plantilla base", "Base template"),
                            w.tr("Datos", "Data"),
                            w.tr("Secciones", "Sections"),
                            w.tr("Imágenes", "Images"),
                          ][index]
                        }
                      </button>
                    ),
                  )}
                </div>
                <div hidden={panel !== "base"}>
                  {toolbar}
                </div>
              </>
            }
            {status === "issued" && (
              <label>
                {w.tr("Motivo de modificación", "Reason for change")}
                <input
                  disabled={disabled}
                  value={values.reason || ""}
                  onChange={(e) =>
                    w.patch({
                      values: { ...values, reason: e.target.value },
                      dirty: true,
                    })
                  }
                />
              </label>
            )}
            <div
              id="template-editor-panel"
              role="tabpanel"
              aria-labelledby={`template-tab-${panel}`}
              tabIndex={0}
            >
              {!templates && panel === "data" && (
                <ProposalClientPicker
                  groupId={w.groupId}
                  scope={w.scope}
                  disabled={disabled || !!id}
                  selectedId={values.clientId || ""}
                  name={String(content.variables.CLIENTE || "")}
                  onSelect={(clientId, name) =>
                    w.patch({
                      values: {
                        ...values,
                        clientId,
                        content: JSON.stringify({
                          ...content,
                          variables: { ...content.variables, CLIENTE: name },
                        }),
                      },
                      dirty: true,
                      message: "",
                    })
                  }
                />
              )}
              {!templates && panel === "data" && <label>{w.tr("Nombre del presupuesto", "Proposal name")}<input disabled={disabled} value={content.name} onChange={e => edit({...content,name:e.target.value})}/></label>}
            <ProposalContentFields
                panel={panel}
                clientManaged={!templates && !id}
                content={content}
                onChange={edit}
                disabled={disabled}
                configExtra={
                  templates && (
                    <label className="proposal-checkbox">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={content.isDefault === true}
                        onChange={(e) =>
                          edit({ ...content, isDefault: e.target.checked })
                        }
                      />
                      {w.tr("Plantilla predeterminada", "Default template")}
                    </label>
                  )
                }
              />
            </div>
            {templates && panel === "base" && id && w.allowed && (
              <Button
                variant="ghost"
                disabled={w.blocked}
                onClick={() =>
                  void w.mutate(
                    async () => {
                      await api.request(
                        `/presupuestos/templates/${encodeURIComponent(id)}`,
                        { method: "DELETE", responseType: "none" },
                      );
                      w.patch({ values: {}, dirty: false });
                    },
                    w.tr("¿Eliminar esta plantilla?", "Delete this template?"),
                  )
                }
              >
                {w.tr("Eliminar plantilla", "Delete template")}
              </Button>
            )}
            {templates && w.allowed && (
              <details className="proposal-ai">
                <summary>
                  {w.tr("Diseñar plantilla con IA", "Design template with AI")}
                </summary>
                {values.aiReply && (
                  <p className="proposal-prose">{values.aiReply}</p>
                )}
                <HexoraChatComposer
                  value={values.aiInput || ""}
                  onChange={(aiInput) => w.patch({ values: { ...values, aiInput }, dirty: true })}
                  onSend={() => void ai()}
                  disabled={disabled}
                  label={w.tr("Describe la plantilla que necesitas…", "Describe the template you need…")}
                  sendLabel={w.tr("Enviar", "Send")}
                  voice
                  voiceContext={`${w.scope}:${key}:${id}:${values.preset || ""}`}
                />
                {values.aiProposal && (
                  <div className="proposal-ai-review">
                    <strong>
                      {w.tr(
                        "Propuesta pendiente de aplicar",
                        "Proposal pending application",
                      )}
                    </strong>
                    <ProposalContentFields
                      content={proposalContentSchema.parse(
                        JSON.parse(values.aiProposal),
                      )}
                      onChange={() => {}}
                      disabled={true}
                    />
                    <Button
                      disabled={disabled}
                      onClick={async () => {
                        const next = proposalContentSchema.parse(
                          JSON.parse(values.aiProposal),
                        );
                        if (
                          (await confirmMessage(w.tr(
                              values.aiBase !== JSON.stringify(proposalPayload(content))
                                ? "Has editado la plantilla desde esta propuesta. ¿Reemplazar esos cambios por la propuesta de IA? Aún no se guardará."
                                : "¿Aplicar al borrador? Aún no se guardará.",
                              values.aiBase !== JSON.stringify(proposalPayload(content))
                                ? "You edited the template since this proposal. Replace those changes with the AI proposal? It will not be saved yet."
                                : "Apply to the draft? It will not be saved yet.",
                            ), "apply"))
                        )
                          w.patch({
                            values: {
                              ...values,
                              content: JSON.stringify(next),
                              aiProposal: "",
                            },
                            dirty: true,
                          });
                      }}
                    >
                      {w.tr("Aplicar al borrador", "Apply to draft")}
                    </Button>
                  </div>
                )}
              </details>
            )}
          </div>
          {
            <aside
              className="template-preview-pane"
              aria-label={w.tr("Vista previa de plantilla", "Template preview")}
            >
              <header>
                <div>
                  <h2>
                    {w.tr(
                      pdf ? "PDF exacto" : "Vista previa rápida",
                      pdf ? "Exact PDF" : "Quick preview",
                    )}
                  </h2>
                  <p>
                    {w.tr(
                      "La vista rápida es aproximada. El PDF exacto usa el borrador actual sin guardarlo.",
                      "Quick preview is approximate. Exact PDF uses the current draft without saving it.",
                    )}
                  </p>
                </div>
                <div className="actions">
                  <Button
                    variant="secondary"
                    disabled={previewing || w.blocked || !ready}
                    onClick={() => void preview()}
                  >
                    {previewing
                      ? w.t("loading")
                      : w.tr("PDF exacto", "Exact PDF")}
                  </Button>
                  <Button
                    disabled={previewing || w.blocked || !ready}
                    onClick={() => void preview(true)}
                  >
                    {w.tr("Descargar PDF", "Download PDF")}
                  </Button>
                </div>
              </header>
              {pdf ? (
                <>
                  <Button variant="ghost" onClick={() => setPdf(undefined)}>
                    {w.tr("Volver a vista rápida", "Back to quick preview")}
                  </Button>
                  <HexoraPdfViewer
                    url={pdf}
                    filename={
                      templates
                        ? "template-preview.pdf"
                        : "proposal-preview.pdf"
                    }
                  />
                </>
              ) : (
                <ProposalQuickPreview
                  content={content}
                  businessName={w.business.name}
                />
              )}
            </aside>
          }
        </div>
      )}
      {
        <footer className="template-workspace-footer">
          <span role="status">
            {w.draft?.busy
              ? w.t("docSaving")
              : w.draft?.dirty
                ? w.tr("Cambios sin guardar", "Unsaved changes")
                : id
                  ? w.tr("Guardado", "Saved")
                  : w.tr("Borrador sin guardar", "Unsaved draft")}
          </span>
          <div className="actions">
            <Button
              variant="secondary"
              disabled={panel === "base"}
              onClick={() => {
                const tabs = ["base", "data", "sections", "images"] as const;
                setPanel(tabs[tabs.indexOf(panel) - 1]);
                setMobileView("editor");
              }}
            >
              {w.tr("Atrás", "Back")}
            </Button>
            {panel !== "images" && (
              <Button
                variant="secondary"
                onClick={() => {
                  const tabs = ["base", "data", "sections", "images"] as const;
                  setPanel(tabs[tabs.indexOf(panel) + 1]);
                  setMobileView("editor");
                }}
              >
                {panel === "base"
                  ? w.tr("Continuar a datos", "Continue to data")
                  : panel === "data"
                    ? w.tr("Continuar a secciones", "Continue to sections")
                    : w.tr("Continuar a imágenes", "Continue to images")}
              </Button>
            )}
            {w.allowed && (
              <Button disabled={disabled} onClick={() => void save()}>
                {w.t("save")}
              </Button>
            )}
            {!templates && id && status === "draft" && w.allowed && (
              <Button
                disabled={disabled || !!w.draft?.dirty}
                onClick={() => void issue()}
              >
                {w.tr("Emitir", "Issue")}
              </Button>
            )}
          </div>
        </footer>
      }
    </section>
  );
}

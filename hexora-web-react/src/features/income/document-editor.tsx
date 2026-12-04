import { IssuedInvoiceBilling } from "./issued-invoice-billing";
import { documentSnapshot } from "./document-save-state";
import { DocumentSaveStatus } from "./document-save-status";
import { confirmMessage, confirmAction } from "@/components/confirmation";
import { toast } from "@/components/toast/toast";
import { WorkflowStepper } from "@/components/workflow-stepper";
import { Pencil, Sparkles, Code, Save } from "lucide-react";
import { ResponsiveStepper } from "@/components/mobile-navigation";
import { DocumentReviewLayout, DocumentReviewSummary, DocumentFinancialSummary, DocumentReviewFooter } from "./document-review";
import { InvoiceSavedPreview } from "./invoice-saved-preview";
import { InvoiceJson, invoiceJson, applyInvoiceJson } from "./invoice-json";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession, flutterUrl } from "@/app/session";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { parseClients, clientSchema } from "@/features/clients/contracts";
import { formatMoney } from "@/features/invoices/summary";
import { Button } from "@/components/ui/button";
import { EditingSurface, State } from "@/components/surfaces";
import { InvoiceClientContext } from "./invoice-client-context";
import { InvoiceAiChat } from "./invoice-ai-chat";
import { InvoiceLines } from "./invoice-lines";
import { InvoiceAmountSummary } from "./invoice-amount-summary";
import { InvoiceDates } from "./invoice-dates";
import {
  documentRoutes,
  documentPayload,
  documentId,
  documentNumber,
  documentClient,
  documentRevision,
  parseDocument,
  newForm,
  formFromDocument,
  supportedDocument,
  editableLine,
  newLine,
  savePath,
  validInvoiceTerms,
  type DocumentKind,
  type DocumentForm,
  type EditorState,
} from "./document-contracts";

export default function DocumentEditor({ kind }: { kind: DocumentKind }) {
  const { business, canWriteDocuments } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const state = useWorkspace((s) => s.documentEditors[kind]);
  const paymentLocked = useWorkspace(s => { const p = s.incomeDrafts[`invoicePayment:${s.documentEditors.invoice?.id || ""}`]; return kind === "invoice" && !!p?.busy; });
  const paymentUncertain = useWorkspace(s => kind === "invoice" && !!s.incomeDrafts[`invoicePayment:${s.documentEditors.invoice?.id || ""}`]?.uncertain);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    stepHeading.current?.focus();
  }, [state?.wizardStep]);
  const [search, setSearch] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [expandAiLines, setExpandAiLines] = useState(false);
  const aiBusyRef = useRef(false);
  const onAiBusyChange = useCallback((value: boolean) => { aiBusyRef.current = value; setAiBusy(value); }, []);
  const [clientMode, setClientMode] = useState<"search" | "select">("select");
  const clientQuery = clientMode === "search" ? search : "";
  const clientResults = useRef<HTMLDivElement>(null);
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(0);
  const route = documentRoutes[kind];
  const update = (next: EditorState) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setDocumentEditor(kind, next);
  };
  useEffect(() => {
    if (!state?.id && !state?.form) update({ ...state, form: newForm(kind), lineMode: state?.lineMode ?? (kind === "invoice" ? "ai" : "manual") });
  }, [state?.id, state?.form, kind]);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(clientQuery.trim());
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [clientQuery]);
  const detail = useQuery({
    queryKey: ["business", scope, "document-editor", kind, state?.id],
    enabled: canWriteDocuments && !!state?.id && !state.form,
    queryFn: async ({ signal }) =>
      parseDocument(
        await api.request(`${route.api}/${encodeURIComponent(state!.id!)}`, {
          signal,
        }),
        groupId,
        state!.id,
      ),
    staleTime: 0,
  });
  useEffect(() => {
    if (
      detail.data &&
      !detail.isFetching &&
      state?.id &&
      !state.form &&
      supportedDocument(detail.data, kind)
    )
      update({ ...state, form: formFromDocument(detail.data, kind) });
  }, [detail.data, detail.isFetching, state?.id, state?.form, kind]);
  const clients = useQuery({
    queryKey: ["business", scope, "document-clients", debounced, page],
    enabled: canWriteDocuments && !!state?.form && (!state.form.source || (kind === "invoice" && state.form.source.status === "issued")),
    queryFn: async ({ signal }) =>
      parseClients(
        await api.request(
          `/clients?${new URLSearchParams({ groupId, q: debounced, limit: "51", skip: String(page * 50) })}`,
          { signal },
        ),
        groupId,
      ),
  });
  const source = state?.form?.source;
  const selectedClientId = state?.form?.clientId;
  const searching = clientQuery.trim() !== debounced;
  const client = useQuery({
    queryKey: [
      "business",
      scope,
      source ? "document-client" : "wizard-client",
      selectedClientId,
    ],
    placeholderData: clients.data?.find(
      (value) => value.id === selectedClientId,
    ),
    enabled:
      canWriteDocuments &&
      !!selectedClientId &&
      (!source || documentClient(source) === selectedClientId || selectedClientId !== source.clientId),
    queryFn: async ({ signal }) => {
      const value = clientSchema.parse(
        await api.request(`/clients/${encodeURIComponent(selectedClientId!)}`, {
          signal,
        }),
      );
      if (value.groupId !== groupId || value.id !== selectedClientId)
        throw new Error("Client scope mismatch");
      return value;
    },
  });
  if (!canWriteDocuments) return <State>{t("denied")}</State>;
  if (state?.id && !state.form && detail.isError)
    return (
      <State error>
        {t("error")}
        <Button onClick={() => void detail.refetch()}>{t("retry")}</Button>
      </State>
    );
  if (
    state?.id &&
    detail.data &&
    !state.form &&
    !supportedDocument(detail.data, kind)
  )
    return (
      <State>
        {t("docAdvanced")}
        <a href={flutterUrl}>{t("legacy")}</a>
      </State>
    );
  if (!state?.form) return <State>{t("loading")}</State>;
  const form = state.form;
  const change = (patch: Partial<DocumentForm>) => {
    const latest = useWorkspace.getState().documentEditors[kind];
    if (!latest?.form || latest.busy || latest.uncertain || useWorkspace.getState().scope !== scope) return;
    update({
      ...latest,
      form: {
        ...latest.form,
        ...patch,
        linesDirty: latest.form.linesDirty || patch.lines !== undefined,
      },
      dirty: true,
      saved: false,
      error: undefined,
    });
  };
  let valid = false;
  try {
    documentPayload(form, kind, groupId);
    valid = true;
  } catch {
    /* Inline hint below. */
  }
  // The change reason is entered at Review, but remains mandatory for saving.
  let contentValid = false;
  try {
    documentPayload({ ...form, reason: form.reason.trim() || "Review navigation" }, kind, groupId);
    contentValid = true;
  } catch { /* Keep invalid content in the editor. */ }
  const pendingAiProposal = !!state.invoiceChat?.proposal && !state.invoiceChat.applied;
  const lock = !!state.busy || !!state.uncertain || aiBusy || paymentLocked;
  const wizard = true;
  const issueLabel = kind === "invoice" ? (locale === "es" ? "Emitir factura" : "Issue invoice") : t("docIssue");
  const editorTitle = kind === "receipt" ? (state.id ? (locale === "es" ? "Editar recibo" : "Edit receipt") : t("createReceipt")) : kind === "quotation" ? (state.id ? (locale === "es" ? "Editar presupuesto" : "Edit quotation") : t("createQuotation")) : state.id ? (locale === "es" ? "Editar factura" : "Edit invoice") : t("createInvoice");
  const step = state.wizardStep ?? (state.id ? 2 : 0);
  const reviewing = wizard ? step === 3 : !!state.receiptReview;
  const steps = [
    t("client"),
    t("detailDates"),
    t("docLines"),
    t("documentReview"),
  ];
  const stepIds: (0 | 1 | 2 | 3)[] = [0, 1, 2, 3];
  const visibleStep = stepIds.indexOf(step as 0 | 1 | 2 | 3);
  const hasClient = !!form.clientId || !!(state.id && form.source);
  const move = (next: 0 | 1 | 2 | 3) => {
    const latest = useWorkspace.getState().documentEditors[kind];
    if (!latest || lock) return;
    if (kind === "invoice" && next === 3 && (!latest.id || latest.dirty) && latest.form?.source?.status !== "issued") {
      void save(false, false, true);
      return;
    }
    update({ ...latest, wizardStep: next });
  };
  const nextStep = () => move(stepIds[Math.min(visibleStep + 1, stepIds.length - 1)]);
  const previousStep = () => move(stepIds[Math.max(visibleStep - 1, 0)]);
  const canContinue = state.invoiceJson === undefined && (
    step === 0 ? hasClient : step === 1 ? validInvoiceTerms(form) : !pendingAiProposal && (contentValid || (!!state.id && !state.dirty)));

  async function leaveEditor() {
    const latest = useWorkspace.getState().documentEditors[kind];
    if (latest?.busy || aiBusyRef.current || paymentLocked) return;
    if ((latest?.dirty || latest?.uncertain) && !await confirmMessage(t("docLeave"), "discard")) return;
    if (useWorkspace.getState().scope === scope) void navigate(`/${route.list}`);
  }

  async function save(issue = false, prepareAi = false, reviewAfterSave = false, confirmedReview = false) {
    const current = useWorkspace.getState().documentEditors[kind];
    if (
      !current?.form ||
      current.busy ||
      current.uncertain ||
      aiBusyRef.current || paymentLocked || paymentUncertain ||
      !canWriteDocuments || current.invoiceJson !== undefined ||
      (!!current.invoiceChat?.proposal && !current.invoiceChat.applied)
    )
      return;
    if (issue && (!current.id || current.dirty)) return;
    if (!issue && current.id && !current.dirty) {
      if (reviewAfterSave) update({ ...current, wizardStep: 3 });
      return;
    }
    let payload: ReturnType<typeof documentPayload> | undefined;
    if (!issue) {
      try {
        payload = documentPayload(
          prepareAi && !current.id && current.form.lines.length === 1 && current.form.lines.every(line => editableLine(line, kind) && !line.description.trim() && line.quantity === "1" && line.price === "0" && line.unit === "unit" && !line.unitLabel && Object.keys(line.raw).every(key => ["type", "blockId"].includes(key))) ? { ...current.form, lines: [] } : current.form,
          kind,
          groupId,
          prepareAi && !current.id,
        );
      } catch {
        update({ ...current, error: t("docInvalid") });
        return;
      }
    }
    if (reviewAfterSave && !current.id && !confirmedReview) {
      await confirmAction({
        icon: Save,
        title: locale === "es" ? "Guardar borrador" : "Save draft",
        description: locale === "es" ? "Para visualizar el PDF, primero debes guardar el borrador de la factura." : "To view the PDF, first save the invoice draft.",
        information: locale === "es" ? "La factura no se emitirá ni se enviará al cliente." : "The invoice will not be issued or sent to the customer.",
        confirmLabel: locale === "es" ? "Guardar y continuar" : "Save and continue",
        onConfirm: async () => {
          await save(false, false, true, true);
          const latest = useWorkspace.getState().documentEditors[kind];
          if (useWorkspace.getState().scope !== scope) throw new Error(t("docSaveError"));
          if (!latest?.saved || latest.dirty || latest.uncertain) throw Object.assign(new Error(latest?.error || t("docSaveError")), {retryable: !latest?.uncertain});
        },
      });
      return;
    }
    if (!confirmedReview && (issue || !current.id || current.form.source?.status === "issued") && !await confirmAction({
      title: issue ? issueLabel : t("docSave"),
      description: t(issue ? "docIssueConfirm" : current.form.source?.status === "issued" ? "docIssuedConfirm" : "docSaveConfirm"),
      confirmLabel: issue ? issueLabel : (locale === "es" ? "Guardar cambios" : "Save changes"),
    })) return;
    // The question may outlive this editor or its business. Never save a stale snapshot.
    if (useWorkspace.getState().scope !== scope || useWorkspace.getState().documentEditors[kind] !== current) return;
    const feedback = toast.loading(locale === "es" ? "Guardando…" : "Saving…", {key: `document-save:${kind}`});
    update({ ...current, busy: true, error: undefined, saved: false });
    let savedId = current.id;
    let acknowledged = false;
    let attemptedWrite = false;
    try {
      if (current.id && current.form.source) {
        const fresh = parseDocument(
          await api.request(`${route.api}/${encodeURIComponent(current.id)}`),
          groupId,
          current.id,
        );
        if (documentRevision(fresh) !== documentRevision(current.form.source)) {
          update({
            ...current,
            busy: false,
            uncertain: true,
            error: t("docConflict"),
          });
          toast.update(feedback, {kind:"error", title:t("docConflict")});
          return;
        }
      }
      if (useWorkspace.getState().scope !== scope) return;
      attemptedWrite = true;
      const response = await api.request<Record<string, unknown>>(
        issue
          ? `${route.api}/${encodeURIComponent(current.id!)}/issue`
          : savePath(kind, current),
        {
          method: issue || !current.id ? "POST" : "PATCH",
          ...(!issue ? { body: payload } : {}),
        },
      );
      acknowledged = true;
      if (!savedId) {
        const doc = parseDocument(
          response?.invoice ??
            response?.receipt ??
            response?.presupuesto ??
            response,
          groupId,
        );
        savedId = documentId(doc);
      }
      // Reload the authoritative document, including totals and server-assigned numbering.
      const saved = parseDocument(
        await api.request(`${route.api}/${encodeURIComponent(savedId!)}`),
        groupId,
        savedId,
      );
      if (!supportedDocument(saved, kind))
        throw new Error("Unsupported saved document");
      const savedForm = { ...formFromDocument(saved, kind), ...(wizard ? { localDueDate: current.form.localDueDate } : {}) };
      update({
        lastSavedSnapshot: documentSnapshot(savedForm),
        lastSavedAt: new Date().toISOString(),
        id: savedId,
        receiptReview: current.receiptReview,
        lineMode: current.lineMode,
        invoiceChat: current.invoiceChat
          ? { ...current.invoiceChat, proposal: undefined, applied: false }
          : undefined,
        ...((wizard || kind === "receipt") && !issue
          ? { wizardStep: reviewAfterSave ? 3 as const : prepareAi ? 2 as const : current.id ? (current.wizardStep ?? 2) : 3 as const }
          : {}),
        form: savedForm,
        dirty: false,
        saved: true,
      });
      if (useWorkspace.getState().scope === scope) toast.update(feedback, {kind:"success", title: issue ? (locale === "es" ? "Documento emitido" : "Document issued") : current.form.source?.status === "issued" ? (locale === "es" ? "Cambios guardados" : "Changes saved") : (locale === "es" ? "Borrador guardado" : "Draft saved")});
      void cache.invalidateQueries({ queryKey: ["business", scope], predicate: query => query.queryKey[2] !== "document-edit-preview" });
    } catch (error) {
      // An interrupted POST may already have created a document. Never blindly repeat it.
      const uncertain =
        acknowledged ||
        (attemptedWrite &&
          !(
            error instanceof ApiError &&
            error.status >= 400 &&
            error.status < 500 &&
            error.status !== 408
          ));
      if (useWorkspace.getState().scope === scope) toast.update(feedback, {kind:"error", title:t(uncertain ? "docUncertain" : "docSaveError"), duration:null});
      update({
        ...current,
        id: savedId,
        busy: false,
        uncertain,
        error: uncertain
          ? t("docUncertain")
          : `${t("docSaveError")} ${error instanceof ApiError ? error.message : ""}`,
      });
    }
  }
  return (
    <section
      className={`workspace-fill document-editor ${reviewing ? "document-reviewing" : ""} ${wizard ? "invoice-wizard" : ""} ${kind !== "receipt" && wizard && step === 2 ? "invoice-lines-step" : ""}`}
    >
      {wizard && kind === "invoice" && <WorkflowStepper
        title={editorTitle + (form.source && documentNumber(form.source) ? ` · ${documentNumber(form.source)}` : "")}
        context={client.data?.name || clients.data?.find((c) => c.id === form.clientId)?.name || (form.source ? documentClient(form.source) : t("docChooseClient"))}
        current={visibleStep}
        steps={stepIds.map(index => ({ label: steps[index], disabled: lock || (index > step && (!hasClient || (index >= 2 && !validInvoiceTerms(form)) || (index === 3 && (pendingAiProposal || (!contentValid && (!state.id || state.dirty)) || state.invoiceJson !== undefined)))), onSelect: () => move(index as 0 | 1 | 2 | 3) }))}
        detail={{ step: 2, content: <><h2>{locale === "es" ? "Método de entrada" : "Input method"}</h2><div className="workflow-methods">
          {(["manual", "ai", "json"] as const).map(mode => {
            const Icon = mode === "manual" ? Pencil : mode === "ai" ? Sparkles : Code;
            return <Button key={mode} type="button" variant="ghost" aria-pressed={(state.lineMode || "manual") === mode} disabled={lock} onClick={() => update({ ...state, lineMode: mode })}><Icon size={16} aria-hidden="true" />{mode === "json" ? "JSON" : t(mode === "manual" ? "invoiceManual" : "invoiceAiMode")}</Button>;
          })}
        </div></> }}
        backLabel={t("docBack")} onBack={() => void leaveEditor()}
      />}
      {wizard && kind !== "invoice" && (
        <ResponsiveStepper current={visibleStep} total={stepIds.length} label={steps[step]}><nav className="invoice-steps" aria-label={editorTitle}>
          <h1>{editorTitle}{form.source && documentNumber(form.source) ? ` · ${documentNumber(form.source)}` : ""}</h1>
          <p>
            {client.data?.name ||
              clients.data?.find((c) => c.id === form.clientId)?.name ||
              (form.source ? documentClient(form.source) : t("docChooseClient"))}
          </p>
          <p>{visibleStep + 1} / {stepIds.length}</p>
          <progress value={visibleStep + 1} max={stepIds.length} aria-label={editorTitle} />
          {stepIds.map((index, displayIndex) => (
            <Fragment key={index}>
              <Button
                data-complete={index < step || undefined}
                type="button"
                variant="ghost"
                aria-current={step === index ? "step" : undefined}
                disabled={
                  lock ||
                  (index > step &&
                    (!hasClient ||
                      (index >= 2 && !validInvoiceTerms(form)) ||
                      (index === 3 && (pendingAiProposal || (!contentValid && (!state.id || state.dirty)) || state.invoiceJson !== undefined))))
                }
                onClick={() => move(index as 0 | 1 | 2 | 3)}
              >
                <span aria-hidden="true">{index < step ? "✓" : displayIndex + 1}</span>
                {steps[index]}
              </Button>
              {index === 2 && step === 2 && (
                <div className="invoice-line-modes">
                  {(["manual", "ai", "json"] as const).map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      variant="ghost"
                      aria-pressed={(state.lineMode || "manual") === mode}
                      disabled={lock}
                      onClick={() => update({ ...state, lineMode: mode })}
                    >
                      {mode === "json" ? "JSON" : t(mode === "manual" ? "invoiceManual" : "invoiceAiMode")}
                    </Button>
                  ))}
                </div>
              )}
            </Fragment>
          ))}
          <Button
            type="button"
            variant="ghost"
            onClick={() => void leaveEditor()}
          >
            {t("docBack")}
          </Button>
        </nav></ResponsiveStepper>
      )}
      <div className="invoice-step-content">
        {!wizard && (
          <>
            <header className="page-heading">
              <h1>
                {state.id
                  ? `${t("docEdit")} · ${form.source ? documentNumber(form.source) || t("draft") : state.id}`
                  : t(route.editor)}
              </h1>
              <Button
                variant="secondary"
                onClick={() => void leaveEditor()}
              >
                {t("docBack")}
              </Button>
            </header>
            <p>
              {t("docScope")} <a href={flutterUrl}>{t("legacy")}</a>
            </p>
          </>
        )}
        {wizard && (
          <header className="page-heading">
            <h2 ref={stepHeading} tabIndex={-1}>
              {steps[step]}
            </h2>
          </header>
        )}
        {wizard && step === 0 && (
          <p className="invoice-step-intro">{(kind === "receipt" ? (locale === "es" ? "Revisa el cliente del recibo antes de editar sus conceptos." : "Review the receipt’s client before editing its lines.") : t(kind === "quotation" ? "quotationClientIntro" : "invoiceClientIntro"))}</p>
        )}
        {wizard && step === 0 && !hasClient && state.lineMode === "ai" && <p role="status">{t("invoiceAiClientRequired")}</p>}
        {step === 2 && kind !== "invoice" && <div className="document-content-modes" role="group" aria-label={locale === "es" ? "Modo de edición" : "Editing mode"}>
          {(["manual", "ai", "json"] as const).map(mode => <Button key={mode} type="button" variant="secondary" aria-pressed={(state.lineMode || "manual") === mode} disabled={lock} onClick={() => update({ ...state, lineMode: mode })}>{mode === "json" ? "JSON" : t(mode === "manual" ? "invoiceManual" : "invoiceAiMode")}</Button>)}
        </div>}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (lock || paymentUncertain) return;
            if (wizard && step < 3) {
              if (canContinue) nextStep();
            } else void save();
          }}
        >
          <div className="document-fields-scroll" data-motion-key={`${step}:${state.lineMode || "manual"}`}>
          <fieldset
            disabled={lock}
            className={`document-fields ${wizard && step === 0 ? "invoice-client-step" : ""}`}
          >
            {!reviewing && (!wizard || step < 2) && (
              <EditingSurface
                className={`document-section ${wizard && step === 1 ? "invoice-date-section" : ""} ${wizard && step === 0 ? "invoice-client-picker" : ""}`}
              >
                {(!wizard || step === 0) && (
                  <>
                    {form.source && !(kind === "invoice" && form.source.status === "issued") ? (
                      <p>
                        <strong>{t("client")}:</strong>{" "}
                        {documentClient(form.source) === form.source.clientId
                          ? client.data?.name || documentClient(form.source)
                          : documentClient(form.source)}
                      </p>
                    ) : (
                      <>
                        <div className="section-tabs client-picker-tabs" role="tablist" aria-label={t("clientSelectionMethod")}>
                          {(["search", "select"] as const).map((mode, index) => (
                            <button key={mode} type="button" role="tab"
                              id={`client-mode-${mode}`} aria-controls="client-mode-panel"
                              aria-selected={clientMode === mode} aria-pressed={clientMode === mode}
                              tabIndex={clientMode === mode ? 0 : -1}
                              onClick={() => { setClientMode(mode); setPage(0); }}
                              onKeyDown={(event) => {
                                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                                event.preventDefault();
                                const next = event.key === "Home" ? "search" : event.key === "End" ? "select" : index === 0 ? "select" : "search";
                                setClientMode(next); setPage(0);
                                document.getElementById(`client-mode-${next}`)?.focus();
                              }}>
                              {t(mode === "search" ? "clientSearch" : "docChooseClient")}
                            </button>
                          ))}
                        </div>
                        <div id="client-mode-panel" role="tabpanel" aria-labelledby={`client-mode-${clientMode}`}>
                        {clientMode === "search" && <label>
                          {t("clientSearch")}
                          <input
                            aria-label={t("clientSearch")}
                            type="search"
                            placeholder={t("invoiceSearchHint")}
                            value={search}
                            onChange={(e) => {
                              setSearch(e.target.value);
                              setPage(0);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === "ArrowDown") {
                                e.preventDefault();
                                clientResults.current
                                  ?.querySelector<HTMLButtonElement>("button")
                                  ?.focus();
                              }
                            }}
                            aria-controls="document-client-search-results"
                          />
                        </label>}
                        {clients.isError ? (
                          <State error>
                            {t("error")}
                            <Button
                              type="button"
                              onClick={() => void clients.refetch()}
                            >
                              {t("retry")}
                            </Button>
                          </State>
                        ) : (
                          <>
                            {clientMode === "search" && search.trim() && (
                              <div
                                id="document-client-search-results"
                                ref={clientResults}
                                className="invoice-client-search-results"
                                aria-busy={searching || clients.isFetching}
                              >
                                <p className="invoice-client-results-label">
                                  {t("invoiceClientMatches")}
                                </p>
                                {!searching &&
                                  !clients.isFetching &&
                                  clients.data?.slice(0, 50).map((result) => (
                                    <Button
                                      key={result.id}
                                      type="button"
                                      variant="ghost"
                                      className="invoice-client-result"
                                      aria-pressed={form.clientId === result.id}
                                      onClick={() => {
                                        change({ clientId: result.id });
                                        setSearch("");
                                        setDebounced("");
                                        setPage(0);
                                      }}
                                    >
                                      <strong>{result.name}</strong>
                                      {(result.billing?.legalName ||
                                        result.billing?.taxId) && (
                                        <span>
                                          {[
                                            result.billing.legalName,
                                            result.billing.taxId,
                                          ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                        </span>
                                      )}
                                    </Button>
                                  ))}
                              </div>
                            )}
                            {clientMode === "select" && <label>
                              {t("client")}
                              <select
                                aria-label={t("client")}
                                required
                                value={form.clientId}
                                onChange={(e) =>
                                  change({ clientId: e.target.value })
                                }
                              >
                                <option value="">{t("docChooseClient")}</option>
                                {form.clientId &&
                                  !clients.data
                                    ?.slice(0, 50)
                                    .some((c) => c.id === form.clientId) && (
                                    <option value={form.clientId}>
                                      {client.data?.name || (form.source?.clientId === form.clientId ? documentClient(form.source) : "") ||
                                        t(
                                          client.isFetching
                                            ? "loading"
                                            : "docChooseClient",
                                        )}
                                    </option>
                                  )}
                                {clients.data?.slice(0, 50).map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </label>}
                            {(searching || clients.isFetching) && (
                              <span role="status">{t("loading")}</span>
                            )}
                            {!searching &&
                              !clients.isFetching &&
                              clients.data?.length === 0 && (
                                <p role="status">{t("invoiceNoClients")}</p>
                              )}
                            {(page > 0 || (clients.data?.length ?? 0) > 50) && (
                              <div className="actions">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  disabled={!page || clients.isFetching}
                                  onClick={() => setPage((p) => p - 1)}
                                >
                                  {t("previous")}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  disabled={
                                    !clients.data ||
                                    clients.data.length <= 50 ||
                                    clients.isFetching
                                  }
                                  onClick={() => setPage((p) => p + 1)}
                                >
                                  {t("next")}
                                </Button>
                              </div>
                            )}
                          </>
                        )}
                        </div>
                        {clientMode === "search" && form.clientId && <p className="invoice-step-intro">{t("client")}: <strong>{client.data?.name || clients.data?.find(c => c.id === form.clientId)?.name || t("loading")}</strong></p>}
                      </>
                    )}
                  </>
                )}
                {(!wizard || step === 1) && (
                  <>
                    {wizard ? (
                      <InvoiceDates kind={kind} form={form} change={change} />
                    ) : (
                      <label>
                        {t("date")}
                        <input
                          aria-label={t("date")}
                          type="date"
                          value={form.issueDate}
                          onChange={(e) =>
                            change({ issueDate: e.target.value })
                          }
                        />
                      </label>
                    )}
                    {kind !== "invoice" && <label>
                      {t("docNotes")}
                      <textarea
                        aria-label={t("docNotes")}
                        rows={3}
                        value={form.notes}
                        onChange={(e) => change({ notes: e.target.value })}
                      />
                    </label>}
                  </>
                )}
              </EditingSurface>
            )}
            {kind === "invoice" && form.source?.status === "issued" && (step === 0 || reviewing) && <IssuedInvoiceBilling form={form} onChange={change}/>}
            {kind === "invoice" && step === 0 && form.clientId && (
              <InvoiceClientContext
                key={form.clientId}
                clientId={form.clientId}
                groupId={groupId}
                scope={scope}
              />
            )}
            {step === 2 && pendingAiProposal && (kind !== "invoice" || state.lineMode !== "ai") && <div className="invoice-ai-pending" role="status">
              <p>{locale === "es" ? "Hay una propuesta de IA pendiente. Revísala y aplícala, o descártala para continuar con los conceptos actuales." : "An AI proposal is pending. Review and apply it, or discard it to continue with the current items."}</p>
              {state.lineMode !== "ai" && <Button type="button" variant="secondary" disabled={lock} onClick={() => update({ ...state, lineMode: "ai" })}>{locale === "es" ? "Ver propuesta" : "View proposal"}</Button>}
              <Button type="button" variant="ghost" disabled={lock} onClick={async () => {
                if (!(await confirmMessage(locale === "es" ? "¿Descartar la propuesta? Se conservarán los conceptos actuales del editor." : "Discard the proposal? Current editor items will be kept.", "discard"))) return;
                update({ ...state, invoiceChat: { ...state.invoiceChat!, proposal: undefined, applied: false } });
              }}>{locale === "es" ? "Descartar propuesta" : "Discard proposal"}</Button>
            </div>}
            {kind === "invoice" && step === 2 && pendingAiProposal && state.lineMode !== "ai" && <p className="invoice-proposal-reminder"><Button type="button" variant="ghost" disabled={lock} onClick={() => update({ ...state, lineMode: "ai" })}>{locale === "es" ? "Propuesta pendiente · Revisar propuesta" : "Pending proposal · Review proposal"}</Button></p>}
            {kind === "invoice" && step === 2 && (state.lineMode || "manual") !== "ai" && (
              <details className="invoice-customer-note">
                <summary>{locale === "es" ? "Nota para el cliente · visible en el PDF" : "Customer note · visible in PDF"}{form.notes.trim() ? (locale === "es" ? " · Añadida" : " · Added") : ""}</summary>
                <p className="invoice-terms-help">{locale === "es" ? "Esta nota se muestra en la factura. Usa los bloques Nota para añadir observaciones junto a una partida o grupo. Las indicaciones privadas del equipo permanecen en Fechas." : "This note appears on the invoice. Use Note blocks for comments beside an item or group. Private team instructions remain in Dates."}</p>
                <label>{locale === "es" ? "Nota general de la factura" : "General invoice note"}<textarea rows={3} disabled={lock} value={form.notes} onChange={event => change({ notes: event.target.value })} /></label>
              </details>
            )}
            {step === 2 && state.lineMode === "ai" && (
              <InvoiceAiChat
                kind={kind}
                onPrepareDraft={() => void save(false, true)}
                key={`${scope}:${state.id || "new"}`}
                id={state.id}
                form={form}
                chat={state.invoiceChat}
                setChat={(invoiceChat) => {
                  const latest = useWorkspace.getState().documentEditors[kind];
                  if (latest) update({ ...latest, invoiceChat });
                }}
                change={change}
                groupId={groupId}
                saving={!!state.busy || !!state.uncertain}
                onEditLines={() => {
                  if (lock) return;
                  const latest = useWorkspace.getState().documentEditors[kind];
                  if (!latest) return;
                  setExpandAiLines(true);
                  update({ ...latest, lineMode: "manual" });
                }}
                onDiscard={async () => {
                  if (lock || !(await confirmMessage(locale === "es" ? "¿Descartar la propuesta? Se conservarán los conceptos actuales del editor." : "Discard the proposal? Current editor items will be kept.", "discard"))) return;
                  const latest = useWorkspace.getState().documentEditors[kind];
                  if (latest?.invoiceChat) update({ ...latest, invoiceChat: { ...latest.invoiceChat, proposal: undefined, applied: false } });
                }}
                onContinue={kind === "invoice" ? () => {
                  const latest = useWorkspace.getState().documentEditors[kind];
                  if (lock || !latest?.form || latest.invoiceJson !== undefined || (latest.invoiceChat?.proposal && !latest.invoiceChat.applied)) return;
                  try {
                    documentPayload({ ...latest.form, reason: latest.form.reason.trim() || "Review navigation" }, kind, groupId);
                    move(3);
                  } catch { update({ ...latest, error: t("docInvalid") }); }
                } : undefined}
                onBusyChange={onAiBusyChange}
              />
            )}
            {kind !== "receipt" && wizard && step === 2 && (state.lineMode || "manual") === "manual" && (
              <InvoiceLines
                kind={kind === "quotation" ? "quotation" : "invoice"}
                initiallyExpanded={expandAiLines}
                dirty={!!state.dirty}
                form={form}
                change={change}
                save={() => void save()}
                canSave={valid && !pendingAiProposal && !paymentUncertain && state.invoiceJson === undefined && (!!state.dirty || !state.id)}
                busy={lock}
                error={state.error}
              />
            )}
            {step === 2 && state.lineMode === "json" && <InvoiceJson value={state.invoiceJson ?? (() => { try { return invoiceJson(form, groupId, kind); } catch { return "[]"; } })()} disabled={lock} error={state.invoiceJsonError}
              onChange={invoiceJson => update({ ...state, invoiceJson, invoiceJsonError: undefined, dirty: true })}
              onReset={async () => { if (state.invoiceJson !== undefined && !(await confirmMessage(t("docLeave"), "discard"))) return; update({ ...state, invoiceJson: undefined, invoiceJsonError: undefined }); }}
              onApply={async () => { try { const lines = applyInvoiceJson(state.invoiceJson ?? invoiceJson(form, groupId, kind), form, groupId, kind); if (!(await confirmMessage(locale === "es" ? "¿Aplicar estas líneas al borrador?" : "Apply these lines to the draft?", "apply"))) return; update({ ...state, form: { ...form, lines, linesDirty: true }, invoiceJson: undefined, invoiceJsonError: undefined, dirty: true, lineMode: "manual" }); } catch { update({ ...state, invoiceJsonError: t("docInvalid") }); } }}/>}
            {kind === "receipt" && !reviewing && step === 2 && (state.lineMode || "manual") === "manual" && (
              <>
                {!wizard && <h2>{t("docLines")}</h2>}
                {form.lines.map((line, index) =>
                  !editableLine(line, kind) ? (
                    <p key={line.key}>
                      {String(line.raw.title || line.raw.text || line.raw.type)}
                    </p>
                  ) : (
                    <EditingSurface className="document-section" key={line.key}>
                      <div className="page-heading">
                        <h3>
                          {t("docLine")} {index + 1}
                        </h3>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={async () => {
                            if ((await confirmMessage(t("docRemoveConfirm"), "delete")))
                              change({
                                lines: form.lines.filter(
                                  (l) => l.key !== line.key,
                                ),
                              });
                          }}
                        >
                          {t("docRemove")}
                        </Button>
                      </div>
                      <div className="document-grid">
                        {(
                          [
                            ["description", "docDescription"],
                            ["quantity", "docQuantity"],
                            ["unit", "docUnit"],
                            ["price", "docPrice"],
                            ...(kind === "receipt"
                              ? []
                              : [
                                  ["tax", "tax"],
                                  ["discount", "docDiscount"],
                                ]),
                          ] as const
                        ).map(([field, label]) => {
                          const key = field as
                            | "description"
                            | "quantity"
                            | "unit"
                            | "price"
                            | "tax"
                            | "discount";
                          if (kind === "receipt" && key === "unit")
                            return (
                              <label key={field}>
                                {t("docUnit")}
                                <select
                                  aria-label={`${t("docUnit")} ${index + 1}`}
                                  value={line.unit}
                                  onChange={(e) =>
                                    change({
                                      lines: form.lines.map((l) =>
                                        l.key === line.key
                                          ? { ...l, unit: e.target.value }
                                          : l,
                                      ),
                                    })
                                  }
                                >
                                  {![
                                    "unit",
                                    "hour",
                                    "day",
                                    "service",
                                    "item",
                                    "other",
                                  ].includes(line.unit) && (
                                    <option value={line.unit}>
                                      {line.unit}
                                    </option>
                                  )}
                                  <option value="unit">{t("docUnits")}</option>
                                  <option value="hour">{t("docHours")}</option>
                                  <option value="day">{t("docDays")}</option>
                                  <option value="service">
                                    {t("docServices")}
                                  </option>
                                  <option value="item">{t("docItems")}</option>
                                  <option value="other">
                                    {t("docOtherUnit")}
                                  </option>
                                </select>
                                {line.unit === "other" && (
                                  <input
                                    aria-label={`${t("docCustomUnit")} ${index + 1}`}
                                    placeholder={t("docCustomUnit")}
                                    value={line.unitLabel}
                                    onChange={(e) =>
                                      change({
                                        lines: form.lines.map((l) =>
                                          l.key === line.key
                                            ? {
                                                ...l,
                                                unitLabel: e.target.value,
                                              }
                                            : l,
                                        ),
                                      })
                                    }
                                  />
                                )}
                              </label>
                            );
                          return (
                            <label key={field}>
                              {t(label as "docDescription")}
                              <input
                                aria-label={`${t(label as "docDescription")} ${index + 1}`}
                                required={key !== "unit"}
                                type="text"
                                inputMode={
                                  [
                                    "quantity",
                                    "price",
                                    "tax",
                                    "discount",
                                  ].includes(key)
                                    ? "decimal"
                                    : "text"
                                }
                                value={line[key]}
                                onChange={(e) =>
                                  change({
                                    lines: form.lines.map((l) =>
                                      l.key === line.key
                                        ? {
                                            ...l,
                                            [key]: e.target.value,
                                            numericDirty:
                                              l.numericDirty ||
                                              [
                                                "quantity",
                                                "price",
                                                "tax",
                                                "discount",
                                              ].includes(key),
                                          }
                                        : l,
                                    ),
                                  })
                                }
                              />
                            </label>
                          );
                        })}
                      </div>
                    </EditingSurface>
                  ),
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    change({ lines: [...form.lines, newLine(kind)] })
                  }
                >
                  {t("docAddLine")}
                </Button>
              </>
            )}
            {reviewing && <DocumentReviewLayout summary={<DocumentReviewSummary kind={kind} form={form} dirty={!!state.dirty} clientName={client.data?.name || clients.data?.find(c => c.id === form.clientId)?.name} disabled={lock} onEdit={step => { if (wizard) move(step); else update({ ...state, receiptReview: false }); }}/>} preview={<InvoiceSavedPreview kind={kind} revision={form.source ? documentRevision(form.source) : "new"} id={state.id} status={form.source?.status} scope={scope} dirty={!!state.dirty} canSave={valid && !lock && !paymentUncertain && state.invoiceJson === undefined} busy={lock} onSave={() => void save()}/>}/>}
            {form.source?.status === "issued" && (
              <EditingSurface className="document-section">
                <details className="review-help"><summary>{locale === "es" ? "Documento emitido · los cambios requieren confirmación" : "Issued document · changes require confirmation"}</summary><p>{t("docIssuedWarning")}</p></details>
                <label>
                  {t("docReason")}
                  <textarea
                    aria-label={t("docReason")}
                    required={reviewing}
                    maxLength={1000}
                    value={form.reason}
                    onChange={(e) => change({ reason: e.target.value })}
                  />
                </label>
              </EditingSurface>
            )}
          </fieldset>
          </div>
          {reviewing ? <DocumentReviewFooter>
            <Button type="button" variant="secondary" disabled={lock} onClick={() => wizard ? move(2) : update({ ...state, receiptReview: false })}>{t("previous")}</Button>
            <DocumentSaveStatus state={state}/>
            <DocumentFinancialSummary form={form} kind={kind} dirty={!!state.dirty} compact/>
            {(!state.id || state.dirty) && <Button type="button" disabled={lock || paymentUncertain || !valid || state.invoiceJson !== undefined || (!state.dirty && !!state.id && form.source?.status !== "draft")} onClick={() => void save()}>{locale === "es" ? (state.id ? "Guardar cambios" : "Guardar borrador") : (state.id ? "Save changes" : "Save draft")}</Button>}
            {state.id && form.source?.status === "draft" && <Button type="button" variant="default" disabled={lock || !!state.dirty || paymentUncertain} onClick={() => void save(true)}>{issueLabel}</Button>}
            {state.uncertain && state.id && <Button type="button" variant="ghost" onClick={async () => { if ((await confirmMessage(t("docReloadConfirm"), "discard"))) { cache.removeQueries({ queryKey: ["business", scope, "document-editor", kind, state.id] }); update({ id: state.id }); } }}>{t("docReload")}</Button>}
            {state.error && <p role="alert">{state.error}</p>}
            {!valid && (state.dirty || !state.id) && <p role="status">{t("docInvalid")}</p>}
          </DocumentReviewFooter> : <footer className="document-footer" data-toast-avoid>
            {wizard && step < 3 ? (
              <>
                {state.error && <p role="alert">{state.error}</p>}
                {state.uncertain && state.id && <Button type="button" variant="secondary" onClick={async () => { if ((await confirmMessage(t("docReloadConfirm"), "discard"))) { cache.removeQueries({ queryKey: ["business", scope, "document-editor", kind, state.id] }); update({ id: state.id }); } }}>{t("docReload")}</Button>}
                <DocumentSaveStatus state={state}/>
                <div className="actions">
                  {step > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={lock}
                      onClick={previousStep}
                    >
                      {t("previous")}
                    </Button>
                  )}
                  {!(step === 2 && pendingAiProposal) && <Button type="submit" disabled={lock || !canContinue}>
                    {t("wizardContinue")}
                  </Button>}
                </div>
              </>
            ) : (
              <>
                {wizard && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={lock}
                    onClick={() => move(2)}
                  >
                    {t("previous")}
                  </Button>
                )}
                {wizard ? <InvoiceAmountSummary form={form}/> : <p>
                  {t("docServerTotals")}{" "}
                  {form.source && !state.dirty
                    ? formatMoney(
                        form.source.totals?.total ?? form.source.total ?? null,
                        form.source.currency,
                        locale,
                      )
                    : "—"}
                </p>}
                {!wizard && <Button type="button" disabled={lock || (!valid && (!state.id || state.dirty))} onClick={() => update({ ...state, receiptReview: true })}>{t("documentReview")}</Button>}
                {!valid && (state.dirty || !state.id) && (
                  <p>{t("docInvalid")}</p>
                )}
                {state.error && <p role="alert">{state.error}</p>}
                {state.saved && <p role="status">{t("docSaved")}</p>}
                <div className="actions">
                  <Button
                    type="submit"
                    disabled={lock || paymentUncertain || !valid || state.invoiceJson !== undefined || (!state.dirty && !!state.id)}
                  >
                    {state.busy ? t("docSaving") : t("docSave")}
                  </Button>
                  {state.id && form.source?.status === "draft" && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={lock || !!state.dirty}
                      onClick={() => void save(true)}
                    >
                      {issueLabel}
                    </Button>
                  )}
                  {state.uncertain && state.id && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={async () => {
                        if ((await confirmMessage(t("docReloadConfirm"), "discard"))) {
                          cache.removeQueries({
                            queryKey: [
                              "business",
                              scope,
                              "document-editor",
                              kind,
                              state.id,
                            ],
                          });
                          update({ id: state.id });
                        }
                      }}
                    >
                      {t("docReload")}
                    </Button>
                  )}
                </div>
              </>
            )}
          </footer>}
        </form>
      </div>
    </section>
  );
}

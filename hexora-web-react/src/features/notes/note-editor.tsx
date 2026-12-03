import { confirmMessage } from "@/components/confirmation";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { api, ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import {
  noteLimits,
  notePayload,
  parseNoteResult,
  statuses,
  type Note,
} from "./contracts";
import "./notes-editor.css";
const labels = {
  todo: "noteTodo",
  in_progress: "noteProgress",
  done: "noteDone",
} as const;
export function NoteEditor({
  groupId,
  scope,
  notes,
  onSaved,
  onClosed,
}: {
  groupId: string;
  scope: string;
  notes: Note[];
  onSaved: (message: string) => void;
  onClosed: () => void;
}) {
  const state = useWorkspace((s) => s.incomeDrafts.quickNotes);
  const patch = useWorkspace((s) => s.setIncomeDraft);
  const { t, locale } = useLocale();
  const es = locale === "es";
  const client = useQueryClient();
  const ref = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const values = state?.values ?? {};
  const mode = values.mode;
  const previous = notes.find((n) => n.id === values.id);
  const busy = !!state?.busy;
  const set = (key: string, value: string) =>
    patch("quickNotes", {
      values: { ...values, [key]: value },
      dirty: true,
      message: undefined,
    });
  const close = async () => {
    if (busy) return;
    if ((state?.dirty || state?.uncertain) && !(await confirmMessage(t("docLeave"), "discard")))
      return;
    patch("quickNotes", {
      values: {},
      dirty: false,
      uncertain: false,
      message: undefined,
    });
  };
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      onClosed();
    };
  }, []);
  const title =
    mode === "limits"
      ? es
        ? "Límites de columnas"
        : "Column limits"
      : mode === "delete"
        ? es
          ? "Eliminar nota"
          : "Delete note"
        : values.id
          ? es
            ? "Editar nota"
            : "Edit note"
          : es
            ? "Nueva nota"
            : "New note";
  async function save() {
    if (lock.current || busy || state?.uncertain) return;
    let body: unknown;
    try {
      if (mode === "limits") body = { columnLimits: noteLimits(values) };
      else if (mode === "delete") {
        if (!values.reason?.trim()) throw new Error("reason");
        body = { reason: values.reason.trim() };
      } else body = notePayload(values, previous);
      if (values.id && !previous) throw new Error("missing");
    } catch (error) {
      const key = error instanceof Error ? error.message : "";
      patch("quickNotes", {
        message:
          key === "title"
            ? es
              ? "Escribe un título."
              : "Enter a title."
            : key === "reason"
              ? es
                ? "Añade un motivo para este cambio."
                : "Add a reason for this change."
              : key === "limits"
                ? es
                  ? "Usa números enteros positivos o deja el campo vacío."
                  : "Use positive whole numbers or leave blank."
                : t("error"),
      });
      return;
    }
    if (
      !(await confirmMessage(es ? "¿Confirmar este cambio?" : "Confirm this change?", "continue"))
    )
      return;
    lock.current = true;
    patch("quickNotes", { busy: true, message: undefined });
    try {
      const base = `/groups/${encodeURIComponent(groupId)}/quick-notes`;
      const result = await api.request(
        mode === "limits"
          ? `${base}/board`
          : values.id
            ? `${base}/${encodeURIComponent(values.id)}`
            : base,
        {
          method:
            mode === "delete"
              ? "DELETE"
              : values.id || mode === "limits"
                ? "PATCH"
                : "POST",
          body,
          ...(mode === "delete" || mode === "limits"
            ? { responseType: "none" as const }
            : {}),
        },
      );
      const warning =
        mode !== "delete" && mode !== "limits"
          ? parseNoteResult(result, groupId, values.id).warning
          : null;
      patch("quickNotes", {
        values: {},
        busy: false,
        dirty: false,
        uncertain: false,
        message: undefined,
      });
      onSaved(
        warning
          ? es
            ? "Nota guardada. La columna supera su límite configurado."
            : "Note saved. The column exceeds its configured limit."
          : es
            ? "Cambios guardados."
            : "Changes saved.",
      );
      await client.invalidateQueries({
        queryKey: ["business", scope, "quickNotes"],
      });
    } catch (error) {
      const uncertain = !(
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 408
      );
      patch("quickNotes", {
        busy: false,
        uncertain,
        message: uncertain
          ? es
            ? "No se pudo confirmar el resultado. Cierra y actualiza el tablero antes de intentar otro cambio; el borrador se conserva hasta que lo descartes."
            : "The result could not be confirmed. Close and refresh the board before another change; your draft is kept until you discard it."
          : error instanceof ApiError && error.status === 403
            ? t("denied")
            : t("error"),
      });
    } finally {
      lock.current = false;
    }
  }
  return createPortal(
    <dialog
      className="note-editor"
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="page-heading">
        <h2>{title}</h2>
        <Button variant="ghost" onClick={close} disabled={busy}>
          {es ? "Cerrar" : "Close"}
        </Button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={busy || state?.uncertain}>
          {mode === "limits" ? (
            <>
              <p className="muted">
                {es
                  ? "Deja vacío para no limitar. Los límites avisan, pero no bloquean notas."
                  : "Leave blank for no limit. Limits warn but never block notes."}
              </p>
              {statuses.map((status) => (
                <label key={status}>
                  {t(labels[status])}
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={values[status] ?? ""}
                    onChange={(event) => set(status, event.target.value)}
                  />
                </label>
              ))}
            </>
          ) : mode === "delete" ? (
            <p>
              {es ? "Se eliminará esta nota:" : "This note will be deleted:"}{" "}
              <strong>{previous?.title}</strong>
            </p>
          ) : (
            <>
              <label>
                {es ? "Título" : "Title"}
                <input
                  autoFocus
                  value={values.title ?? ""}
                  onChange={(event) => set("title", event.target.value)}
                />
              </label>
              <label>
                {t("noteDetails")}
                <textarea
                  rows={5}
                  value={values.details ?? ""}
                  onChange={(event) => set("details", event.target.value)}
                />
              </label>
              <label>
                {t("status")}
                <select
                  aria-label={t("status")}
                  value={values.status}
                  onChange={(event) => set("status", event.target.value)}
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {t(labels[status])}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {(mode === "delete" ||
            (previous &&
              previous.status !== values.status &&
              (previous.status === "done" || values.status === "done"))) && (
            <label>
              {t("noteReason")}
              <textarea
                rows={3}
                value={values.reason ?? ""}
                onChange={(event) => set("reason", event.target.value)}
              />
            </label>
          )}
        </fieldset>
        {state?.message && <p role="alert">{state.message}</p>}
        <div className="note-editor-actions">
          <Button
            variant="secondary"
            type="button"
            onClick={close}
            disabled={busy}
          >
            {es ? "Cancelar" : "Cancel"}
          </Button>
          <Button disabled={busy || state?.uncertain}>
            {busy
              ? t("loading")
              : mode === "delete"
                ? es
                  ? "Eliminar"
                  : "Delete"
                : es
                  ? "Guardar"
                  : "Save"}
          </Button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}

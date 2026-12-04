import { CheckCircle, Cloud, LoaderCircle, AlertCircle } from "lucide-react";
import { useLocale } from "@/i18n";
import type { EditorState } from "./document-contracts";
export function DocumentSaveStatus({ state }: { state: EditorState }) {
  const { locale } = useLocale();
  const es = locale === "es";
  const Icon = state.busy
    ? LoaderCircle
    : state.error || state.uncertain
      ? AlertCircle
      : state.id && !state.dirty
        ? CheckCircle
        : Cloud;
  const label = state.busy
    ? es
      ? "Guardando…"
      : "Saving…"
    : state.error || state.uncertain
      ? es
        ? "No se pudo guardar"
        : "Save failed"
      : !state.id
        ? es
          ? "Borrador sin guardar"
          : "Unsaved draft"
        : state.dirty
          ? es
            ? "Cambios sin guardar"
            : "Unsaved changes"
          : state.form?.source?.status === "issued"
            ? es
              ? "Cambios guardados"
              : "Changes saved"
            : es
              ? "Borrador guardado"
              : "Draft saved";
  return (
    <span
      className="review-save-state document-save-status"
      role="status"
      title={
        state.lastSavedAt
          ? new Date(state.lastSavedAt).toLocaleString(locale)
          : undefined
      }
    >
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}

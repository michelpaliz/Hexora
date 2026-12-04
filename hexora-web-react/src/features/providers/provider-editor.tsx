import { confirmMessage } from "@/components/confirmation";
import "@/components/catalog-editor.css";
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import {
  providerPayload,
  providerSchema,
  type Provider,
} from "./contracts";
export const providerDraftKey = "providerEditor";
export function ProviderEditor({
  onSaved,
}: {
  onSaved: (provider: Provider) => void;
}) {
  const { business, canRead } = useBusiness();
  const { user } = useSession();
  const { locale, t } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const groupId = entityId(business),
    scope = `${entityId(user)}:${groupId}`;
  const draft = useWorkspace((s) => s.incomeDrafts[providerDraftKey]);
  const values = draft?.values || {};
  const dialog = useRef<HTMLDialogElement>(null);
  const cache = useQueryClient();
  const blocked = !!(draft?.busy || draft?.uncertain);
  const patch = (
    p: Parameters<
      ReturnType<typeof useWorkspace.getState>["setIncomeDraft"]
    >[1],
  ) => {
    if (useWorkspace.getState().scope === scope)
      useWorkspace.getState().setIncomeDraft(providerDraftKey, p);
  };
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const opener = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      opener?.focus();
    };
  }, []);
  async function close() {
    if (draft?.busy) return;
    if (draft?.uncertain) {
      patch({ values: { ...values, open: "false" } });
      return;
    }
    if (draft?.dirty && !(await confirmMessage(t("docLeave"), "discard"))) return;
    patch({ values: {}, dirty: false, message: "" });
  }
  const change = (key: string, value: string) =>
    patch({ values: { ...values, [key]: value }, dirty: true, message: "" });
  async function save() {
    const current = useWorkspace.getState().incomeDrafts[providerDraftKey];
    if (!canRead || current?.busy || current?.uncertain) return;
    let payload: ReturnType<typeof providerPayload>;
    try {
      payload = providerPayload(values);
    } catch {
      patch({
        message: tr(
          "Indica un nombre y un correo electrónico válido, o deja el correo vacío.",
          "Enter a name and a valid email address, or leave email blank.",
        ),
      });
      return;
    }
    patch({ busy: true, message: "" });
    try {
      if (useWorkspace.getState().scope !== scope) return;
      const saved = providerSchema.parse(
        await api.request(
          "/providers", { method: "POST", body: { ...payload, groupId } },
        ),
      );
      if (saved.groupId !== groupId || saved.name !== payload.name)
        throw new Error("Provider response mismatch");
      if (useWorkspace.getState().scope !== scope) return;
      patch({
        values: {},
        busy: false,
        dirty: false,
        message: tr("Proveedor guardado.", "Provider saved."),
      });
      void cache.invalidateQueries({
        queryKey: ["business", scope, "providers"],
      });
      onSaved(saved);
    } catch (error) {
      const uncertain = !(
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      );
      patch({
        busy: false,
        uncertain,
        message: uncertain
          ? tr(
              "No se pudo confirmar el guardado. Conservamos los datos; revisa los proveedores antes de repetir.",
              "The save could not be confirmed. Your input is retained; check providers before trying again.",
            )
          : error instanceof ApiError && error.status === 409
            ? tr(
                "Ya existe un proveedor con esos datos. Revisa el NIF.",
                "A provider with these details already exists. Check the tax ID.",
              )
            : t("error"),
      });
    }
  }
  return (
    <dialog
      ref={dialog}
      className="record-editor"
      aria-labelledby="record-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <header className="page-heading">
          <div>
            <h2 id="record-editor-title">
              {tr(
                "Añadir proveedor",
                "Add provider",
              )}
            </h2>
            <p>
              {tr(
                "Añade los datos de contacto y facturación del proveedor. Solo el nombre es obligatorio.",
                "Add the provider’s contact and billing details. Only the name is required.",
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            disabled={!!draft?.busy}
            onClick={close}
          >
            {tr("Cerrar", "Close")}
          </Button>
        </header>
        <fieldset disabled={blocked || !canRead}>
          <label>{tr("Nombre del proveedor", "Provider name")}<input autoFocus required value={values.name || ""} onChange={e => change("name", e.target.value)}/></label>
          <div className="record-editor-grid">
            {([["taxId", "NIF / CIF", "Tax ID"], ["email", "Correo electrónico", "Email"], ["phone", "Teléfono", "Phone"]] as const).map(([key, es, en]) => <label key={key}>{tr(es,en)}<input type={key === "email" ? "email" : key === "phone" ? "tel" : "text"} value={values[key] || ""} onChange={e => change(key,e.target.value)}/></label>)}
          </div>
          <fieldset><legend>{tr("Dirección", "Address")}</legend><div className="record-editor-grid">
            {([["street", "Calle", "Street"], ["extra", "Información adicional", "Additional address details"], ["city", "Ciudad", "City"], ["province", "Provincia", "Province"], ["postalCode", "Código postal", "Postal code"], ["country", "País", "Country"]] as const).map(([key,es,en]) => <label key={key}>{tr(es,en)}<input value={values[key] || ""} onChange={e => change(key,e.target.value)}/></label>)}
          </div></fieldset>
          <label>{tr("Notas", "Notes")}<textarea rows={3} value={values.notes || ""} onChange={e => change("notes", e.target.value)}/></label>
        </fieldset>
        {draft?.message && <p role="alert">{draft.message}</p>}
        <footer className="record-editor-footer">
          <Button
            type="button"
            variant="ghost"
            disabled={!!draft?.busy}
            onClick={close}
          >
            {tr("Cancelar", "Cancel")}
          </Button>
          <Button
            type="submit"
            disabled={blocked || !canRead || !values.name?.trim()}
          >
            {draft?.busy
              ? t("loading")
              : tr(
                  "Añadir proveedor",
                  "Add provider",
                )}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n";
import { ProposalQuickPreview } from "./proposal-quick-preview";
import type { ProposalContent } from "./template-contracts";

type Option = {
  id: string;
  kind: "library" | "recommended";
  content: ProposalContent;
};

/**
 * Template catalogue in a modal so the editor keeps its vertical space.
 * Selection reuses the workspace's existing choose/guard logic via callbacks.
 */
export function ProposalTemplateBrowser({
  library,
  recommended,
  businessName,
  libraryDisabled,
  disabled,
  selectedId,
  onSelectLibrary,
  onSelectRecommended,
  onClose,
}: {
  library: { id: string; content: ProposalContent }[];
  recommended: (ProposalContent & { key: string })[];
  businessName: string;
  libraryDisabled: boolean;
  disabled: boolean;
  selectedId: string;
  onSelectLibrary: (id: string) => boolean | Promise<boolean>;
  onSelectRecommended: (key: string) => boolean | Promise<boolean>;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const tr = (es: string, en: string) => (locale === "es" ? es : en);
  const ref = useRef<HTMLDialogElement>(null);
  const options: Option[] = [
    ...library.map((t) => ({
      id: t.id,
      kind: "library" as const,
      content: t.content,
    })),
    ...recommended.map((t) => ({
      id: t.key,
      kind: "recommended" as const,
      content: t,
    })),
  ];
  const [previewKey, setPreviewKey] = useState("");
  const optionKey = (option: Option) => `${option.kind}:${option.id}`;
  const preview = options.find((o) => optionKey(o) === previewKey)
    ?? options.find((o) => o.id === selectedId) ?? options[0];
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  const title = tr("Explorar plantillas", "Browse templates");
  const group = (kind: Option["kind"], heading: string) => {
    const items = options.filter((o) => o.kind === kind);
    if (!items.length) return null;
    const blocked = kind === "library" ? libraryDisabled || disabled : disabled;
    return (
      <section aria-label={heading}>
        <h3>{heading}</h3>
        <ul>
          {items.map((option) => (
            <li
              key={`${kind}:${option.id}`}
              data-selected={option === preview || undefined}
            >
              <button
                type="button"
                className="template-browser-item"
                aria-pressed={option === preview}
                onClick={() => setPreviewKey(optionKey(option))}
              >
                <strong>
                  {option.content.name || tr("Sin título", "Untitled")}
                </strong>
                {option.content.description && (
                  <span>{option.content.description}</span>
                )}
              </button>
              <Button
                type="button"
                variant={option === preview ? "default" : "secondary"}
                disabled={blocked}
                aria-label={`${tr("Usar", "Use")} · ${option.content.name}`}
                onClick={async () => {
                  const selected = kind === "library"
                    ? await onSelectLibrary(option.id)
                    : await onSelectRecommended(option.id);
                  if (selected) onClose();
                }}
              >
                {tr("Usar", "Use")}
              </Button>
            </li>
          ))}
        </ul>
      </section>
    );
  };
  return createPortal(
    <dialog
      ref={ref}
      className="template-browser"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={tr("Cerrar", "Close")}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </Button>
      </header>
      <div className="template-browser-body">
        <div className="template-browser-list">
          {!options.length && (
            <p>{tr("No hay plantillas disponibles.", "No templates available.")}</p>
          )}
          {group("library", tr("Tus plantillas", "Your templates"))}
          {group("recommended", tr("Plantillas recomendadas", "Recommended templates"))}
        </div>
        {preview && (
          <aside
            className="template-browser-preview"
            aria-label={tr("Vista previa de plantilla", "Template preview")}
          >
            <ProposalQuickPreview
              content={preview.content}
              businessName={businessName}
            />
          </aside>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

import { confirmMessage } from "@/components/confirmation";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { documentRoutes, type DocumentKind } from "./document-contracts";

export function DocumentAction({
  kind,
  id,
  compact = false,
  menuItem = false,
  children,
}: {
  kind: DocumentKind;
  id?: string;
  compact?: boolean;
  menuItem?: boolean;
  children?: ReactNode;
}) {
  const { canWriteDocuments } = useBusiness();
  const { t, locale } = useLocale();
  const navigate = useNavigate();
  if (!canWriteDocuments) return null;
  return (
    <Button
      variant={compact || menuItem ? "ghost" : "default"}
      role={menuItem ? "menuitem" : undefined}
      size={compact ? "icon" : undefined}
      aria-label={compact ? t("docEdit") : undefined}
      title={compact ? t("docEdit") : undefined}
      type="button"
      onClick={async (event) => {
        if (!menuItem) event.stopPropagation();
        const workspace = useWorkspace.getState();
        const old = workspace.documentEditors[kind];
        if (old?.busy) return;
        if (old?.id !== id || !id) {
          if ((old?.dirty || old?.uncertain) && !(await confirmMessage(t("docLeave"), "discard")))
            return;
          const current = useWorkspace.getState();
          if (current.scope !== workspace.scope || current.documentEditors[kind] !== old || current.documentEditors[kind]?.busy) return;
          current.setDocumentEditor(kind, { id });
        }
        void navigate(`/${documentRoutes[kind].editor}`);
      }}
    >
      {children ??
        (menuItem ? (
          locale === "es" ? (
            kind === "quotation" ? (
              "Editar presupuesto"
            ) : kind === "receipt" ? (
              "Editar recibo"
            ) : (
              "Editar factura"
            )
          ) : kind === "quotation" ? (
            "Edit quotation"
          ) : kind === "receipt" ? (
            "Edit receipt"
          ) : (
            "Edit invoice"
          )
        ) : compact ? (
          <Pencil size={17} aria-hidden="true" />
        ) : id ? (
          t("docEdit")
        ) : (
          <>
            <Plus size={17} aria-hidden="true" />
            {t(documentRoutes[kind].editor)}
          </>
        ))}
    </Button>
  );
}

import { confirmMessage } from "@/components/confirmation";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useWorkspace } from "@/stores/workspace";
import { Button } from "@/components/ui/button";
import { useProposal } from "./use-proposal";
export function ProposalAction({
  id,
  menuItem = false,
  children,
}: {
  id?: string;
  menuItem?: boolean;
  children?: ReactNode;
}) {
  const w = useProposal("createProposal"),
    navigate = useNavigate();
  if (!w.allowed) return null;
  return (
    <Button
      role={menuItem ? "menuitem" : undefined}
      variant={menuItem ? "ghost" : "default"}
      onClick={async () => {
        const old = useWorkspace.getState().incomeDrafts.createProposal;
        if (old?.busy || old?.uncertain) return;
        if (old?.values.id !== id || !id) {
          if (old?.dirty && !(await confirmMessage(w.t("docLeave"), "discard"))) return;
          w.patch({ values: id ? { id } : {}, dirty: false, message: "" });
        }
        void navigate("/createProposal");
      }}
    >
      {children ?? (id ? w.t("docEdit") : w.t("createProposal"))}
    </Button>
  );
}

import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import "./table-workspace-layout.css";

/** Opt in only when the record list is the primary workspace content. */
export function TableWorkspaceLayout({ fullHeight = true, className, ...props }: ComponentProps<"section"> & { fullHeight?: boolean }) {
  return <section {...props} className={cn(className, fullHeight && "table-workspace")} />;
}

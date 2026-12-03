import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import "./information-chip.css";

/** Compact, non-interactive context; actions remain separate labelled controls. */
export function InformationChip(props: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span {...props} className={cn("information-chip", props.className)} />
  );
}

import type { HTMLAttributes, ReactNode } from "react";
import { Info } from "lucide-react";
import { Help } from "./ui/tooltip";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
export function Toolbar(props: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn("toolbar", props.className)} />;
}
export function EditingSurface(props: HTMLAttributes<HTMLElement>) {
  return (
    <section {...props} className={cn("editing-surface", props.className)} />
  );
}
export function Summary(props: HTMLAttributes<HTMLElement>) {
  return <footer {...props} className={cn("summary", props.className)} />;
}
export function State({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div className="state" role={error ? "alert" : "status"}>
      {children}
    </div>
  );
}

/** Keep title separate from a single, tightly grouped action cluster. */
export function ModuleHeader({
  title,
  info,
  children,
}: {
  title: string;
  info?: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading module-header">
      <h1>{title}</h1>
      {info && (
        <Help label={info}>
          <Button variant="ghost" size="icon" aria-label={info} title={info}>
            <Info size={17} />
          </Button>
        </Help>
      )}
      {children && <div className="module-header-actions">{children}</div>}
    </header>
  );
}

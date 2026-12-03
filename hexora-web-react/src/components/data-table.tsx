import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";
import "./data-table.css";

/** Operational records only: document editors and generated previews keep their layout. */
export function DataTable({
  density = "standard",
  className,
  ref,
  ...props
}: ComponentProps<"table"> & { density?: "standard" | "compact" }) {
  const tableRef = useRef<HTMLTableElement | null>(null);
  useLayoutEffect(() => {
    const table = tableRef.current;
    const scroller = table?.parentElement;
    if (!table || !scroller?.matches(".invoice-results > .table-scroll, .table-workspace-body > .table-scroll, .table-workspace > .table-scroll") || !table.closest(".table-workspace")) return;
    const desktop = matchMedia("(min-width: 701px) and (pointer: fine)");
    // Native tables keep one shared column geometry. Only translate a short-table
    // summary into unused scroller space; CSS owns all workspace/scroll heights.
    const update = () => {
      const gap = desktop.matches && table.tFoot ? Math.max(0, scroller.clientHeight - table.offsetHeight) : 0;
      table.style.setProperty("--table-footer-gap", `${gap}px`);
    };
    const observer = new ResizeObserver(update);
    observer.observe(table); observer.observe(scroller);
    desktop.addEventListener("change", update); update();
    return () => { observer.disconnect(); desktop.removeEventListener("change", update); };
  });
  return (
    <table
      {...props}
      ref={(node) => {
        tableRef.current = node;
        if (typeof ref === "function") return ref(node);
        if (ref) ref.current = node;
      }}
      className={cn("data-table", className)}
      data-density={density}
    />
  );
}

import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
} from "react";
import { animateContent } from "@/components/motion/motion";
import "./master-detail-layout.css";

/** Container width (not viewport) at which list and detail sit side by side. */
export const MASTER_DETAIL_SPLIT_MIN = 720;

/**
 * Measures the layout's own container so the split adapts to sidebar expansion,
 * workspace resizing and zoom. Owners use `split` for selection behaviour
 * (e.g. auto-selecting the first item only when a detail pane is visible).
 */
export function useMasterDetail(min = MASTER_DETAIL_SPLIT_MIN) {
  // Callback ref: measurement follows the node even if an owner remounts it.
  const [node, ref] = useState<HTMLDivElement | null>(null);
  const [split, setSplit] = useState(false);
  useLayoutEffect(() => {
    if (!node) return;
    const measure = () => setSplit(node.getBoundingClientRect().width >= min);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, min]);
  return { ref: ref as RefCallback<HTMLDivElement>, split, node };
}

/**
 * Layout-only master/detail primitive. It paints no surfaces; owners style the
 * panes. Split: list ≈38% and detail ≈62%. Stacked: one view at a time, the list
 * stays mounted (hidden) so its DOM, focus targets and filters are preserved.
 */
export function MasterDetailLayout({
  layoutRef,
  split,
  view,
  list,
  detail,
  className = "",
}: {
  layoutRef: RefCallback<HTMLDivElement>;
  split: boolean;
  /** Which pane a stacked (narrow) layout shows. Ignored when split. */
  view: "list" | "detail";
  list: ReactNode;
  detail: ReactNode;
  className?: string;
}) {
  const detailRef = useRef<HTMLDivElement>(null);
  const showingDetail = !split && view === "detail";
  const previous = useRef(showingDetail);
  useLayoutEffect(() => {
    // A narrow detail view is a new destination: 150ms screen entry only.
    if (showingDetail && !previous.current && detailRef.current)
      animateContent(detailRef.current, "screen");
    previous.current = showingDetail;
  }, [showingDetail]);
  return (
    <div
      ref={layoutRef}
      className={`master-detail ${className}`.trim()}
      data-layout={split ? "split" : "stacked"}
    >
      <div className="master-detail-list" hidden={showingDetail}>
        {list}
      </div>
      <div
        ref={detailRef}
        className="master-detail-detail"
        hidden={!split && view !== "detail"}
      >
        {detail}
      </div>
    </div>
  );
}

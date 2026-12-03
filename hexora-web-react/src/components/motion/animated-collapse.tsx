import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
// Keep the grid shell mounted so CSS can interpolate intrinsic content height.
// Descendants leave the DOM only after collapse; reopening cancels that cleanup.
export function AnimatedCollapse({ open, children, keepMounted = false }: { open: boolean; children: ReactNode; keepMounted?: boolean }) {
  const [mounted, setMounted] = useState(open);
  const [revealed, setRevealed] = useState(open);
  const container = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let first = 0, second = 0, timer = 0;
    if (open) {
      setMounted(true);
      if (reduced || mounted) setRevealed(true);
      else first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => setRevealed(true));
      });
    } else {
      setRevealed(false);
      const duration = reduced ? 0 : parseFloat(getComputedStyle(container.current!).getPropertyValue("--motion-collapse"));
      timer = window.setTimeout(() => setMounted(false), duration || 0);
    }
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); clearTimeout(timer); };
    // mounted is intentionally sampled only on disclosure changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return <div ref={container} className="motion-collapse tree-disclosure" data-open={open && revealed} inert={!open && (mounted || keepMounted)} aria-hidden={!open}>
    <div className="motion-collapse-content tree-disclosure-content" hidden={!open && !mounted}>{mounted || keepMounted ? children : null}</div>
  </div>;
}

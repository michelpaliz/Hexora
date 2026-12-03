import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

export type MotionKind = "screen" | "workspace" | "tab" | "message";
const running = new WeakMap<HTMLElement, Animation>();
export function animateContent(node: HTMLElement, kind: MotionKind) {
  running.get(node)?.cancel();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const style = getComputedStyle(node);
  const token = kind === "workspace" ? "--motion-tab" : kind === "tab" ? "--motion-fast" : "--motion-screen";
  const duration = parseFloat(style.getPropertyValue(token));
  if (!duration || !node.animate) return;
  // Opacity-only on the workspace avoids changing fixed descendants' containing block.
  const move = kind === "message";
  const animation = node.animate(
    [{ opacity: .65, ...(move ? { translate: `0 ${style.getPropertyValue("--motion-distance-sm")}` } : {}) },
     { opacity: 1, ...(move ? { translate: "0 0" } : {}) }],
    { duration, easing: style.getPropertyValue("--motion-ease-enter").trim() },
  );
  running.set(node, animation);
  animation.finished.then(() => { if (running.get(node) === animation) running.delete(node); }, () => {});
}

/** No keys/remounts: only destination changes animate, never query refreshes. */
export function useWorkspaceMotion(key: string, tabs: readonly string[], active: string) {
  const ref = useRef<HTMLElement>(null);
  const previous = useRef({ key, tabs });
  useLayoutEffect(() => {
    if (previous.current.key !== key && ref.current)
      animateContent(ref.current, previous.current.tabs.includes(active) ? "workspace" : "screen");
    previous.current = {key, tabs};
  }, [key, tabs, active]);
  return ref;
}

/** Observe semantic panel identity, not data changes, without another layout wrapper. */
export function MotionRuntime() {
  useEffect(() => {
    const observer = new MutationObserver(records => {
      const targets = new Set<HTMLElement>();
      for (const record of records) {
        const node = record.target;
        if (!(node instanceof HTMLElement) || node.id === "workspace-main" || node.hidden) continue;
        if (node.matches('[role="tabpanel"], [data-motion-key]')) targets.add(node);
      }
      for (const node of targets) if (node.isConnected) animateContent(node, "tab");
    });
    observer.observe(document.body, {subtree:true, attributes:true, attributeFilter:["aria-labelledby", "hidden", "data-motion-key"]});
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      if (media.matches) for (const animation of document.getAnimations()) {
        const target = (animation.effect as KeyframeEffect | null)?.target;
        if (target instanceof HTMLElement && running.get(target) === animation) animation.cancel();
      }
    };
    media.addEventListener("change", reduce);
    return () => { observer.disconnect(); media.removeEventListener("change", reduce); };
  }, []);
  return null;
}

/** Animate appended messages only: initial history, pagination and edits stay still. */
export function useAppendMotion(ref: RefObject<HTMLElement | null>, ids: string[], scope: string, ready = true) {
  const previous = useRef<{scope:string; ids:string[]; ready:boolean}>({scope, ids, ready});
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = {scope, ids, ready};
    if (!ready || !old.ready || scope !== old.scope || ids.length <= old.ids.length ||
      ids.length - old.ids.length > 8 || !old.ids.every((id,i) => ids[i] === id)) return;
    const added = new Set(ids.slice(old.ids.length));
    ref.current?.querySelectorAll<HTMLElement>('[data-motion-message]').forEach(node => {
      if (added.has(node.dataset.motionMessage!)) animateContent(node, "message");
    });
  }, [ids, scope, ready, ref]);
}

/** Shared filter-dialog exit: no writes or draft transitions are deferred. */
export function useMotionDismiss(ref: RefObject<HTMLDialogElement | null>, onDismiss: () => void) {
  const flight = useRef<Animation | null>(null);
  useEffect(() => () => { flight.current?.cancel(); }, []);
  return (immediate?: unknown) => {
    const node = ref.current;
    if (flight.current) return;
    if (!node || immediate === true || document.querySelectorAll("dialog:modal").length > 1 || matchMedia("(prefers-reduced-motion: reduce)").matches) { node?.close(); onDismiss(); return; }
    node.inert = true;
    node.dataset.motionClosing = "true";
    const style = getComputedStyle(node);
    const animation = node.animate([{opacity:1},{opacity:0}], {
      duration: parseFloat(style.getPropertyValue("--motion-screen")) || 0,
      easing: style.getPropertyValue("--motion-ease-exit").trim(),
    });
    flight.current = animation;
    animation.finished.then(() => { node.close(); onDismiss(); }, () => {});
  };
}

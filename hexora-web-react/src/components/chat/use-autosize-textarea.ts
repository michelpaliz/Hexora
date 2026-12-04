import { useLayoutEffect, type RefObject } from "react";

/** Shared sizing for typed text, dictation and width/keyboard changes. */
export function useAutosizeTextarea(ref: RefObject<HTMLTextAreaElement | null>, value: string, maxHeight = 180) {
  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    let width = -1;
    const resize = () => {
      const previousScroll = input.scrollTop;
      input.style.height = "auto";
      const style = getComputedStyle(input);
      const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      const limit = Math.min(maxHeight, parseFloat(style.maxHeight) || maxHeight);
      input.style.height = `${Math.min(input.scrollHeight + border, limit)}px`;
      input.style.overflowY = input.scrollHeight + border > limit ? "auto" : "hidden";
      input.scrollTop = input.selectionEnd === input.value.length ? input.scrollHeight : previousScroll;
    };
    resize();
    const observer = new ResizeObserver(() => {
      if (width !== input.clientWidth) { width = input.clientWidth; resize(); }
    });
    observer.observe(input);
    window.visualViewport?.addEventListener("resize", resize);
    return () => { observer.disconnect(); window.visualViewport?.removeEventListener("resize", resize); };
  }, [ref, value, maxHeight]);
}

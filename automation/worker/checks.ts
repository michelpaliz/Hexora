import type { Page } from "@playwright/test";
import type { Finding } from "./reporting.js";
export async function checkLayout(page: Page): Promise<Finding[]> {
  return page.evaluate(() => {
    const findings: {
      severity: "failure" | "warning";
      kind: string;
      detail: string;
      measurements?: Record<string, number>;
    }[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 2)
      findings.push({
        severity: "failure",
        kind: "page-overflow",
        detail: "Document exceeds viewport width",
        measurements: {
          scrollWidth: document.documentElement.scrollWidth,
          viewportWidth: innerWidth,
        },
      });
    for (const img of document.images)
      if (
        (() => {
          const s = getComputedStyle(img), r = img.getBoundingClientRect();
          return (
            s.display !== "none" &&
            s.visibility !== "hidden" &&
            Number(s.opacity) !== 0 &&
            r.width > 0 &&
            r.height > 0 &&
            !img.closest('[hidden],[inert],[aria-hidden="true"]')
          );
        })() &&
        img.complete &&
        !img.naturalWidth
      )
        findings.push({
          severity: "failure",
          kind: "broken-image",
          detail: "Visible image failed to decode",
        });
    for (const el of document.querySelectorAll(
      "button,input,textarea,select,h1,h2,h3,p,label",
    )) {
      const r = el.getBoundingClientRect(),
        s = getComputedStyle(el);
      if (
        s.display === "none" ||
        s.visibility === "hidden" ||
        Number(s.opacity) === 0 ||
        r.width <= 0 ||
        r.height <= 0 ||
        el.closest('[hidden],[inert],[aria-hidden="true"]')
      )
        continue;
      let excluded = false;
      for (
        let parent: Element | null = el;
        parent && parent !== document.body;
        parent = parent.parentElement
      ) {
        const style = getComputedStyle(parent);
        if (
          ["auto", "scroll"].includes(style.overflowX) ||
          ["auto", "scroll"].includes(style.overflowY) ||
          parent.matches('[role="dialog"],dialog,[aria-hidden="true"]')
        ) {
          excluded = true;
          break;
        }
      }
      // Intentional scrollers, dialogs, ellipses and line clamps are excluded.
      if (
        excluded ||
        s.textOverflow === "ellipsis" ||
        (s.webkitLineClamp && s.webkitLineClamp !== "none")
      )
        continue;
      if (
        r.bottom > 0 &&
        r.top < innerHeight &&
        (r.right < -2 || r.left > innerWidth + 2)
      )
        findings.push({
          severity: "warning",
          kind: "outside-viewport",
          detail: `Potentially unreachable ${el.tagName.toLowerCase()}`,
          measurements: { left: r.left, right: r.right },
        });
      if (
        ["hidden", "clip"].includes(s.overflowY) &&
        el.scrollHeight > el.clientHeight + 3
      )
        findings.push({
          severity: "warning",
          kind: "clipped-content",
          detail: `Potentially clipped ${el.tagName.toLowerCase()}`,
          measurements: {
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
          },
        });
    }
    return findings.slice(0, 100);
  });
}

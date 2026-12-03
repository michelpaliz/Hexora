import type { Reply } from "./contracts";

/** Hide only a complete, exact text copy of the actionable menu. Keep raw history. */
export function guidedMessageText(
  message: string,
  menu: Reply["menu"],
): string {
  const labels = new Set(
    menu?.options
      .filter((option) => option.action.startsWith("__menu__:"))
      .map((option) => option.label.trim()),
  );
  if (!labels.size) return message;
  const lines = message.split("\n");
  const duplicates = new Set<number>();
  const found = new Set<string>();
  lines.forEach((line, index) => {
    const match = line.match(/^\s*(?:\d+[.)]|[-*])\s+(.+?)\s*$/);
    if (!match) return;
    const label = match[1].replace(/^\*\*(.*?)\*\*$/, "$1").trim();
    if (labels.has(label)) {
      duplicates.add(index);
      found.add(label);
    }
  });
  if (found.size !== labels.size) return message;
  return lines
    .filter((_, index) => !duplicates.has(index))
    .join("\n")
    .trim();
}

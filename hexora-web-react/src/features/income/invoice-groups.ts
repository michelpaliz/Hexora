import { newLine, type EditorLine } from "./document-contracts";
export type GroupKind = "date" | "unit" | "custom";
export const isGroup = (line: EditorLine) =>
  line.raw.type === "section" &&
  ["date", "unit", "custom"].includes(String(line.raw.groupKind));
export const inheritedField = (kind: unknown) =>
  kind === "date"
    ? "serviceDate"
    : kind === "unit"
      ? "conceptTitle"
      : undefined;
export function createInvoiceGroup(kind: GroupKind, value: string): EditorLine {
  const line = newLine("invoice");
  return {
    ...line,
    raw: {
      type: "section",
      blockId: line.key,
      groupKind: kind,
      ...(kind === "custom" ? {} : { groupValue: value }),
      title: value,
      isBillable: false,
    },
  };
}
export function inheritGroup(line: EditorLine, group?: EditorLine): EditorLine {
  const field =
    group?.raw.uiDerived && group.raw.groupKind === "custom"
      ? "customGroup"
      : inheritedField(group?.raw.groupKind);
  return {
    ...line,
    raw: {
      ...line.raw,
      parentGroupId: group?.raw.blockId ?? null,
      ...(group?.raw.uiDerived ? { uiDerivedMember: true } : {}),
      ...(field
        ? {
            [field]:
              group!.raw.groupKind === "custom"
                ? group!.raw.title
                : group!.raw.groupValue,
            ...(field === "serviceDate" ? { serviceDateCleared: false } : {}),
          }
        : {}),
    },
  };
}
export function updateInvoiceGroup(
  lines: EditorLine[],
  group: EditorLine,
  value: string,
) {
  const field =
    group.raw.uiDerived && group.raw.groupKind === "custom"
      ? "customGroup"
      : inheritedField(group.raw.groupKind);
  return lines.map((line) =>
    line.key === group.key
      ? {
          ...line,
          raw: {
            ...line.raw,
            title: value,
            ...(group.raw.groupKind === "custom" ? {} : { groupValue: value }),
          },
        }
      : field &&
          line.raw.parentGroupId === group.raw.blockId &&
          (!line.raw[field] ||
            line.raw[field] ===
              (group.raw.groupKind === "custom"
                ? group.raw.title
                : group.raw.groupValue))
        ? {
            ...line,
            raw: {
              ...line.raw,
              [field]: value,
              ...(field === "serviceDate" ? { serviceDateCleared: false } : {}),
            },
          }
        : line,
  );
}
export function removeInvoiceGroup(lines: EditorLine[], group: EditorLine) {
  return lines
    .filter((line) => line.key !== group.key)
    .map((line) =>
      line.raw.parentGroupId === group.raw.blockId
        ? { ...line, raw: { ...line.raw, parentGroupId: null } }
        : line,
    );
}
export function orderedInvoiceLines(lines: EditorLine[]) {
  const groups = new Set(lines.filter(isGroup).map((l) => l.raw.blockId));
  if (
    lines.some(
      (l) =>
        l.raw.parentGroupId && (!groups.has(l.raw.parentGroupId) || isGroup(l)),
    )
  )
    throw new Error("Invalid group membership");
  return lines
    .filter((l) => !l.raw.parentGroupId)
    .flatMap((l) =>
      isGroup(l)
        ? [
            l,
            ...lines.filter(
              (child) => child.raw.parentGroupId === l.raw.blockId,
            ),
          ]
        : [l],
    );
}
export function moveInvoiceSibling(
  lines: EditorLine[],
  key: string,
  delta: number,
) {
  const line = lines.find((l) => l.key === key)!;
  const siblings = lines.filter(
    (l) => (l.raw.parentGroupId || null) === (line.raw.parentGroupId || null),
  );
  const index = siblings.indexOf(line),
    other = siblings[index + delta];
  if (!other) return lines;
  const next = [...lines],
    a = next.indexOf(line),
    b = next.indexOf(other);
  [next[a], next[b]] = [next[b], next[a]];
  return orderedInvoiceLines(next);
}

export function moveInvoiceMember(
  lines: EditorLine[],
  key: string,
  parentGroupId?: string,
) {
  const line = lines.find((l) => l.key === key);
  if (
    !line ||
    isGroup(line) ||
    !["item", "note", "checklist"].includes(String(line.raw.type))
  )
    throw new Error("Invalid group member");
  if (
    parentGroupId &&
    !lines.some((l) => isGroup(l) && l.raw.blockId === parentGroupId)
  )
    throw new Error("Unknown group");
  return orderedInvoiceLines(
    lines.map((l) =>
      l.key === key
        ? { ...l, raw: { ...l.raw, parentGroupId: parentGroupId || null } }
        : l,
    ),
  );
}
export function matchingInvoiceGroup(
  lines: EditorLine[],
  kind: GroupKind,
  value: string,
) {
  return lines.find(
    (l) =>
      isGroup(l) &&
      l.raw.groupKind === kind &&
      String(kind === "custom" ? l.raw.title : l.raw.groupValue).trim() ===
        value.trim(),
  );
}

/** Presentation-only groups mirror the backend's adjacent-item runs. */
export function derivedInvoiceLines(
  lines: EditorLine[],
  mode: GroupKind,
  pending: EditorLine[] = [],
): EditorLine[] {
  const result: EditorLine[] = [];
  let value: string | null = null,
    header: EditorLine | undefined;
  const used = new Set<string>();
  for (const line of lines) {
    if (line.raw.type !== "item") {
      result.push(line);
      value = null;
      header = undefined;
      continue;
    }
    const next = String(
      mode === "date"
        ? line.raw.serviceDate || ""
        : mode === "unit"
          ? line.raw.conceptTitle || ""
          : line.raw.customGroup || "",
    ).trim();
    const key =
      mode === "date"
        ? next.slice(0, 10)
        : mode === "unit" && !/^[A-Za-z]{1,4}[-\s]?\d{1,4}[A-Za-z]?$/.test(next)
          ? ""
          : next;
    if (!header || key !== value) {
      value = key;
      const existing = pending.find(
        (g) =>
          !used.has(g.key) &&
          String(mode === "custom" ? g.raw.title : g.raw.groupValue) === key,
      );
      header = existing || {
        ...createInvoiceGroup(mode, key),
        key: `visual-${line.key}`,
        raw: {
          type: "section",
          blockId: `visual-${line.key}`,
          groupKind: mode,
          ...(mode === "custom" ? {} : { groupValue: key }),
          title: key,
        },
      };
      header = { ...header, raw: { ...header.raw, uiDerived: true } };
      used.add(header.key);
      result.push(header);
    }
    result.push({
      ...line,
      raw: {
        ...line.raw,
        parentGroupId: header.raw.blockId,
        uiDerivedMember: true,
      },
    });
  }
  return [
    ...result,
    ...pending
      .filter((g) => !used.has(g.key))
      .map((g) => ({ ...g, raw: { ...g.raw, uiDerived: true } })),
  ];
}
export function stripDerivedGroups(lines: EditorLine[]) {
  return lines
    .filter((l) => !isGroup(l))
    .map((l) => {
      if (!l.raw.uiDerivedMember) return l;
      const raw = { ...l.raw };
      delete raw.parentGroupId;
      delete raw.uiDerivedMember;
      return { ...l, raw };
    });
}

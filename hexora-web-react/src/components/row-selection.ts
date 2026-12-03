export type RowSelection = { ids: string[]; anchor: string | null };

export const emptyRowSelection: RowSelection = { ids: [], anchor: null };

/**
 * Desktop list selection: plain click selects one row, Ctrl/Cmd toggles,
 * Shift selects a range in the visible order, Ctrl/Cmd+Shift adds the range.
 */
export function nextRowSelection(
  current: RowSelection,
  orderedIds: string[],
  id: string,
  { additive, range }: { additive: boolean; range: boolean },
): RowSelection {
  const anchorIndex = current.anchor ? orderedIds.indexOf(current.anchor) : -1;
  const index = orderedIds.indexOf(id);
  if (range && anchorIndex >= 0 && index >= 0) {
    const ids = orderedIds.slice(
      Math.min(anchorIndex, index),
      Math.max(anchorIndex, index) + 1,
    );
    return {
      ids: additive ? [...new Set([...current.ids, ...ids])] : ids,
      anchor: current.anchor,
    };
  }
  return {
    ids: additive
      ? current.ids.includes(id)
        ? current.ids.filter((value) => value !== id)
        : [...current.ids, id]
      : [id],
    anchor: id,
  };
}

/** Drops hidden/removed rows; returns the same object when nothing changed. */
export function pruneRowSelection(
  current: RowSelection,
  visibleIds: Set<string>,
): RowSelection {
  const ids = current.ids.filter((id) => visibleIds.has(id));
  const anchor =
    current.anchor && visibleIds.has(current.anchor) ? current.anchor : null;
  return ids.length === current.ids.length && anchor === current.anchor
    ? current
    : { ids, anchor };
}

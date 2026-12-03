import { it, expect } from "vitest";
import { filterNotes, parseNotes } from "../src/features/notes/contracts";
const note = {
  id: "n1",
  groupId: "g1",
  title: "Call client",
  details: "Line one\nLine two",
  status: "todo",
  client: null,
  assignees: [{ id: "u1", name: "Alex" }],
  dueDate: null,
};
const response = {
  notes: [note],
  columnLimits: { todo: 3, in_progress: null, done: null },
};
it("preserves nullable relations, multiline details and board limits", () => {
  const data = parseNotes(response, "g1");
  expect(data.notes[0].details).toContain("\n");
  expect(data.notes[0].client).toBeNull();
  expect(data.columnLimits.todo).toBe(3);
});
it("preserves audited change reasons without inventing identities", () => {
  const data = parseNotes(
    {
      ...response,
      notes: [
        {
          ...note,
          changeHistory: [
            { reason: "Already notified", changedAt: "2026-11-23T12:00:00Z" },
          ],
        },
      ],
    },
    "g1",
  );
  expect(data.notes[0].changeHistory[0].reason).toBe("Already notified");
  expect(data.notes[0].updatedByUser).toBeUndefined();
});
it("rejects malformed states and cross-business notes", () => {
  expect(() => parseNotes(response, "other")).toThrow();
  expect(() =>
    parseNotes({ ...response, notes: [{ ...note, status: "unknown" }] }, "g1"),
  ).toThrow();
  expect(() =>
    parseNotes({ ...response, notes: [{ ...note, groupId: undefined }] }, "g1"),
  ).toThrow();
});
it("searches assignments and details while respecting status", () => {
  const notes = parseNotes(response, "g1").notes;
  expect(filterNotes(notes, "alex", "all")).toHaveLength(1);
  expect(filterNotes(notes, "line two", "todo")).toHaveLength(1);
  expect(filterNotes(notes, "alex", "done")).toHaveLength(0);
});

import {
  notePayload,
  noteLimits,
  parseNoteResult,
} from "../src/features/notes/contracts";
it("requires an audit reason for completion and reopening, without replacing relations", () => {
  const previous = parseNotes(response, "g1").notes[0];
  expect(() => notePayload({ title: " ", status: "todo" })).toThrow("title");
  expect(() =>
    notePayload({ title: "Call", status: "done" }, previous),
  ).toThrow("reason");
  expect(() =>
    notePayload(
      { title: "Call", status: "todo" },
      { ...previous, status: "done" },
    ),
  ).toThrow("reason");
  expect(
    notePayload(
      {
        title: " Call ",
        details: " Details ",
        status: "done",
        reason: " Finished ",
      },
      previous,
    ),
  ).toEqual({
    title: "Call",
    details: "Details",
    status: "done",
    reason: "Finished",
  });
});
it("validates advisory column limits and mutation identity", () => {
  expect(noteLimits({ todo: "3", in_progress: "", done: "" })).toEqual({
    todo: 3,
    in_progress: null,
    done: null,
  });
  for (const value of ["0", "-1", "1.5", "NaN"])
    expect(() => noteLimits({ todo: value })).toThrow();
  expect(() => parseNoteResult({ note }, "other")).toThrow();
  expect(() => parseNoteResult({ note }, "g1", "other")).toThrow();
});

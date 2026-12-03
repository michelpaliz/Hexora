import { describe, expect, it } from "vitest";
import {
  parseBankMatches,
  matchLinked,
} from "../src/features/bank/match-contracts";
const doc = { id: "i1", documentKind: "invoice", total: 60, currency: "EUR" };
const suggestion = {
  suggestionId: "s1",
  rank: 1,
  direction: "income",
  totalAmount: 60,
  amountDelta: 0,
  score: 0.9,
  documents: [doc],
  apply: { supported: true },
};
const response = {
  entryId: "e1",
  direction: "income",
  suggestions: [suggestion],
};
describe("bank suggested linking contracts", () => {
  it("preserves combinations and unsupported apply state", () => {
    const result = parseBankMatches(
      {
        ...response,
        suggestions: [
          {
            ...suggestion,
            apply: { supported: false },
            documents: [doc, { ...doc, id: "i2" }],
          },
        ],
      },
      "e1",
      false,
    );
    expect(result.suggestions[0].documents.map((d) => d.id)).toEqual([
      "i1",
      "i2",
    ]);
    expect(result.suggestions[0].apply.supported).toBe(false);
  });
  it("rejects another entry and wrong document direction", () => {
    expect(() => parseBankMatches(response, "e2", false)).toThrow();
    expect(() => parseBankMatches(response, "e1", true)).toThrow();
    expect(() =>
      parseBankMatches(
        {
          ...response,
          suggestions: [
            { ...suggestion, documents: [{ ...doc, documentKind: "expense" }] },
          ],
        },
        "e1",
        false,
      ),
    ).toThrow();
  });
  it("rejects duplicate documents, invalid confidence and ambiguous candidates", () => {
    for (const suggestions of [
      [{ ...suggestion, documents: [doc, doc] }],
      [{ ...suggestion, score: 90 }],
      [suggestion, suggestion],
    ])
      expect(() =>
        parseBankMatches({ ...response, suggestions }, "e1", false),
      ).toThrow();
  });
  it("preserves existing-link warnings and empty results", () => {
    const result = parseBankMatches(
      {
        ...response,
        suggestions: [
          { ...suggestion, documents: [{ ...doc, linkedEntryId: "other" }] },
        ],
      },
      "e1",
      false,
    );
    expect(matchLinked(result.suggestions[0])).toBe(true);
    expect(
      parseBankMatches(
        { entryId: "e1", direction: "unknown", suggestions: [] },
        "e1",
        false,
      ).suggestions,
    ).toEqual([]);
  });
});

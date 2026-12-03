import {
  recurrenceFrequency,
  recurrenceCalendarDate,
} from "../src/features/recurrences/detail-format";
import { describe, expect, it } from "vitest";
import {
  newForm,
  parseSeries,
  parseSeriesList,
  payload,
  revision,
} from "../src/features/recurrences/contracts";
const source = {
  id: "r",
  groupId: "g",
  clientId: "c",
  name: "Garden",
  status: "active",
  frequency: "monthly",
  startDate: "2026-12-01T00:00:00.000Z",
  timezone: "Europe/Madrid",
  timeOfDay: "09:00",
  lines: [
    { description: "Maintenance", quantity: 1, unitPrice: 100, taxRate: 21 },
  ],
  totals: { total: 121 },
};
function valid() {
  return {
    ...newForm(),
    clientId: "c",
    name: "Garden",
    startDate: "2026-12-01",
    lines: [
      {
        description: "Maintenance",
        quantity: "2",
        unitPrice: "12,50",
        taxRate: "21",
        unit: "hour",
      },
    ],
  };
}
describe("recurring invoices", () => {
  it("rejects tenant and identity mismatches and invalid wire totals", () => {
    expect(() => parseSeries(source, "other")).toThrow();
    expect(() => parseSeries(source, "g", "other")).toThrow();
    expect(() =>
      parseSeriesList(
        { series: [{ ...source, totals: { total: "unknown" } }] },
        "g",
      ),
    ).toThrow();
    expect(parseSeriesList({ series: [source] }, "g")[0].totals?.total).toBe(
      121,
    );
  });
  it("normalizes the legacy quarterly spelling without inventing unknown frequencies", () => {
    expect(
      parseSeries({ ...source, frequency: "trimestal" }, "g").frequency,
    ).toBe("trimestral");
    expect(() =>
      parseSeries({ ...source, frequency: "sometimes" }, "g"),
    ).toThrow();
  });
  it("sends local dates, zone and decimal inputs while leaving totals to the server", () => {
    const body = payload(
      {
        ...valid(),
        exceptions: "2026-12-15, 2026-12-15",
        invoiceDateMode: "offset_days",
        invoiceDateOffsetDays: "-3",
      },
      "g",
      true,
    );
    expect(body).toMatchObject({
      startDate: "2026-12-01",
      timezone: "Europe/Madrid",
      timeOfDay: "09:00",
      invoiceDateOffsetDays: -3,
      exceptions: ["2026-12-15"],
    });
    expect(body.lines?.[0]).toMatchObject({ quantity: 2, unitPrice: 12.5 });
    expect(body).not.toHaveProperty("totals");
  });
  it("rejects invalid dates, zones, frequency-dependent days and numbers", () => {
    for (const patch of [
      { startDate: "2026-02-30" },
      { timezone: "No/Zone" },
      { endType: "date", endDate: "2026-11-30" },
      { frequency: "weekly", billDay: "7" },
      { billDay: "32" },
      { interval: "0" },
      { count: "1.5", endType: "count" },
      { invoiceDateMode: "offset_days", invoiceDateOffsetDays: "366" },
      { exceptions: "bad" },
    ])
      expect(() => payload({ ...valid(), ...patch }, "g")).toThrow();
  });
  it("editing schedules does not resend line amounts or alter the client", () => {
    const form = newForm(
      parseSeries(
        { ...source, discountAmount: 5, invoiceTimeOfDay: "10:45" },
        "g",
      ),
    );
    const body = payload({ ...form, interval: "2" }, "g");
    expect(body).not.toHaveProperty("lines");
    expect(body).not.toHaveProperty("clientId");
    expect(body).toMatchObject({
      discountAmount: 5,
      invoiceTimeOfDay: "10:45",
      interval: 2,
    });
    expect(payload(form, "g", true).lines).toHaveLength(1);
  });
  it("detects concurrent changes to the rule and preserves zero totals", () => {
    const row = parseSeries({ ...source, totals: { total: 0 } }, "g");
    expect(row.totals?.total).toBe(0);
    expect(revision(row)).not.toBe(revision({ ...row, interval: 2 }));
  });
});

it("clears cached line totals only when numeric inputs change and keeps line identity after removal", () => {
  const row = parseSeries(
    {
      ...source,
      lines: [
        {
          description: "A",
          quantity: 1,
          unitPrice: 100,
          taxRate: 21,
          lineSubtotal: 100,
          lineTax: 21,
          lineTotal: 121,
          unitLabel: "custom A",
        },
        {
          description: "B",
          quantity: 1,
          unitPrice: 50,
          taxRate: 21,
          lineSubtotal: 50,
          lineTax: 10.5,
          lineTotal: 60.5,
          unitLabel: "custom B",
        },
      ],
    },
    "g",
  );
  const form = newForm(row);
  form.lines = [{ ...form.lines[1], unitPrice: "75", numericDirty: true }];
  form.linesDirty = true;
  const body = payload(form, "g");
  expect(body.lines?.[0]).toMatchObject({
    description: "B",
    unitPrice: 75,
    unitLabel: "custom B",
  });
  expect(body.lines?.[0]).not.toHaveProperty("lineTotal");
  expect(body.lines?.[0]).not.toHaveProperty("lineSubtotal");
  expect(payload(newForm(row), "g", true).lines?.[0]).toHaveProperty(
    "lineTotal",
    121,
  );
});

it("formats recurrence intervals as natural language without changing scheduling", () => {
  expect(recurrenceFrequency("monthly", 1, "es")).toBe("Cada mes");
  expect(recurrenceFrequency("monthly", 2, "en")).toBe("Every 2 months");
  expect(recurrenceFrequency("bimensual", 2, "es")).toBe("Cada 4 meses");
  expect(recurrenceFrequency("trimestral", 1, "en")).toBe("Every 3 months");
  expect(recurrenceFrequency("yearly", 1, "en")).toBe("Every year");
  expect(recurrenceCalendarDate("2026-12-01T00:00:00Z", "en-US")).toBe(
    "Dec 1, 2026",
  );
  expect(recurrenceCalendarDate(null, "es")).toBe("—");
});

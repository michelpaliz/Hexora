import { describe, expect, it } from "vitest";
import {
  canBrowseWorkers,
  filterWorkers,
  parseWorkers,
  workerName,
} from "../src/features/workers/contracts";
const worker = {
  id: "w1",
  groupId: "g1",
  status: "active",
  displayName: null,
  roleTag: "Electrician",
  externalId: "EXT-1",
};
describe("worker directory", () => {
  it("validates identity, business and status without manufacturing missing account state", () => {
    const parsed = parseWorkers([worker], "g1")[0];
    expect(workerName(parsed)).toBe("EXT-1");
    expect(parsed.hasAccount).toBeUndefined();
    expect(() => parseWorkers([worker], "g2")).toThrow();
    expect(() =>
      parseWorkers([{ ...worker, status: "unknown" }], "g1"),
    ).toThrow();
    expect(() => parseWorkers([{ ...worker, id: undefined }], "g1")).toThrow();
    expect(() => parseWorkers({}, "g1")).toThrow();
  });
  it("searches the full list and uses account names for linked workers", () => {
    const workers = parseWorkers(
      [
        worker,
        {
          ...worker,
          id: "w2",
          externalId: null,
          account: { username: "maria" },
        },
      ],
      "g1",
    );
    expect(workerName(workers[1])).toBe("maria");
    expect(filterWorkers(workers, " MARIA ")).toHaveLength(1);
    expect(filterWorkers(workers, "electrician")).toHaveLength(2);
    expect(filterWorkers(workers, "EXT-1")).toHaveLength(1);
  });
  it("requires administrator membership or explicit scoped worker permission, not a title", () => {
    expect(canBrowseWorkers("owner", "g1")).toBe(true);
    expect(canBrowseWorkers("member", "g1")).toBe(false);
    expect(canBrowseWorkers("supervisor", "g1")).toBe(false);
    expect(canBrowseWorkers(undefined, "g1")).toBe(false);
    expect(
      canBrowseWorkers("owner", "g1", { companyId: "g1", permissions: [] }),
    ).toBe(false);
    expect(
      canBrowseWorkers("member", "g1", {
        companyId: "g1",
        permissions: ["time_tracking:read"],
      }),
    ).toBe(true);
    expect(
      canBrowseWorkers("member", "g1", {
        companyId: "g2",
        permissions: ["time_tracking:manage"],
      }),
    ).toBe(false);
  });
});

import {
  partnerRole,
  monthRange,
  parseEntries,
  workerPayload,
} from "../src/features/workers/contracts";
it("classifies partners by linked membership, never operational title", () => {
  const [external, linked] = parseWorkers(
    [
      { ...worker, operationalRole: "supervisor" },
      { ...worker, id: "w2", userId: "u2" },
    ],
    "g1",
  );
  expect(partnerRole(external, { ownerId: "u2" })).toBeNull();
  expect(partnerRole(linked, { ownerId: "u2" })).toBe("owner");
  expect(partnerRole(linked, { userRoles: { u2: "co-admin" } })).toBe(
    "co-admin",
  );
  expect(partnerRole(linked, { userRoles: { u2: "member" } })).toBeNull();
});
it("rolls month ranges across years and rejects invalid periods and foreign entries", () => {
  expect(monthRange("2026-12")).toEqual({
    from: "2026-12-01T00:00:00.000Z",
    to: "2027-01-01T00:00:00.000Z",
  });
  expect(() => monthRange("2026-13")).toThrow();
  expect(() =>
    parseEntries(
      [
        {
          groupId: "g2",
          workerId: "w1",
          startedAt: "2026-12-01",
          endedAt: "2026-12-02",
          durationMinutes: 60,
        },
      ],
      "g1",
      "w1",
    ),
  ).toThrow();
});
it("preserves zero pay rates and rejects invalid worker inputs before saving", () => {
  const values = {
    displayName: "Amir",
    defaultHourlyRate: "0",
    currency: "EUR",
    status: "active",
    operationalRole: "worker",
  };
  expect(workerPayload(values).defaultHourlyRate).toBe(0);
  expect(
    workerPayload({ ...values, defaultHourlyRate: "", currency: "" }).currency,
  ).toBeNull();
  expect(() => workerPayload({ ...values, defaultHourlyRate: "-6" })).toThrow();
  expect(() => workerPayload({ ...values, displayName: " " })).toThrow();
});

import {
  parseWorkerTotals,
  timeEntryPayload,
  workerMonthRange,
} from "../src/features/workers/contracts";
it("accepts Flutter legacy time rows and open entries, deducting breaks only for derived durations", () => {
  const rows = parseEntries(
    [
      {
        id: "old",
        worker_id: "w1",
        start: "2026-12-01T08:00:00Z",
        end: "2026-12-01T10:00:00Z",
        breakMinutes: 30,
      },
      {
        id: "rounded",
        groupId: "g1",
        workerId: "w1",
        startedAt: "2026-12-01T08:00:00Z",
        endedAt: "2026-12-01T10:00:00Z",
        breakMinutes: 30,
        durationMinutes: 85,
      },
      { workerId: "w1", startedAt: "2026-12-01T08:00:00Z", endedAt: null },
    ],
    "g1",
    "w1",
  );
  expect(rows.map((r) => r.durationMinutes)).toEqual([90, 85, null]);
  expect(() =>
    parseEntries([{ workerId: "w2", startedAt: "2026-12-01" }], "g1", "w1"),
  ).toThrow();
  expect(() =>
    parseEntries([{ workerId: "w1", startedAt: "invalid" }], "g1", "w1"),
  ).toThrow();
});
it("accepts numeric totals strings without accepting foreign workers or malformed money", () => {
  const totals = {
    totalHours: "2.50",
    totalPay: "25.00",
    advanceAmount: "0",
    netPay: "25",
    currency: "EUR",
  };
  expect(parseWorkerTotals(totals, "w1").totalPay).toBe(25);
  expect(() =>
    parseWorkerTotals({ ...totals, workerId: "w2" }, "w1"),
  ).toThrow();
  expect(() => parseWorkerTotals({ ...totals, totalPay: "" }, "w1")).toThrow();
});
it("uses local calendar boundaries and validates entry writes without sending pay snapshots", () => {
  const range = workerMonthRange("2026-12");
  expect(new Date(range.from).getDate()).toBe(1);
  expect(new Date(range.to).getMonth()).toBe(0);
  const values = {
    startedAt: "2026-12-01T08:00",
    endedAt: "2026-12-01T10:00",
    breakMinutes: "30",
    notes: "Site work",
  };
  expect(timeEntryPayload(values, "w1")).toMatchObject({
    workerId: "w1",
    breakMinutes: 30,
    notes: "Site work",
  });
  expect(timeEntryPayload(values, "w1")).not.toHaveProperty("payRate");
  expect(() =>
    timeEntryPayload({ ...values, endedAt: values.startedAt }, "w1"),
  ).toThrow();
  expect(() =>
    timeEntryPayload({ ...values, breakMinutes: "121" }, "w1"),
  ).toThrow();
});

import { parseHoursImport } from "../src/features/workers/contracts";
it("rejects foreign import previews and preserves validation issues for review", () => {
  const preview = {
    ok: true,
    worker: { id: "w1" },
    month: "2026-12",
    warnings: ["Review times"],
    invalidRowCount: 1,
    entries: [
      {
        rowNumber: 2,
        date: "2026-12-01",
        startTime: "08:00",
        endTime: "",
        startedAt: null,
        endedAt: null,
        breakMinutes: 0,
        issues: ["Missing end"],
      },
    ],
  };
  expect(parseHoursImport(preview, "w1", "2026-12").entries[0].issues).toEqual([
    "Missing end",
  ]);
  expect(() => parseHoursImport(preview, "w2", "2026-12")).toThrow();
  expect(() => parseHoursImport(preview, "w1", "2027-01")).toThrow();
});

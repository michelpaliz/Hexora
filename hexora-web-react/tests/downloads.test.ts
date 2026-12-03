import { describe, it, expect } from "vitest";
import {
  fileKind,
  jobName,
  jobStatus,
  parseDownloadJobs,
  resolveDownload,
  type DownloadJob,
} from "../src/features/downloads/contracts";

const tr = (_es: string, en: string) => en;
const job = (patch: Record<string, unknown> = {}) =>
  ({ id: "j1", groupId: "g1", jobType: "invoice_pdf", status: "ready", canDownload: true, createdAt: "2026-12-03T10:00:00Z", ...patch }) as unknown;

describe("download jobs", () => {
  it("keeps only the active business's valid jobs, newest first", () => {
    const list = parseDownloadJobs(
      { jobs: [job({ id: "old", createdAt: "2026-12-01T10:00:00Z" }), job({ id: "other", groupId: "g2" }), { broken: true }, job({ _id: "new", id: undefined, createdAt: "2026-12-03T11:00:00Z" })] },
      "g1",
    );
    expect(list.map((j) => j.id)).toEqual(["new", "old"]);
  });
  it("labels jobs like Flutter and infers file kinds", () => {
    const [pdf, zip, bank, unknown] = parseDownloadJobs(
      { jobs: [
        job({ id: "a", params: { invoiceNumber: "F-12" }, createdAt: "2026-12-03T12:00:00Z" }),
        job({ id: "b", jobType: "invoice_zip", createdAt: "2026-12-03T11:00:00Z" }),
        job({ id: "c", jobType: "bank_transactions_excel", params: { amountType: "expense" }, createdAt: "2026-12-03T10:00:00Z" }),
        job({ id: "d", jobType: "something_new", fileName: "report.csv", status: "expired", createdAt: "2026-12-03T09:00:00Z" }),
      ] },
      "g1",
    ) as DownloadJob[];
    expect(jobName(pdf, tr, "en")).toBe("Invoice F-12");
    expect(jobName(zip, tr, "en")).toMatch(/^Invoices · Dec 3, 2026$/);
    expect(jobName(bank, tr, "en")).toBe("Bank expenses");
    expect(jobName(unknown, tr, "en")).toBe("report.csv");
    expect([fileKind(pdf), fileKind(zip), fileKind(bank), fileKind(unknown)]).toEqual(["PDF", "ZIP", "XLSX", "CSV"]);
    expect(jobStatus(unknown, tr)).toBe("Expired");
  });
  it("sends credentials only to same-origin API paths and refuses unsafe URLs", () => {
    const origin = "https://app.hexora.test";
    const [j] = parseDownloadJobs({ jobs: [job()] }, "g1");
    expect(resolveDownload(j, origin)).toEqual({ kind: "api", path: "/downloads/j1/file" });
    expect(resolveDownload({ ...j, downloadUrl: "/api/downloads/j1/file?v=2" }, origin)).toEqual({ kind: "api", path: "/downloads/j1/file?v=2" });
    expect(resolveDownload({ ...j, downloadUrl: `${origin}/api/x` }, origin)).toEqual({ kind: "api", path: "/x" });
    expect(resolveDownload({ ...j, downloadUrl: "https://files.blob.test/f.pdf?sig=1" }, origin)).toEqual({ kind: "external", url: "https://files.blob.test/f.pdf?sig=1" });
    for (const bad of ["http://files.blob.test/f.pdf", "javascript:alert(1)", `${origin}/not-api/f.pdf`, "data:text/plain,hi"])
      expect(() => resolveDownload({ ...j, downloadUrl: bad }, origin)).toThrow();
  });
});

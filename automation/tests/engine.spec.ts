import { test, expect } from "@playwright/test";
import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { harness, smokeFlow } from "./harness.js";
import { runAudit } from "../worker/execution.js";
import { checkLayout } from "../worker/checks.js";
import { protect } from "../worker/browser.js";
import { flowSchema } from "../flows/schema.js";
import { root } from "../config/environments.js";

test("three viewports, real harness login, state reuse, metadata, duplicates and reports", async () => {
  const h = await harness();
  try {
    const report = await runAudit(h.config, smokeFlow);
    expect(report.status, JSON.stringify(report.findings)).toBe("completed");
    expect(report.screenshots).toHaveLength(6);
    expect(report.screenshots.filter((s) => s.duplicateOf)).toHaveLength(3);
    expect(h.counts()).toEqual({ logins: 1, writes: 0 });
    for (const shot of report.screenshots) {
      expect(shot.hash).toMatch(/^[a-f0-9]{64}$/);
      expect(shot.bytes).toBeGreaterThan(0);
      expect((await stat(shot.path)).mode & 0o077).toBe(0);
      expect(
        JSON.parse(await readFile(shot.path.replace(".png", ".json"), "utf8"))
          .viewport,
      ).toEqual(shot.viewport);
    }
    const json = await readFile(
      join(h.config.reports, report.auditId + ".json"),
      "utf8",
    );
    expect(json).not.toContain(h.config.password);
    expect(json).not.toContain("accessToken");
    expect(
      await readFile(join(h.config.reports, report.auditId + ".md"), "utf8"),
    ).toContain("../screenshots/");
    h.expire();
    const retry = await runAudit(
      { ...h.config, devices: ["mobile"] },
      smokeFlow,
    );
    expect(retry.screenshots).toHaveLength(2);
    expect(h.counts().logins).toBe(2);
    // Expired profile HTTP 401 remains an accurately reported diagnostic.
    expect(retry.findings.some((f) => f.kind === "http-error")).toBe(true);
  } finally {
    await h.close();
  }
});

test("isolation failure prevents authentication; screenshot cap stops captures", async () => {
  const h = await harness();
  try {
    const capped = await runAudit(
      { ...h.config, devices: ["mobile"], maxScreenshots: 1 },
      smokeFlow,
    );
    expect(capped.status).toBe("failed");
    expect(capped.screenshots).toHaveLength(1);
    h.deny();
    const before = h.counts();
    const denied = await runAudit(h.config, smokeFlow);
    expect(denied.status).toBe("failed");
    expect(denied.screenshots).toHaveLength(0);
    expect(h.counts()).toEqual(before);
  } finally {
    await h.close();
  }
});

test("timeouts, cancellation and missing expected state release browser and lock", async () => {
  const h = await harness();
  try {
    const waiting = flowSchema.parse({
      ...smokeFlow,
      steps: [
        {
          id: "missing",
          action: "wait",
          timeout: 10000,
          target: { role: "button", name: "Never exists" },
        },
      ],
    });
    const timed = await runAudit(
      { ...h.config, devices: ["mobile"], duration: 2500 },
      waiting,
    );
    expect(timed.status).toBe("timed-out");
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 2500);
    try {
      const cancelled = await runAudit(
        { ...h.config, devices: ["mobile"] },
        waiting,
        abort.signal,
      );
      expect(cancelled.status).toBe("cancelled");
    } finally {
      clearTimeout(timer);
    }
    const recovery = await runAudit(
      { ...h.config, devices: ["mobile"] },
      smokeFlow,
    );
    expect(recovery.status).toBe("completed");
    expect(await readdir(join(root, "artifacts"))).not.toContain(".audit.lock");
  } finally {
    await h.close();
  }
});

test("network interception blocks writes and external URLs before reaching server", async ({
  browser,
}) => {
  const h = await harness(),
    context = await browser.newContext({ serviceWorkers: "block" }),
    findings: any[] = [];
  try {
    await protect(context, h.config, (f) => findings.push(f));
    const page = await context.newPage();
    await page.goto(h.origin);
    await page.evaluate(async () => {
      for (const url of [
        "/api/invoices/qa/issue",
        "https://hexora.dev/api/auth/login",
      ])
        await fetch(url, { method: "POST" }).catch(() => {});
    });
    expect(h.counts().writes).toBe(0);
    expect(findings.filter((f) => f.kind === "blocked-request")).toHaveLength(
      2,
    );
    await expect(page.goto(h.origin + "/redirect")).rejects.toThrow();
    expect(findings.some((f) => f.kind === "blocked-redirect")).toBe(true);
  } finally {
    await context.close();
    await h.close();
  }
});

test("layout checks detect real overflow and broken images while excluding intentional scrollers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(
    '<div style="width:100%;overflow:auto"><table style="width:1000px"><tr><td><button>Scrollable table</button></td></tr></table></div><p style="height:10px;overflow:hidden">Potential clipping<br>second line</p><img width="20" height="20" src="data:image/png;base64,invalid">',
  );
  await page.waitForFunction(() =>
    Array.from(document.images).every((i) => i.complete),
  );
  let findings = await checkLayout(page);
  expect(findings.some((f) => f.kind === "page-overflow")).toBe(false);
  expect(findings.some((f) => f.kind === "broken-image")).toBe(true);
  expect(findings.some((f) => f.kind === "clipped-content")).toBe(true);
  await page.setContent('<div style="width:1000px">Overflow</div>');
  findings = await checkLayout(page);
  expect(findings.some((f) => f.kind === "page-overflow")).toBe(true);
});

test("storage budget prevents browser work and trace is opt-in", async () => {
  const h = await harness();
  try {
    const denied = await runAudit(
      { ...h.config, maxBytes: 1, devices: ["mobile"] },
      smokeFlow,
    );
    expect(denied.status).toBe("failed");
    expect(h.counts().logins).toBe(0);
    const trace = await runAudit(
      { ...h.config, trace: true, devices: ["mobile"] },
      smokeFlow,
    );
    expect(trace.status).toBe("completed");
    expect(
      (await stat(join(root, "artifacts", "logs", trace.auditId, "mobile.zip")))
        .size,
    ).toBeGreaterThan(0);
  } finally {
    await h.close();
  }
});

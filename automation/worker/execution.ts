import { chromium, expect, type Page, type Browser } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { rm, chmod } from "node:fs/promises";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { verifyIsolation, root, type Config } from "../config/environments.js";
import { viewports, type Device } from "../config/viewports.js";
import {
  flowSchema,
  type Target,
  type Flow,
  type Step,
} from "../flows/schema.js";
import { acquireLock, capture, diskBytes, privateDir } from "./artifacts.js";
import { authenticate, protect } from "./browser.js";
import { checkLayout } from "./checks.js";
import { writeReport, type Report } from "./reporting.js";
export function locator(page: Page, target: Target, c: Config) {
  const scope = target.scope
    ? page.locator(
        {
          editor: ".document-editor",
          detail: ".document-drawer",
          footer: ".document-footer",
        }[target.scope],
      )
    : page;
  if (target.component)
    return scope
      .locator(
        {
          "pdf-page": ".hexora-pdf-page canvas",
          "mobile-steps": '.mobile-step-summary[aria-expanded="false"]',
          "manual-mode": ".workflow-methods button",
        }[target.component],
      )
      .filter(target.component === "manual-mode" ? { hasText: /^Manual$/ } : {})
      .first();
  if (target.label)
    return scope.getByLabel(expand(target.label, c), { exact: true });
  if (target.testId) return scope.getByTestId(target.testId);
  if (target.nameIncludes)
    return scope
      .getByRole(target.role!, {
        name: new RegExp(
          expand(target.nameIncludes, c).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        ),
      })
      .first();
  return scope
    .getByRole(target.role!, {
      name: expand(target.name!, c),
      exact: true,
    })
    .first();
}
function expand(value: string, c: Config) {
  return value.replace(
    /\{\{(invoiceNumber|clientId)\}\}/g,
    (_, key: "invoiceNumber" | "clientId") => c[key],
  );
}
async function execute(page: Page, step: Step, c: Config) {
  const timeout = step.timeout ?? c.navigationTimeout;
  if (step.action === "navigate") {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await page.goto(new URL(step.route, c.baseURL).href, {
          timeout,
          waitUntil: "domcontentloaded",
        });
        if (response && !response.ok())
          throw new Error("Navigation HTTP failure");
        break;
      } catch (error) {
        if (attempt >= c.retries) throw error;
      }
    }
  } else if (step.action === "screenshot") {
    await expect(locator(page, step.ready, c)).toBeVisible({ timeout });
    // No networkidle dependency: polling/event streams must not stall screenshots.
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      );
    });
  } else {
    const el = locator(page, step.target, c);
    if (step.action === "verify" || step.action === "wait")
      await expect(el).toBeVisible({ timeout });
    else if (step.action === "fill")
      await el.fill(expand(step.value, c), { timeout });
    else if (step.action === "select")
      await el.selectOption(expand(step.value, c), { timeout });
    else if (step.action === "scroll")
      await el.scrollIntoViewIfNeeded({ timeout });
    else await el.click({ timeout });
  }
}
export async function runAudit(
  config: Config,
  definition: Flow,
  signal?: AbortSignal,
): Promise<Report> {
  const flow = flowSchema.parse(definition),
    c = config;
  if (
    !flow.enabled ||
    !flow.environments.includes(c.environment) ||
    c.devices.some((d) => !flow.viewports.includes(d))
  )
    throw new Error("Flow unavailable in selected environment/viewports");
  const release = await acquireLock();
  const started = performance.now();
  const report: Report = {
    schemaVersion: 1,
    auditId: `audit-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`,
    name: flow.name,
    moduleId: flow.moduleId,
    flowId: flow.id,
    environment: c.environment,
    status: "pending",
    startedAt: new Date().toISOString(),
    devices: c.devices,
    screenshots: [],
    findings: [],
    steps: [],
    limitations: [
      "Viewport simulation is not physical-device testing or a comprehensive accessibility/visual review.",
      "Clipping/outside-viewport checks are heuristic warnings; scroll containers and dialogs are excluded.",
      "No AI analysis, visual scoring, automatic repairs, persistent scheduling or dashboard.",
      "Backend isolation attestation is an operator-controlled prerequisite, not a database security audit.",
    ],
  };
  let browser: Browser | undefined,
    timedOut = false,
    cancelled = false;
  const deadline = new AbortController();
  let phase = "preflight";
  const stop = () => {
    cancelled = true;
    deadline.abort();
    void browser?.close().catch(() => {});
  };
  const timer = setTimeout(() => {
    timedOut = true;
    deadline.abort();
    void browser?.close().catch(() => {});
  }, c.duration);
  signal?.addEventListener("abort", stop, { once: true });
  const checkStop = () => {
    if (timedOut || cancelled || signal?.aborted)
      throw new Error("Execution stopped");
  };
  let device: Device | undefined, stepId: string | undefined;
  try {
    checkStop();
    await privateDir(c.reports);
    if ((await diskBytes()) + 1024 * 1024 > c.maxBytes)
      throw new Error("Artifact storage exhausted");
    await writeReport(report, c.reports);
    await verifyIsolation(c, deadline.signal);
    checkStop();
    report.status = "running";
    await writeReport(report, c.reports);
    phase = "browser launch";
    browser = await chromium.launch({
      headless: c.headless,
      timeout: Math.min(c.navigationTimeout, c.duration),
    });
    checkStop();
    for (device of c.devices) {
      checkStop();
      const context = await browser.newContext({
        viewport: viewports[device],
        isMobile: viewports[device].width < 768,
        hasTouch: viewports[device].width < 768,
        locale: "en-GB",
        reducedMotion: "reduce",
        serviceWorkers: "block",
        acceptDownloads: false,
      });
      const record = (f: Report["findings"][number]) => {
        if (report.findings.length < 500)
          report.findings.push({ ...f, device, stepId });
      };
      let traceStarted = false;
      try {
        await protect(context, c, record);
        const page = await context.newPage();
        page.setDefaultTimeout(c.navigationTimeout);
        page.setDefaultNavigationTimeout(c.navigationTimeout);
        // Never persist raw browser messages, response bodies, credentials or URLs with query strings.
        page.on("console", (m) => {
          if (m.type() === "error")
            record({
              severity: "failure",
              kind: "console-error",
              detail:
                "Browser console error (raw payload intentionally omitted)",
            });
        });
        page.on("pageerror", () =>
          record({
            severity: "failure",
            kind: "uncaught-exception",
            detail: "Unhandled JavaScript exception (raw payload omitted)",
          }),
        );
        page.on("response", (r) => {
          if (r.status() >= 400)
            record({
              severity: "failure",
              kind: "http-error",
              detail: `HTTP ${r.status()} from ${new URL(r.url()).pathname.startsWith("/api/") ? "API" : "page/resource"}`,
            });
        });
        page.on("requestfailed", (request) => {
          if (request.failure()?.errorText === "net::ERR_ABORTED") return;
          record({
            severity: "warning",
            kind: "network-failure",
            detail: "Network request failed or was blocked",
          });
        });
        page.on("popup", (popup) => {
          record({
            severity: "failure",
            kind: "unexpected-popup",
            detail: "Popup closed by audit policy",
          });
          void popup.close();
        });
        page.on("dialog", (dialog) => {
          if (dialog.type() === "beforeunload") void dialog.accept();
          else {
            record({
              severity: "failure",
              kind: "unexpected-dialog",
              detail: "Unexpected browser dialog dismissed",
            });
            void dialog.dismiss();
          }
        });
        phase = "test account authentication and synthetic business selection";
        await authenticate(page, c);
        phase = "flow execution";
        checkStop();
        // Trace only explicitly requested, after login; traces still contain sensitive session/network data.
        if (c.trace) {
          await context.tracing.start({
            screenshots: false,
            snapshots: true,
            sources: false,
          });
          traceStarted = true;
        }
        let aborted = false;
        for (const step of flow.steps) {
          stepId = step.id;
          if (aborted) {
            report.steps.push({
              device,
              stepId,
              status: "skipped",
              reason: "Earlier required step failed",
            });
            continue;
          }
          checkStop();
          try {
            if (
              step.optional &&
              "target" in step &&
              !(await locator(page, step.target, c).isVisible())
            ) {
              report.steps.push({
                device,
                stepId,
                status: "skipped",
                reason: step.reason,
              });
              continue;
            }
            await execute(page, step, c);
            checkStop();
            if (step.action === "screenshot") {
              await capture(
                page,
                c,
                flow,
                report,
                device,
                step.id,
                step.state,
                step.fullPage,
              );
              for (const f of await checkLayout(page)) record(f);
            }
            report.steps.push({ device, stepId, status: "completed" });
          } catch {
            checkStop();
            record({
              severity: "failure",
              kind:
                step.action === "navigate"
                  ? "navigation-failure"
                  : "step-failure",
              detail: `${step.action} failed; verify prerequisite data, expected interface state and screenshot/storage limits`,
            });
            report.steps.push({
              device,
              stepId,
              status: "failed",
              reason: "Action or expected state failed (raw payload omitted)",
            });
            if (step.failure === "abort") aborted = true;
          }
          await writeReport(report, c.reports);
        }
      } finally {
        if (traceStarted && !timedOut && !cancelled) {
          const dir = join(root, "artifacts", "logs", report.auditId);
          await privateDir(dir);
          const tracePath = join(dir, `${device}.zip`);
          await context.tracing.stop({ path: tracePath }).catch(() => {});
          await chmod(tracePath, 0o600).catch(() => {});
          if ((await diskBytes()) + 1024 * 1024 > c.maxBytes) {
            await rm(tracePath, { force: true });
            record({
              severity: "failure",
              kind: "storage-limit",
              detail:
                "Trace discarded because it exceeded artifact storage budget",
            });
          }
        }
        await context.close().catch(() => {});
      }
    }
    report.status = report.findings.some((f) => f.severity === "failure")
      ? "failed"
      : report.findings.length ||
          report.steps.some((s) => s.status === "skipped")
        ? "completed-with-warnings"
        : "completed";
  } catch {
    report.status = timedOut
      ? "timed-out"
      : cancelled || signal?.aborted
        ? "cancelled"
        : "failed";
    report.findings.push({
      severity: "failure",
      kind: "execution-failure",
      device,
      stepId,
      detail: `Execution stopped during ${phase}. Check isolation marker, account/business, permissions, browser installation and resource limits. Raw error omitted.`,
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
    await browser?.close().catch(() => {});
    report.completedAt = new Date().toISOString();
    report.durationMs = Math.round(performance.now() - started);
    // Account for remaining steps even if authentication, cancellation or preflight failed.
    for (const d of c.devices)
      for (const s of flow.steps)
        if (!report.steps.some((x) => x.device === d && x.stepId === s.id))
          report.steps.push({
            device: d,
            stepId: s.id,
            status: "skipped",
            reason: "Execution stopped before this step",
          });
    try {
      await privateDir(c.reports);
      await writeReport(report, c.reports);
    } finally {
      await release();
    }
  }
  return report;
}

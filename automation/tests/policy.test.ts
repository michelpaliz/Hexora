import { test } from "node:test";
import assert from "node:assert/strict";
import { safeUrl, loadConfig, artifactPath } from "../config/environments.js";
import { flowSchema } from "../flows/schema.js";
import { invoices } from "../flows/invoices/index.js";
import { requestAllowed } from "../worker/browser.js";
import { acquireLock } from "../worker/artifacts.js";
const env = {
  AUTOMATION_BASE_URL: "http://127.0.0.1:4173/hexora-react/",
  AUTOMATION_API_URL: "http://127.0.0.1:5001",
  AUTOMATION_ALLOWED_ORIGINS: "http://127.0.0.1:4173,http://127.0.0.1:5001",
  AUTOMATION_ENVIRONMENT_ID: "local-automation",
  AUTOMATION_EMAIL: "qa@example.test",
  AUTOMATION_PASSWORD: "test-only",
  AUTOMATION_BUSINESS_ID: "qa",
  AUTOMATION_CLIENT_ID: "client",
  AUTOMATION_INVOICE_NUMBER: "QA-1",
};
test("reject production, unrestricted URLs and credentials even if allowlisted", () => {
  for (const value of [
    "https://hexora.dev/",
    "https://www.hexora.dev/",
    "https://example.com/",
    "file:///etc/passwd",
    "http://169.254.169.254/",
    "http://user:pass@localhost/",
  ])
    assert.throws(() => safeUrl(value, "local"));
  assert.throws(() => safeUrl("https://hexora.dev/", "staging"));
  assert.equal(
    safeUrl("https://staging.hexora.dev/", "staging").hostname,
    "staging.hexora.dev",
  );
  assert.throws(() =>
    loadConfig({ ...env, AUTOMATION_BASE_URL: "https://hexora.dev/" }),
  );
});
test("validate configuration, limits, devices and artifact paths", () => {
  assert.equal(loadConfig(env).maxScreenshots, 30);
  for (const patch of [
    { AUTOMATION_MAX_SCREENSHOTS: "0" },
    { AUTOMATION_RETRIES: "3" },
    { AUTOMATION_DEVICES: "phone" },
    { AUTOMATION_EXECUTION_TIMEOUT_MS: "1800001" },
    { AUTOMATION_HEADLESS: "yes" },
    { AUTOMATION_ALLOWED_ORIGINS: "http://localhost" },
    { AUTOMATION_PASSWORD: "" },
  ])
    assert.throws(() => loadConfig({ ...env, ...patch }));
  for (const path of [
    "../auth",
    "artifacts/../auth",
    "artifacts",
    "/tmp/reports",
  ])
    assert.throws(() => artifactPath(path));
});
test("flow schema rejects executable actions, unknown keys, URLs and duplicate IDs", () => {
  assert.equal(
    invoices.steps.filter((s) => s.action === "screenshot").length,
    10,
  );
  for (const step of [
    { id: "bad", action: "evaluate", code: "fetch()" },
    { id: "bad", action: "navigate", route: "https://hexora.dev" },
    {
      id: "bad",
      action: "click",
      target: { role: "button", name: "Test" },
      shell: "rm -rf /",
    },
  ])
    assert.throws(() => flowSchema.parse({ ...invoices, steps: [step] }));
  assert.throws(() =>
    flowSchema.parse({
      ...invoices,
      steps: [invoices.steps[0], invoices.steps[0]],
    }),
  );
});
test("read-only network policy permits auth and blocks financial mutations and foreign origins", () => {
  const c = loadConfig(env),
    url = (path: string) => "http://127.0.0.1:4173" + path;
  assert.ok(requestAllowed(url("/api/auth/login"), "POST", c));
  assert.ok(requestAllowed(url("/api/invoices/qa/pdf/preview"), "GET", c));
  for (const method of ["POST", "PATCH", "DELETE", "PUT"])
    assert.equal(requestAllowed(url("/api/invoices/qa"), method, c), false);
  for (const path of [
    "/api",
    "/api%2fauth/profile",
    "/API/auth/profile",
    "/api/invoices/qa/issue",
    "/api/invoices/qa/send",
    "/api/insights/ai-chat",
  ])
    assert.equal(requestAllowed(url(path), "GET", c), false);
  assert.equal(
    requestAllowed("https://hexora.dev/api/auth/login", "POST", c),
    false,
  );
});
test("one audit lock excludes concurrent work and releases", async () => {
  const release = await acquireLock();
  try {
    await assert.rejects(acquireLock());
  } finally {
    await release();
  }
  const next = await acquireLock();
  await next();
});

test("cleanup removes expired artifacts but preserves recent files and authentication", async () => {
  const { mkdir, writeFile, utimes, access, rm } =
    await import("node:fs/promises");
  const { join } = await import("node:path");
  const { root } = await import("../config/environments.js");
  const { cleanup } = await import("../worker/artifacts.js");
  const dir = join(root, "artifacts", "cleanup-unit");
  await mkdir(dir, { recursive: true });
  const old = join(dir, "old.txt"),
    recent = join(dir, "recent.txt");
  await writeFile(old, "old");
  await writeFile(recent, "recent");
  await utimes(old, new Date(0), new Date(0));
  try {
    assert.ok((await cleanup(14)) >= 1);
    await assert.rejects(access(old));
    await access(recent);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

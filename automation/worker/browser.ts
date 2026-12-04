import { readFile, writeFile, rm, lstat, rename } from "node:fs/promises";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { root, type Config } from "../config/environments.js";
import { privateDir } from "./artifacts.js";
import type { Finding } from "./reporting.js";
export function requestAllowed(url: string, method: string, c: Config) {
  const u = new URL(url);
  if (!c.allowed.includes(u.origin)) return false;
  const decoded = decodeURIComponent(u.pathname);
  if (
    decoded.toLowerCase().startsWith("/api") &&
    (!u.pathname.startsWith("/api/") || decoded !== u.pathname)
  )
    return false;
  if (u.pathname.startsWith("/api/")) {
    if (method === "POST")
      return ["/api/auth/login", "/api/auth/refresh"].includes(u.pathname);
    if (!["GET", "HEAD"].includes(method)) return false;
    return (
      /^\/api\/(auth\/profile|users\/me\/preferences|announcements(?:\/public)?|downloads(?:\/[^?]*)?|agenda(?:\/[^?]*)?|groups(?:\/[^?]*)?|clients(?:\/[^?]*)?|invoices(?:\/[^?]*)?)$/.test(
        u.pathname,
      ) &&
      !/(?:issue|send|email|payment|download-job|ai-chat|ai-preview)(?:\/|$)/.test(
        u.pathname,
      )
    );
  }
  return ["GET", "HEAD"].includes(method);
}
export async function protect(
  context: BrowserContext,
  c: Config,
  record: (f: Finding) => void,
) {
  await context.routeWebSocket("**/*", (socket) => socket.close());
  await context.route("**/*", async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (!requestAllowed(req.url(), req.method(), c)) {
      record({
        severity: "failure",
        kind: "blocked-request",
        detail: "Request rejected by origin or read-only policy",
      });
      return route.abort("blockedbyclient");
    }
    try {
      // Fetch without redirects for every resource, including frontend documents.
      // A frontend redirect must never escape the allowlist before another route handler.
      const url = u.pathname.startsWith("/api/")
        ? `${c.apiURL}${u.pathname}${u.search}`
        : req.url();
      const response = await route.fetch({
        url,
        maxRedirects: 0,
        timeout: c.navigationTimeout,
      });
      if (response.status() >= 300 && response.status() < 400) {
        record({
          severity: "failure",
          kind: "blocked-redirect",
          detail: "Redirect rejected by isolation policy",
        });
        await route.abort();
        return;
      }
      await route.fulfill({ response });
    } catch {
      await route.abort("failed").catch(() => {});
    }
  });
}
const savedSchema = z.object({
  created: z.number(),
  origin: z.string(),
  email: z.string(),
  environmentId: z.string(),
  businessId: z.string(),
  session: z.string().min(1),
  businessKey: z.string(),
});
export async function authenticate(page: Page, c: Config) {
  await privateDir(join(root, "auth"));
  const key = createHash("sha256")
    .update(
      `${c.baseURL}:${c.apiURL}:${c.environmentId}:${c.email}:${c.businessId}`,
    )
    .digest("hex")
    .slice(0, 24);
  const path = join(root, "auth", `${key}.json`);
  let saved: z.infer<typeof savedSchema> | undefined;
  try {
    const info = await lstat(path);
    if (info.isSymbolicLink() || info.mode & 0o077)
      throw new Error("Unsafe auth state");
    saved = savedSchema.parse(JSON.parse(await readFile(path, "utf8")));
    if (
      Date.now() - saved.created > 3600000 ||
      saved.origin !== new URL(c.baseURL).origin ||
      saved.environmentId !== c.environmentId ||
      saved.email !== c.email ||
      saved.businessId !== c.businessId
    )
      saved = undefined;
  } catch {
    saved = undefined;
  }
  if (saved) {
    // Real session obtained through login; restore once, never overwrite a refreshed token.
    await page.addInitScript((data) => {
      if (
        location.origin === data.origin &&
        !sessionStorage.getItem("automation.restored")
      ) {
        sessionStorage.setItem("hexora.react.session", data.session);
        sessionStorage.setItem(data.businessKey, data.businessId);
        sessionStorage.setItem("automation.restored", "true");
      }
    }, saved);
  }
  await page.goto(new URL("invoices", c.baseURL).href, {
    waitUntil: "domcontentloaded",
  });
  const login = page.getByLabel(/^(Email|Correo electrónico)$/);
  const create = page.getByRole("button", {
    name: "Create invoice",
    exact: true,
  }).first();
  await expect(login.or(create)).toBeVisible({ timeout: c.navigationTimeout });
  if (await login.isVisible()) {
    await rm(path, { force: true });
    const english = page.getByRole("button", { name: "English", exact: true });
    if (await english.isVisible()) await english.click();
    await page.getByLabel("Email", { exact: true }).fill(c.email);
    await page.getByLabel("Password", { exact: true }).fill(c.password);
    const result = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/auth/login" &&
        r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    if (!(await result).ok()) throw new Error("Test account login failed");
  }
  // A fresh login starts on the welcome screen. Select the sole synthetic
  // business through the application UI before validating the scoped session.
  // Restored sessions already have this selection in sessionStorage.
  if (!(await create.isVisible())) {
    const businessOption = page.locator("button.welcome-business-open");
    const optionCount = await businessOption.count();
    if (optionCount === 1) {
      await businessOption.click();
      await page.goto(new URL("invoices", c.baseURL).href, {
        waitUntil: "domcontentloaded",
      });
    }
  }
  await expect(create).toBeVisible({ timeout: c.navigationTimeout });
  const state = await page.evaluate(() => ({
    session: sessionStorage.getItem("hexora.react.session"),
    businessEntries: Object.entries(sessionStorage).filter(([k]) =>
      k.startsWith("hexora.react.business."),
    ),
  }));
  const business = state.businessEntries.find(
    ([, value]) => value === c.businessId,
  );
  if (
    !state.session ||
    !business ||
    state.businessEntries.some(([, value]) => value !== c.businessId)
  )
    throw new Error("Expected isolated business not selected");
  const temporary = path + "." + randomUUID() + ".tmp";
  await writeFile(
    temporary,
    JSON.stringify({
      created: Date.now(),
      origin: new URL(c.baseURL).origin,
      email: c.email,
      environmentId: c.environmentId,
      businessId: c.businessId,
      businessKey: business[0],
      session: state.session,
    }),
    { mode: 0o600, flag: "wx" },
  );
  await rename(temporary, path);
}

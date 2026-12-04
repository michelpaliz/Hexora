import { z } from "zod";
import { resolve, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { viewports, type Device } from "./viewports.js";
export const root = fileURLToPath(new URL("../", import.meta.url));
const integer = (fallback: number, max: number) =>
  z.coerce.number().int().min(1).max(max).default(fallback);
const bool = z.enum(["true", "false"]).transform((x) => x === "true");
const schema = z.object({
  AUTOMATION_ENV: z.enum(["local", "staging"]).default("local"),
  AUTOMATION_BASE_URL: z.url(),
  AUTOMATION_API_URL: z.url(),
  AUTOMATION_ALLOWED_ORIGINS: z.string().min(1),
  AUTOMATION_ENVIRONMENT_ID: z.string().regex(/^[a-z0-9-]{3,80}$/),
  AUTOMATION_EMAIL: z.email(),
  AUTOMATION_PASSWORD: z.string().min(1),
  AUTOMATION_BUSINESS_ID: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  AUTOMATION_CLIENT_ID: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  AUTOMATION_INVOICE_NUMBER: z.string().min(1).max(100),
  AUTOMATION_DEVICES: z.string().default("mobile,tablet,desktop"),
  AUTOMATION_HEADLESS: bool.default(true),
  AUTOMATION_TRACE: bool.default(false),
  AUTOMATION_NAVIGATION_TIMEOUT_MS: integer(15000, 120000),
  AUTOMATION_SCREENSHOT_TIMEOUT_MS: integer(15000, 120000),
  AUTOMATION_EXECUTION_TIMEOUT_MS: integer(1800000, 1800000),
  AUTOMATION_MAX_SCREENSHOTS: integer(30, 100),
  AUTOMATION_MAX_STORAGE_MB: integer(500, 5000),
  AUTOMATION_RETRIES: z.coerce.number().int().min(0).max(2).default(1),
  AUTOMATION_RETENTION_DAYS: integer(14, 90),
  AUTOMATION_SCREENSHOT_DIR: z.string().default("artifacts/screenshots"),
  AUTOMATION_REPORT_DIR: z.string().default("artifacts/reports"),
});
export function safeUrl(raw: string, environment: "local" | "staging") {
  const url = new URL(raw);
  const host = url.hostname;
  if (url.username || url.password || url.search || url.hash)
    throw new Error("URL must not contain credentials, query or fragment");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(host);
  // Staging is intentionally explicit, never a production Hexora hostname.
  const staging =
    /^(staging|automation)[.-][a-z0-9.-]+$/.test(host) &&
    url.protocol === "https:";
  if (
    !(local && ["http:", "https:"].includes(url.protocol)) &&
    !(environment === "staging" && staging)
  )
    throw new Error(
      "Only loopback or explicitly named HTTPS staging/automation hosts are permitted",
    );
  return url;
}
export function artifactPath(value: string) {
  const dir = resolve(root, value),
    rel = relative(resolve(root, "artifacts"), dir);
  if (!rel || rel.startsWith("..") || isAbsolute(rel))
    throw new Error("Output must be a child of automation/artifacts");
  return dir;
}
export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = schema.safeParse(env);
  if (!parsed.success)
    throw new Error(
      `Invalid configuration: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`,
    );
  const e = parsed.data;
  const base = safeUrl(e.AUTOMATION_BASE_URL, e.AUTOMATION_ENV);
  const api = safeUrl(e.AUTOMATION_API_URL, e.AUTOMATION_ENV);
  if (!base.pathname.endsWith("/") || api.pathname !== "/")
    throw new Error("Base URL needs trailing slash; API URL must be an origin");
  const allowed = e.AUTOMATION_ALLOWED_ORIGINS.split(",").map((s) => {
    const u = safeUrl(s.trim(), e.AUTOMATION_ENV);
    if (u.pathname !== "/")
      throw new Error("Allowed origins cannot contain paths");
    return u.origin;
  });
  if (!allowed.includes(base.origin) || !allowed.includes(api.origin))
    throw new Error("Both application and API origins must be allowlisted");
  const devices = [...new Set(e.AUTOMATION_DEVICES.split(","))];
  if (!devices.length || devices.some((d) => !(d in viewports)))
    throw new Error("Unknown device preset");
  const screenshots = artifactPath(e.AUTOMATION_SCREENSHOT_DIR),
    reports = artifactPath(e.AUTOMATION_REPORT_DIR);
  if (
    screenshots === reports ||
    screenshots.startsWith(reports + "/") ||
    reports.startsWith(screenshots + "/")
  )
    throw new Error("Artifact directories must be separate");
  return {
    environment: e.AUTOMATION_ENV,
    baseURL: base.href,
    apiURL: api.origin,
    allowed,
    environmentId: e.AUTOMATION_ENVIRONMENT_ID,
    email: e.AUTOMATION_EMAIL,
    password: e.AUTOMATION_PASSWORD,
    businessId: e.AUTOMATION_BUSINESS_ID,
    clientId: e.AUTOMATION_CLIENT_ID,
    invoiceNumber: e.AUTOMATION_INVOICE_NUMBER,
    devices: devices as Device[],
    headless: e.AUTOMATION_HEADLESS,
    trace: e.AUTOMATION_TRACE,
    navigationTimeout: e.AUTOMATION_NAVIGATION_TIMEOUT_MS,
    screenshotTimeout: e.AUTOMATION_SCREENSHOT_TIMEOUT_MS,
    duration: e.AUTOMATION_EXECUTION_TIMEOUT_MS,
    maxScreenshots: e.AUTOMATION_MAX_SCREENSHOTS,
    maxBytes: e.AUTOMATION_MAX_STORAGE_MB * 1024 * 1024,
    retries: e.AUTOMATION_RETRIES,
    retentionDays: e.AUTOMATION_RETENTION_DAYS,
    screenshots,
    reports,
  };
}
export type Config = ReturnType<typeof loadConfig>;

// Must be served by the isolated backend, not by a frontend dev proxy.
export async function verifyIsolation(c: Config, signal?: AbortSignal) {
  const response = await fetch(`${c.apiURL}/__automation/isolation`, {
    redirect: "error",
    signal: AbortSignal.any([
      AbortSignal.timeout(c.navigationTimeout),
      ...(signal ? [signal] : []),
    ]),
  });
  if (!response.ok)
    throw new Error("Isolated backend verification unavailable");
  const marker = z
    .object({
      environment: z.enum(["local", "staging"]),
      environmentId: z.string(),
      syntheticOnly: z.literal(true),
      externalServicesDisabled: z.literal(true),
      databaseName: z.string().regex(/_automation$/),
      testAccountEmails: z.array(z.string()),
      businessIds: z.array(z.string()),
    })
    .parse(await response.json());
  if (
    marker.environment !== c.environment ||
    marker.environmentId !== c.environmentId ||
    !marker.testAccountEmails.includes(c.email) ||
    !marker.businessIds.includes(c.businessId)
  )
    throw new Error("Isolated environment/account/business mismatch");
}

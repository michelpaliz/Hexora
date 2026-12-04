import {
  mkdir,
  readdir,
  stat,
  lstat,
  writeFile,
  rm,
  open,
} from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { createHash } from "node:crypto";
import type { Page } from "@playwright/test";
import { root, type Config } from "../config/environments.js";
import { viewports, type Device } from "../config/viewports.js";
import type { Flow } from "../flows/schema.js";
import type { Report, Shot } from "./reporting.js";
export async function privateDir(path: string) {
  const base = resolve(root);
  if (!resolve(path).startsWith(base + "/"))
    throw new Error("Output outside automation");
  let current = base;
  for (const part of relative(base, path).split("/")) {
    current = join(current, part);
    await mkdir(current, { mode: 0o700 }).catch((e) => {
      if (e.code !== "EEXIST") throw e;
    });
    const info = await lstat(current);
    if (!info.isDirectory() || info.isSymbolicLink())
      throw new Error("Symlinks not allowed in artifact paths");
  }
}
export async function diskBytes(
  path = join(root, "artifacts"),
): Promise<number> {
  let total = 0;
  for (const item of await readdir(path, { withFileTypes: true }).catch(
    () => [],
  )) {
    if (item.isSymbolicLink()) throw new Error("Artifact symlink rejected");
    const full = join(path, item.name);
    total += item.isDirectory()
      ? await diskBytes(full)
      : (await stat(full)).size;
  }
  return total;
}
export async function acquireLock() {
  await privateDir(join(root, "artifacts"));
  const path = join(root, "artifacts", ".audit.lock");
  const file = await open(path, "wx", 0o600).catch(() => {
    throw new Error(
      "Another audit/cleanup is active, or stale lock requires manual review",
    );
  });
  await file.writeFile(String(process.pid));
  return async () => {
    await file.close();
    await rm(path, { force: true });
  };
}
export async function capture(
  page: Page,
  c: Config,
  flow: Flow,
  report: Report,
  device: Device,
  stepId: string,
  state: string,
  fullPage: boolean,
) {
  if (report.screenshots.length >= c.maxScreenshots)
    throw new Error("Screenshot limit reached");
  if ((await diskBytes()) >= c.maxBytes)
    throw new Error("Artifact storage limit reached");
  if (
    fullPage &&
    (await page.evaluate(() => document.documentElement.scrollHeight > 20000))
  )
    throw new Error("Full-page screenshot exceeds safe height limit");
  const buffer = await page.screenshot({
    fullPage,
    animations: "disabled",
    timeout: c.screenshotTimeout,
  });
  if ((await diskBytes()) + buffer.length + 1024 * 1024 > c.maxBytes)
    throw new Error(
      "Artifact storage limit reached (1 MB reserved for reports)",
    );
  const dir = join(c.screenshots, report.auditId, flow.moduleId, device);
  await privateDir(dir);
  const path = join(dir, `${stepId}.png`),
    hash = createHash("sha256").update(buffer).digest("hex");
  const duplicate = report.screenshots.find((s) => s.hash === hash);
  const duplicateOf = duplicate
    ? `${duplicate.device}/${duplicate.stepId}`
    : undefined;
  await writeFile(path, buffer, { mode: 0o600 });
  const shot: Shot = {
    auditId: report.auditId,
    moduleId: flow.moduleId,
    flowId: flow.id,
    stepId,
    state,
    route: new URL(page.url()).pathname,
    viewport: viewports[device],
    device,
    browser: "chromium",
    timestamp: new Date().toISOString(),
    path,
    bytes: buffer.length,
    hash,
    ...(duplicateOf ? { duplicateOf } : {}),
  };
  await writeFile(
    path.replace(".png", ".json"),
    JSON.stringify(shot, null, 2),
    { mode: 0o600 },
  );
  report.screenshots.push(shot);
}
export async function cleanup(days: number) {
  const release = await acquireLock();
  let deleted = 0;
  const cutoff = Date.now() - days * 86400000;
  async function visit(dir: string) {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      if (item.name === ".audit.lock") continue;
      if (item.isSymbolicLink()) throw new Error("Artifact symlink rejected");
      const path = join(dir, item.name);
      if (item.isDirectory()) {
        await visit(path);
        if (!(await readdir(path)).length) await rm(path, { recursive: true });
      } else if ((await stat(path)).mtimeMs < cutoff) {
        await rm(path);
        deleted++;
      }
    }
  }
  try {
    await visit(join(root, "artifacts"));
    return deleted;
  } finally {
    await release();
  }
}

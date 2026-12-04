import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { root, loadConfig, artifactPath } from "../config/environments.js";
import { getFlow } from "../flows/registry.js";
import { runAudit } from "../worker/execution.js";
import { cleanup } from "../worker/artifacts.js";
try {
  loadEnvFile(join(root, ".env"));
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
}
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      flow: { type: "string", default: "invoices" },
      devices: { type: "string" },
      "max-screenshots": { type: "string" },
      headed: { type: "boolean" },
      trace: { type: "boolean" },
    },
  });
  const command = positionals[0];
  if (command === "cleanup") {
    const days = Number(process.env.AUTOMATION_RETENTION_DAYS || 14);
    if (!Number.isInteger(days) || days < 1 || days > 90)
      throw new Error("Retention must be 1–90 days");
    console.log(`Deleted ${await cleanup(days)} expired artifact files`);
  } else if (command === "report") {
    const dir = artifactPath(
      process.env.AUTOMATION_REPORT_DIR || "artifacts/reports",
    );
    const file = (await readdir(dir))
      .filter((n) => /^audit-.*\.md$/.test(n))
      .sort()
      .at(-1);
    if (!file) throw new Error("No reports found");
    console.log(await readFile(join(dir, file), "utf8"));
  } else if (command === "audit") {
    const env = { ...process.env };
    if (values.devices) env.AUTOMATION_DEVICES = values.devices;
    if (values["max-screenshots"])
      env.AUTOMATION_MAX_SCREENSHOTS = values["max-screenshots"];
    if (values.headed) env.AUTOMATION_HEADLESS = "false";
    if (values.trace) env.AUTOMATION_TRACE = "true";
    const c = loadConfig(env),
      controller = new AbortController();
    const stop = () => controller.abort();
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    try {
      const report = await runAudit(
        c,
        getFlow(values.flow!),
        controller.signal,
      );
      console.log(
        `${report.status}: ${join(c.reports, report.auditId + ".md")}`,
      );
      if (!["completed", "completed-with-warnings"].includes(report.status))
        process.exitCode = 1;
    } finally {
      process.removeListener("SIGINT", stop);
      process.removeListener("SIGTERM", stop);
    }
  } else throw new Error("Use audit, report or cleanup");
} catch (e) {
  console.error(e instanceof Error ? e.message : "Automation command failed");
  process.exitCode = 1;
}

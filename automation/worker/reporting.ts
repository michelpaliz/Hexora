import { mkdir, writeFile } from "node:fs/promises";
import { relative, join } from "node:path";
import type { Device } from "../config/viewports.js";
export type Status =
  | "pending"
  | "running"
  | "completed"
  | "completed-with-warnings"
  | "failed"
  | "cancelled"
  | "timed-out";
export interface Finding {
  severity: "failure" | "warning";
  kind: string;
  device?: Device;
  stepId?: string;
  detail: string;
  measurements?: Record<string, number>;
}
export interface Shot {
  auditId: string;
  moduleId: string;
  flowId: string;
  stepId: string;
  state: string;
  route: string;
  viewport: { width: number; height: number };
  device: Device;
  browser: string;
  timestamp: string;
  path: string;
  bytes: number;
  hash: string;
  duplicateOf?: string;
}
export interface Report {
  schemaVersion: 1;
  auditId: string;
  name: string;
  moduleId: string;
  flowId: string;
  environment: string;
  status: Status;
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
  devices: Device[];
  screenshots: Shot[];
  findings: Finding[];
  steps: {
    device: Device;
    stepId: string;
    status: "completed" | "failed" | "skipped";
    reason?: string;
  }[];
  limitations: string[];
}
export async function writeReport(report: Report, dir: string) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  await writeFile(
    join(dir, `${report.auditId}.json`),
    JSON.stringify(report, null, 2),
    { mode: 0o600 },
  );
  const lines = [
    `# ${report.name}`,
    "",
    `Audit: ${report.auditId}`,
    `Status: ${report.status}`,
    `Environment: ${report.environment}`,
    `Flow: ${report.moduleId}/${report.flowId}`,
    `Started: ${report.startedAt}`,
    `Completed: ${report.completedAt ?? "pending"}`,
    `Duration: ${report.durationMs ?? 0} ms`,
    `Viewports: ${report.devices.join(", ")}`,
    "",
    "## Screenshots",
    "",
    ...report.screenshots.map(
      (s) =>
        `- ${s.device} / ${s.stepId}: [${s.state}](${relative(dir, s.path).split("\\").join("/")}) (${s.bytes} bytes)${s.duplicateOf ? ` — exact duplicate of ${s.duplicateOf}` : ""}`,
    ),
    "",
    "## Findings",
    "",
    ...report.findings.map(
      (f) =>
        `- **${f.severity}** ${f.device ?? ""} ${f.stepId ?? ""} ${f.kind}: ${f.detail}`,
    ),
    "",
    "## Steps",
    "",
    ...report.steps.map(
      (s) =>
        `- ${s.device}/${s.stepId}: ${s.status}${s.reason ? ` — ${s.reason}` : ""}`,
    ),
    "",
    "## Limitations",
    "",
    ...report.limitations.map((l) => `- ${l}`),
    "",
  ];
  await writeFile(join(dir, `${report.auditId}.md`), lines.join("\n"), {
    mode: 0o600,
  });
}
// Future opt-in adapters consume artifacts; no SDK, execution, budget or scheduling implementation.
export interface AnalysisRequest {
  report: Report;
  selectedHashes: string[];
  instructions: string;
  budget: { maxTokens: number; maxCostEUR: number };
}
export interface AnalysisResult {
  model: string;
  findings: Finding[];
  suggestedPrompts: string[];
  usage: { inputTokens: number; outputTokens: number; costEUR: number };
  requiresOwnerReview: true;
}
export interface FutureAnalysisAdapter {
  analyze(request: AnalysisRequest): Promise<AnalysisResult>;
}

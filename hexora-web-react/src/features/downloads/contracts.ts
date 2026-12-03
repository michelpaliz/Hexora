import { z } from "zod";

/** Server-generated files (`/downloads` jobs), as consumed by Flutter. */
const date = z
  .string()
  .nullish()
  .transform((value) =>
    value && Number.isFinite(Date.parse(value)) ? value : null,
  );
export const downloadJobSchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    groupId: z.string(),
    jobType: z.string().catch(""),
    title: z.string().nullish().catch(null),
    status: z.string(),
    fileName: z.string().nullish().catch(null),
    mimeType: z.string().nullish().catch(null),
    errorMessage: z.string().nullish().catch(null),
    params: z.record(z.string(), z.unknown()).nullish().catch(null),
    createdAt: date,
    completedAt: date,
    expiresAt: date,
    downloadUrl: z.string().nullish().catch(null),
    canDownload: z.boolean().catch(false),
  })
  .transform((job) => ({ ...job, id: job.id || job._id || "" }))
  .refine((job) => !!job.id);
export type DownloadJob = z.infer<typeof downloadJobSchema>;

/**
 * Parses a job list and keeps only the active business's jobs: another
 * tenant's files are never shown, even if the server returned them.
 */
export function parseDownloadJobs(raw: unknown, groupId: string) {
  const rows = z.object({ jobs: z.array(z.unknown()) }).parse(raw).jobs;
  // One malformed job must not hide the rest of the list.
  return rows
    .flatMap((row) => {
      const parsed = downloadJobSchema.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    })
    .filter((job) => job.groupId === groupId)
    .sort((a, b) => time(b) - time(a));
}
const time = (job: DownloadJob) =>
  Date.parse(job.completedAt || job.createdAt || "") || 0;

export const isActiveJob = (job: Pick<DownloadJob, "status">) =>
  job.status === "queued" || job.status === "processing";
export const isDownloadable = (job: DownloadJob) =>
  job.status === "ready" && job.canDownload;

export function effectiveFileName(job: DownloadJob) {
  const name = (job.fileName?.trim() || job.title?.trim() || "download")
    // Never let a server-supplied name traverse or hide its extension.
    .replace(/[\\/]/g, "_");
  return name;
}

export type FileKind = "PDF" | "ZIP" | "CSV" | "XLSX" | "XLS" | string;
export function fileKind(job: DownloadJob): FileKind {
  const file = effectiveFileName(job).toLowerCase();
  const mime = (job.mimeType || "").toLowerCase();
  if (file.endsWith(".pdf") || mime === "application/pdf") return "PDF";
  if (file.endsWith(".zip") || mime.includes("zip")) return "ZIP";
  if (file.endsWith(".csv") || mime.includes("csv")) return "CSV";
  if (file.endsWith(".xlsx") || mime.includes("spreadsheetml")) return "XLSX";
  if (file.endsWith(".xls")) return "XLS";
  if (job.jobType === "invoice_zip") return "ZIP";
  if (job.jobType.endsWith("_excel")) return "XLSX";
  if (job.jobType.endsWith("_pdf")) return "PDF";
  return file.includes(".") ? file.split(".").pop()!.toUpperCase() : "FILE";
}

type Tr = (es: string, en: string) => string;
/** Same labels as Flutter's DownloadJobDisplay; stored names are untouched. */
export function jobName(job: DownloadJob, tr: Tr, locale: string) {
  const labels: Record<string, string> = {
    invoice_zip: tr("Facturas", "Invoices"),
    invoice_vat_audit_excel: tr("Auditoría de IVA de facturas", "Invoice VAT audit"),
    expense_vat_audit_excel: tr("Auditoría de IVA de gastos", "Expense VAT audit"),
    bank_transactions_excel:
      job.params?.amountType === "expense"
        ? tr("Gastos bancarios", "Bank expenses")
        : tr("Movimientos bancarios", "Bank transactions"),
    insights_excel: tr("Informe de análisis", "Insights report"),
    custom_report: tr("Informe personalizado", "Custom report"),
    invoice_pdf: tr("Factura", "Invoice"),
  };
  const label = labels[job.jobType];
  if (!label)
    return job.fileName?.trim() || job.title?.trim() || tr("Archivo generado", "Generated file");
  const invoiceNumber = String(job.params?.invoiceNumber ?? "").trim();
  if (job.jobType === "invoice_pdf" && invoiceNumber) return `${label} ${invoiceNumber}`;
  if (job.jobType === "invoice_zip") {
    const when = job.completedAt || job.createdAt;
    if (when)
      return `${label} · ${new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(when))}`;
  }
  return label;
}

export function jobStatus(job: DownloadJob, tr: Tr) {
  switch (job.status) {
    case "queued": return tr("En cola", "Queued");
    case "processing": return tr("Procesando", "Processing");
    case "ready": return tr("Listo", "Ready");
    case "failed": return tr("Error", "Failed");
    case "expired": return tr("Caducado", "Expired");
    default: return job.status;
  }
}

export function jobTime(job: DownloadJob, locale: string) {
  const when = job.completedAt || job.createdAt;
  if (!when) return "";
  const d = new Date(when);
  return `${new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(d)} · ${new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(d)}`;
}

/**
 * Where to fetch a ready file. Same-origin API paths go through the
 * authenticated client; external links must be HTTPS and never receive
 * credentials. Anything else is refused.
 */
export type DownloadSource =
  | { kind: "api"; path: string }
  | { kind: "external"; url: string };
export function resolveDownload(
  job: DownloadJob,
  origin = window.location.origin,
): DownloadSource {
  const raw = job.downloadUrl?.trim() || `/api/downloads/${encodeURIComponent(job.id)}/file`;
  let url: URL;
  try {
    url = new URL(raw, origin);
  } catch {
    throw new Error("Unsafe download URL");
  }
  if (url.origin === origin && url.pathname.startsWith("/api/"))
    return { kind: "api", path: `${url.pathname.slice(4)}${url.search}` };
  if (url.protocol === "https:" && url.origin !== origin)
    return { kind: "external", url: url.href };
  throw new Error("Unsafe download URL");
}

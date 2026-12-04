import { useState } from "react";
import {
  Download,
  File,
  FileArchive,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Help } from "@/components/ui/tooltip";
import {
  effectiveFileName,
  fileKind,
  isDownloadable,
  jobName,
  jobStatus,
  jobTime,
  type DownloadJob,
} from "./contracts";
import type { useDownloadJobs } from "./use-download-jobs";
import "./downloads.css";

const RECENT = 5;
const kindIcon = (kind: string) =>
  kind === "PDF"
    ? FileText
    : kind === "ZIP"
      ? FileArchive
      : kind === "CSV" || kind === "XLSX" || kind === "XLS"
        ? FileSpreadsheet
        : File;

/** Content of the workspace bar's Downloads popover. */
export function DownloadsPanel({
  downloads,
  locale,
  tr,
}: {
  downloads: ReturnType<typeof useDownloadJobs>;
  locale: string;
  tr: (es: string, en: string) => string;
}) {
  const [all, setAll] = useState(false);
  const { jobs, list } = downloads;
  const shown = all ? list : list.slice(0, RECENT);
  return (
    <div className="downloads-panel">
      <div className="downloads-panel-heading">
        <span>{tr("Descargas recientes", "Recent downloads")}</span>
        <Help label={tr("Actualizar", "Refresh")}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={tr("Actualizar descargas", "Refresh downloads")}
            disabled={jobs.isFetching}
            onClick={() => void jobs.refetch()}
          >
            <RefreshCw size={16} aria-hidden="true" data-spin={jobs.isFetching || undefined} />
          </Button>
        </Help>
      </div>
      {jobs.isPending ? (
        <p className="downloads-empty" role="status">
          {tr("Comprobando archivos…", "Checking files…")}
        </p>
      ) : jobs.isError ? (
        <div className="downloads-empty" role="alert">
          <p>{tr("No se pudieron cargar las descargas.", "Couldn't load downloads.")}</p>
          <Button variant="secondary" onClick={() => void jobs.refetch()}>
            {tr("Reintentar", "Retry")}
          </Button>
        </div>
      ) : !list.length ? (
        <p className="downloads-empty">
          {tr("No hay descargas recientes", "No recent downloads")}
        </p>
      ) : (
        <ul className="downloads-list" data-all={all || undefined}>
          {shown.map((job) => (
            <DownloadRow
              key={job.id}
              job={job}
              locale={locale}
              tr={tr}
              busy={downloads.downloading === job.id}
              blocked={!!downloads.downloading}
              onDownload={() => void downloads.download(job)}
            />
          ))}
        </ul>
      )}
      {list.length > RECENT && (
        <Button
          variant="ghost"
          className="downloads-toggle"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all
            ? tr("Mostrar solo recientes", "Show recent only")
            : tr(`Ver todas las descargas (${list.length})`, `View all downloads (${list.length})`)}
        </Button>
      )}
      {downloads.active > 0 && (
        <p className="downloads-note" role="status">
          {tr(
            "Los archivos en preparación se comprueban automáticamente.",
            "Files being prepared are checked automatically.",
          )}
        </p>
      )}
    </div>
  );
}

function DownloadRow({
  job,
  locale,
  tr,
  busy,
  blocked,
  onDownload,
}: {
  job: DownloadJob;
  locale: string;
  tr: (es: string, en: string) => string;
  busy: boolean;
  blocked: boolean;
  onDownload: () => void;
}) {
  const kind = fileKind(job);
  const Icon = kindIcon(kind);
  const name = jobName(job, tr, locale);
  const status = jobStatus(job, tr);
  const ready = isDownloadable(job);
  const label = `${tr("Descargar", "Download")} ${name}`;
  return (
    <li className="downloads-row" data-status={job.status}>
      <Icon className="downloads-row-icon" size={20} aria-hidden="true" />
      <span className="downloads-row-text">
        <strong title={effectiveFileName(job)}>{name}</strong>
        <small title={job.status === "failed" ? job.errorMessage || undefined : undefined}>
          {[kind, status, jobTime(job, locale)].filter(Boolean).join(" · ")}
        </small>
      </span>
      <Help label={ready ? label : status}>
        <Button
          variant="ghost"
          size="icon"
          aria-label={ready ? label : `${name}: ${status}`}
          disabled={!ready || blocked}
          aria-busy={busy || undefined}
          onClick={onDownload}
        >
          {busy || job.status === "queued" || job.status === "processing" ? (
            <LoaderCircle size={18} aria-hidden="true" data-spin />
          ) : (
            <Download size={18} aria-hidden="true" />
          )}
        </Button>
      </Help>
    </li>
  );
}

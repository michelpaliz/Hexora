import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { toast } from "@/components/toast/toast";
import {
  effectiveFileName,
  isActiveJob,
  isDownloadable,
  parseDownloadJobs,
  resolveDownload,
  type DownloadJob,
} from "./contracts";

export const DOWNLOAD_POLL_MS = 12_000;

/**
 * The current user's generated files for one business. Polls only while a
 * job is queued/processing; counts files that became ready since the panel
 * was last opened. Callers key this by user:business so nothing crosses scope.
 */
export function useDownloadJobs({
  scope,
  groupId,
  tr,
}: {
  scope: string;
  groupId: string;
  tr: (es: string, en: string) => string;
}) {
  const jobs = useQuery({
    queryKey: ["business", scope, "downloads"],
    enabled: !!groupId,
    queryFn: async ({ signal }) =>
      parseDownloadJobs(
        await api.request(
          `/downloads?${new URLSearchParams({ groupId, mine: "true", limit: "50" })}`,
          { signal },
        ),
        groupId,
      ),
    // Polling and opening the panel keep it fresh; avoid refetch on remount.
    staleTime: 10_000,
    refetchInterval: (query) =>
      query.state.data?.some(isActiveJob) ? DOWNLOAD_POLL_MS : false,
    retry: false,
  });

  // Newly ready files, counted only after the first successful load.
  const previous = useRef<Map<string, string> | null>(null);
  const [unseen, setUnseen] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const data = jobs.data;
    if (!data) return;
    const before = previous.current;
    setUnseen((current) => {
      const next = new Set(
        [...current].filter((id) => data.some((j) => j.id === id && isDownloadable(j))),
      );
      if (before)
        for (const job of data)
          if (isDownloadable(job) && before.get(job.id) !== "ready") next.add(job.id);
      return next.size === current.size && [...next].every((id) => current.has(id))
        ? current
        : next;
    });
    previous.current = new Map(data.map((job) => [job.id, job.status]));
  }, [jobs.data]);

  const [downloading, setDownloading] = useState<string | null>(null);
  const flight = useRef(false);
  async function download(job: DownloadJob) {
    if (!isDownloadable(job) || flight.current) return;
    flight.current = true;
    setDownloading(job.id);
    try {
      const source = resolveDownload(job);
      let blob: Blob;
      if (source.kind === "api")
        blob = await api.request<Blob>(source.path, { download: true });
      else {
        // External storage link: never send cookies or the API token.
        const response = await fetch(source.url, { credentials: "omit", referrerPolicy: "no-referrer" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        blob = await response.blob();
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = effectiveFileName(job);
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error(tr("No se pudo descargar el archivo", "Couldn't download the file"), {
        key: `download:${job.id}`,
        description: tr(
          "El archivo puede haber caducado. Actualiza la lista e inténtalo de nuevo.",
          "The file may have expired. Refresh the list and try again.",
        ),
        action: {
          label: tr("Reintentar", "Retry"),
          onClick: () => void download(job),
        },
      });
    } finally {
      flight.current = false;
      setDownloading(null);
    }
  }

  return {
    jobs,
    list: jobs.data ?? [],
    active: (jobs.data ?? []).filter(isActiveJob).length,
    newReady: unseen.size,
    markSeen: () => setUnseen((current) => (current.size ? new Set() : current)),
    downloading,
    download,
  };
}

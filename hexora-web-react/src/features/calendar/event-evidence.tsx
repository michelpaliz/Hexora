import { confirmMessage } from "@/components/confirmation";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/services/api";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { parseEvent, type CalendarEvent } from "./contracts";
import { useCalendarAccess } from "./use-calendar";
export function evidenceUrl(value: string) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".blob.core.windows.net") ||
    url.username ||
    url.password
  )
    throw new Error("Untrusted storage URL");
  return url.href;
}
export default function EventEvidence({ event }: { event: CalendarEvent }) {
  const { t } = useLocale();
  const { groupId, scope, canEdit } = useCalendarAccess();
  const client = useQueryClient();
  const id = event._id || event.id;
  const [file, setFile] = useState<File | null>(null),
    [type, setType] = useState("general"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [view, setView] = useState<string | null>(null);
  const flight = useRef<AbortController | null>(null);
  useEffect(() => () => flight.current?.abort(), []);
  async function upload() {
    if (!file || !canEdit || flight.current || !(await confirmMessage(t("calReview"), "continue")))
      return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError(true);
      return;
    }
    const abort = new AbortController();
    flight.current = abort;
    setBusy(true);
    setError(false);
    try {
      const sas = z
        .object({ uploadUrl: z.string(), blobName: z.string() })
        .parse(
          await api.request(
            `/events/${encodeURIComponent(id)}/evidence/upload-sas`,
            {
              method: "POST",
              body: { mimeType: file.type, strategy: "versioned" },
              signal: abort.signal,
            },
          ),
        );
      if (!sas.blobName.startsWith(`events/${id}/`))
        throw new Error("Event mismatch");
      const response = await fetch(evidenceUrl(sas.uploadUrl), {
        method: "PUT",
        body: file,
        credentials: "omit",
        headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": file.type },
        signal: abort.signal,
      });
      if (!response.ok) throw new Error("Upload failed");
      parseEvent(
        await api.request(`/events/${encodeURIComponent(id)}/evidence/photos`, {
          method: "POST",
          body: {
            blobName: sas.blobName,
            mimeType: file.type,
            photoType: type,
          },
          signal: abort.signal,
        }),
        groupId,
      );
      setFile(null);
      await client.invalidateQueries({
        queryKey: ["business", scope, "calendar"],
      });
      await client.invalidateQueries({
        queryKey: ["business", scope, "calendarTasks"],
      });
    } catch {
      if (!abort.signal.aborted) setError(true);
    } finally {
      flight.current = null;
      setBusy(false);
    }
  }
  async function show(blobName: string) {
    setError(false);
    try {
      const result = z
        .object({ url: z.string() })
        .parse(
          await api.request(
            `/events/${encodeURIComponent(id)}/evidence/read-sas?${new URLSearchParams({ blobName })}`,
          ),
        );
      setView(evidenceUrl(result.url));
    } catch {
      setError(true);
    }
  }
  if (!canEdit || event.recurrenceRule) return null;
  return (
    <section>
      <h3>{t("calPhotos")}</h3>
      {event.completionPhotos?.map((photo, index) => (
        <Button
          variant="ghost"
          key={photo.blobName}
          onClick={() => void show(photo.blobName)}
        >
          {t(
            photo.photoType === "before"
              ? "calBefore"
              : photo.photoType === "after"
                ? "calAfter"
                : "calPhoto",
          )}{" "}
          {index + 1}
        </Button>
      ))}
      {view && (
        <img
          className="calendar-evidence"
          src={view}
          alt={t("calPhoto")}
          referrerPolicy="no-referrer"
          onError={() => setError(true)}
        />
      )}
      <label>
        {t("calPhoto")}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      <select
        aria-label={t("calPhotoType")}
        value={type}
        onChange={(e) => setType(e.target.value)}
      >
        <option value="general">{t("calPhoto")}</option>
        <option value="before">{t("calBefore")}</option>
        <option value="after">{t("calAfter")}</option>
      </select>
      <p>{t("calPhotoLimit")}</p>
      <Button disabled={!file || busy} onClick={() => void upload()}>
        {t(busy ? "loading" : "calUpload")}
      </Button>
      {error && <p role="alert">{t("calFailed")}</p>}
    </section>
  );
}

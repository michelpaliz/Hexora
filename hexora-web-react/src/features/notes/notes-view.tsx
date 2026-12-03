import { ToolbarOverflowMenu } from "@/components/compact-page-toolbar";
import { CompactPageToolbar } from "@/components/compact-page-toolbar";
import {
  RefreshCw as ToolbarRefreshIcon,
  Plus as ToolbarPlusIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useBusiness } from "@/app/business-context";
import { useSession } from "@/app/session";
import { api, ApiError } from "@/services/api";
import { entityId } from "@/services/contracts";
import { useWorkspace } from "@/stores/workspace";
import { useLocale } from "@/i18n";
import { State, EditingSurface } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { filterNotes, parseNotes, statuses } from "./contracts";
import { NoteEditor } from "./note-editor";
import { NotesBoard } from "./notes-board";
const labels = {
  todo: "noteTodo",
  in_progress: "noteProgress",
  done: "noteDone",
} as const;
export default function NotesView() {
  const { business } = useBusiness();
  const { user } = useSession();
  const { t, locale } = useLocale();
  const groupId = entityId(business);
  const scope = `${entityId(user)}:${groupId}`;
  const draft = useWorkspace((s) => s.incomeDrafts.quickNotes);
  const setDraft = useWorkspace((s) => s.setIncomeDraft);
  const opener = useRef<HTMLElement | null>(null);
  const [notice, setNotice] = useState("");
  const edit = (mode = "edit", id = "", status = "todo") => {
    opener.current = document.activeElement as HTMLElement;
    const note = query.data?.notes.find((n) => n.id === id);
    setDraft("quickNotes", {
      values: {
        mode,
        id,
        title: note?.title ?? "",
        details: note?.details ?? "",
        status: note?.status ?? status,
        ...Object.fromEntries(
          Object.entries(query.data?.columnLimits ?? {}).map(([key, value]) => [
            key,
            value?.toString() ?? "",
          ]),
        ),
      },
      dirty: false,
      uncertain: false,
      message: undefined,
    });
  };
  const filters = useWorkspace((s) => s.noteFilters);
  const setFilters = useWorkspace((s) => s.setNoteFilters);
  const [search, setSearch] = useState(filters.search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 200);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const query = useQuery({
    queryKey: ["business", `${entityId(user)}:${groupId}`, "quickNotes"],
    queryFn: async ({ signal }) =>
      parseNotes(
        await api.request(
          `/groups/${encodeURIComponent(groupId)}/quick-notes`,
          { signal },
        ),
        groupId,
      ),
  });
  const matching = useMemo(
    () => filterNotes(query.data?.notes ?? [], search, filters.status),
    [query.data, search, filters.status],
  );
  const pageCount = Math.max(1, Math.ceil(matching.length / 50));
  const page = Math.min(filters.page, pageCount - 1);
  const rows = matching.slice(page * 50, (page + 1) * 50);
  const selected = !query.isError && rows.find((row) => row.id === selectedId);
  const update = (patch: Partial<typeof filters>) => {
    setSelectedId(null);
    setFilters(patch);
  };
  const date = (value: string | null | undefined) =>
    value && !Number.isNaN(Date.parse(value))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : "—";
  return (
    <section className="notes-workspace">
      <div className="page-heading">
        <h1>{t("quickNotes")}</h1>
      </div>
      <CompactPageToolbar
        search={
          <>
            <label className="search">
              <Search size={18} />
              <input
                aria-label={t("noteSearch")}
                placeholder={t("noteSearch")}
                value={filters.search}
                onChange={(e) => update({ search: e.target.value, page: 0 })}
              />
            </label>
          </>
        }
        filters={
          <>
            <select
              aria-label={t("status")}
              value={filters.status}
              onChange={(e) => update({ status: e.target.value, page: 0 })}
            >
              <option value="all">
                {t("status")}: {t("all")}
              </option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {t(labels[status])}
                </option>
              ))}
            </select>
          </>
        }
        actions={
          <>
            <ToolbarOverflowMenu label={t("quickNotes")}>
              <Button
                role="menuitem"
                variant="secondary"
                disabled={!query.isSuccess}
                onClick={() => edit("limits")}
              >
                {locale === "es" ? "Límites de columnas" : "Column limits"}
              </Button>
            </ToolbarOverflowMenu>
            {(filters.search || filters.status !== "all") && <></>}
            <Button
              size="icon"
              aria-label={t("refresh")}
              title={t("refresh")}
              variant="secondary"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              <ToolbarRefreshIcon size={17} />
            </Button>
          </>
        }
        primary={
          <>
            <Button disabled={!query.isSuccess} onClick={() => edit()}>
              <ToolbarPlusIcon size={17} aria-hidden="true" />
              {locale === "es" ? "Nueva nota" : "New note"}
            </Button>
          </>
        }
        activeFilterCount={
          Number(!!filters.search) + Number(filters.status !== "all")
        }
        onClear={() => {
          update({ search: "", status: "all", page: 0 });
        }}
      />
      {notice && <p role="status">{notice}</p>}
      <div className={`invoice-body ${selected ? "with-details" : ""}`}>
        <div className="invoice-results">
          {query.isPending ? (
            <State>{t("loading")}</State>
          ) : query.isError ? (
            <State error>
              {query.error instanceof ApiError && query.error.status === 403
                ? t("denied")
                : t("error")}
              <Button onClick={() => void query.refetch()}>{t("retry")}</Button>
            </State>
          ) : (
            <>
              {matching.length === 0 && (
                <p className="muted">{t("noteEmpty")}</p>
              )}
              <NotesBoard
                rows={rows}
                matching={matching}
                limits={query.data.columnLimits}
                selectedId={selectedId}
                onSelect={setSelectedId}
                status={filters.status}
                onAdd={(status) => edit("edit", "", status)}
              />
            </>
          )}
          {!query.isPending && !query.isError && (
            <div className="pagination">
              <span>
                {matching.length} {t("quickNotes")} · {t("page")} {page + 1} /{" "}
                {pageCount}
              </span>
              <Button
                variant="ghost"
                disabled={page === 0}
                onClick={() => update({ page: page - 1 })}
              >
                {t("previous")}
              </Button>
              <Button
                variant="ghost"
                disabled={page + 1 >= pageCount}
                onClick={() => update({ page: page + 1 })}
              >
                {t("next")}
              </Button>
            </div>
          )}
        </div>
        {selected && (
          <aside className="document-detail" aria-label={t("select")}>
            <EditingSurface>
              <div className="page-heading">
                <h2>{selected.title}</h2>
                <Button variant="ghost" onClick={() => setSelectedId(null)}>
                  {t("closeDetail")}
                </Button>
              </div>
              <div className="toolbar">
                <Button onClick={() => edit("edit", selected.id)}>
                  {locale === "es"
                    ? "Editar nota / estado"
                    : "Edit note / status"}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => edit("delete", selected.id)}
                >
                  {locale === "es" ? "Eliminar nota" : "Delete note"}
                </Button>
              </div>
              <dl>
                <dt>{t("noteDetails")}</dt>
                <dd
                  style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                >
                  {selected.details || "—"}
                </dd>
                <dt>{t("status")}</dt>
                <dd>{t(labels[selected.status])}</dd>
                <dt>{t("client")}</dt>
                <dd>{selected.client?.name || "—"}</dd>
                <dt>{t("noteAssignees")}</dt>
                <dd>
                  {selected.assignees
                    .map((p) => p.name)
                    .filter(Boolean)
                    .join(", ") || "—"}
                </dd>
                <dt>{t("noteDue")}</dt>
                <dd>{date(selected.dueDate)}</dd>
                <dt>{t("noteCreatedBy")}</dt>
                <dd>{selected.createdByUser?.name || "—"}</dd>
                <dt>{t("noteUpdated")}</dt>
                <dd>{date(selected.updatedAt)}</dd>
              </dl>
              {!!selected.changeHistory.length && (
                <details>
                  <summary>
                    {locale === "es"
                      ? "Historial de cambios"
                      : "Change history"}
                  </summary>
                  {selected.changeHistory.map((entry, index) => (
                    <p key={index}>
                      {date(entry.changedAt)} · {entry.reason || "—"}
                    </p>
                  ))}
                </details>
              )}
            </EditingSurface>
          </aside>
        )}
      </div>
      {draft?.values.mode && query.isSuccess && (
        <NoteEditor
          onClosed={() => {
            const target = opener.current?.isConnected
              ? opener.current
              : document.querySelector<HTMLElement>(
                  ".notes-workspace .toolbar button",
                );
            target?.focus();
          }}
          groupId={groupId}
          scope={scope}
          notes={query.data.notes}
          onSaved={(message) => {
            setNotice(message);
            setSelectedId(null);
          }}
        />
      )}
    </section>
  );
}

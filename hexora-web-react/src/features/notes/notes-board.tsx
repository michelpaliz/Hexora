import { ClipboardPen, UserRound, History, Info, Plus } from "lucide-react";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { statuses, type Note } from "./contracts";
const labels = {
  todo: "noteTodo",
  in_progress: "noteProgress",
  done: "noteDone",
} as const;
const empty = {
  todo: "noteEmptyTodo",
  in_progress: "noteEmptyProgress",
  done: "noteEmptyDone",
} as const;
export function NotesBoard({
  rows,
  matching,
  limits,
  selectedId,
  onSelect,
  status,
  onAdd,
}: {
  rows: Note[];
  matching: Note[];
  limits: Record<Note["status"], number | null>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  status: string;
  onAdd: (status: Note["status"]) => void;
}) {
  const { t, locale } = useLocale();
  const date = (v: string | null | undefined) =>
    v && Number.isFinite(Date.parse(v))
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(v))
      : "—";
  return (
    <div className="notes-board">
      {statuses
        .filter((s) => status === "all" || s === status)
        .map((s) => {
          const items = rows.filter((n) => n.status === s);
          const count = matching.filter((n) => n.status === s).length;
          return (
            <section className="notes-column" key={s} aria-label={t(labels[s])}>
              <header>
                <h2>
                  <span className={`note-dot ${s}`} />
                  {t(labels[s])}
                </h2>
                <span className="status-badge">
                  {count}
                  {limits[s] ? ` / ${limits[s]}` : ""}
                </span>
              </header>
              {items.map((note) => {
                const reason = [...note.changeHistory]
                  .reverse()
                  .find((e) => e.reason?.trim())?.reason;
                return (
                  <article
                    key={note.id}
                    className="note-card"
                    data-selected={selectedId === note.id || undefined}
                  >
                    <button
                      className="row-link"
                      onClick={() => onSelect(note.id)}
                    >
                      {note.title}
                    </button>
                    {note.details && (
                      <p className="note-description">{note.details}</p>
                    )}
                    <p>
                      <UserRound size={14} />
                      <span>
                        {t("noteCreated")}: {date(note.createdAt)} ·{" "}
                        {note.createdByUser?.name || "—"}
                      </span>
                    </p>
                    <p>
                      <History size={14} />
                      <span>
                        {t("noteUpdated")}: {date(note.updatedAt)} ·{" "}
                        {note.updatedByUser?.name || "—"}
                      </span>
                    </p>
                    {reason && (
                      <p>
                        <Info size={14} />
                        <span>
                          {t("noteReason")}: {reason}
                        </span>
                      </p>
                    )}
                    {note.client?.name && (
                      <p>
                        {t("client")}: {note.client.name}
                      </p>
                    )}
                    {!!note.assignees.length && (
                      <p>
                        {t("noteAssignees")}:{" "}
                        {note.assignees
                          .map((p) => p.name)
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    )}
                    {note.dueDate && (
                      <p>
                        {t("noteDue")}: {date(note.dueDate)}
                      </p>
                    )}
                  </article>
                );
              })}
              {!items.length && (
                <div className="note-column-empty">
                  <ClipboardPen size={26} />
                  <p>{count ? t("noteOtherPage") : t(empty[s])}</p>
                  <Button variant="ghost" onClick={() => onAdd(s)}>
                    <Plus size={16} />
                    {locale === "es" ? "Añadir nota" : "Add note"}
                  </Button>
                </div>
              )}
            </section>
          );
        })}
    </div>
  );
}

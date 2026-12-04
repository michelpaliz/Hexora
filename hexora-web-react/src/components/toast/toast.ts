import { create } from "zustand";
import { useWorkspace } from "@/stores/workspace";

/**
 * Hexora's single transient-feedback channel. Temporary UI outcomes only:
 * persistent business events belong to the notification centre.
 */
export type ToastKind = "success" | "error" | "warning" | "info" | "loading";
export type ToastAction = { label: string; onClick: () => void };
export type ToastInput = {
  title: string;
  description?: string;
  action?: ToastAction;
  /** Same key updates the existing toast instead of stacking a duplicate. */
  key?: string;
  /** Override the default duration in ms; null keeps it until dismissed. */
  duration?: number | null;
};
export type Toast = ToastInput & {
  id: string;
  kind: ToastKind;
  /** user:business scope; toasts never cross business/session boundaries. */
  scope: string;
  duration: number | null;
  /** Increments whenever content changes, restarting the dismiss timer. */
  version: number;
  leaving?: boolean;
};

export const TOAST_DURATIONS: Record<ToastKind, number | null> = {
  success: 3000,
  info: 4000,
  warning: 5000,
  error: 6000,
  loading: null,
};
export const MAX_VISIBLE_TOASTS = 3;
export const TOAST_EXIT_MS = 150;

type Store = {
  toasts: Toast[];
  /** Latest announcement per politeness level for the live regions. */
  announcement: { polite: string; assertive: string; seq: number };
};
export const useToasts = create<Store>(() => ({
  toasts: [],
  announcement: { polite: "", assertive: "", seq: 0 },
}));

let counter = 0;
const currentScope = () => useWorkspace.getState().scope || "";
const announce = (toast: Pick<Toast, "kind" | "title" | "description">) => {
  const text = [toast.title, toast.description].filter(Boolean).join(". ");
  useToasts.setState((s) => ({
    announcement: {
      polite: toast.kind === "error" ? s.announcement.polite : text,
      assertive: toast.kind === "error" ? text : s.announcement.assertive,
      seq: s.announcement.seq + 1,
    },
  }));
};

function show(kind: ToastKind, input: ToastInput): string {
  const scope = currentScope();
  const duration =
    input.duration === undefined ? TOAST_DURATIONS[kind] : input.duration;
  const existing = input.key
    ? useToasts
        .getState()
        .toasts.find((t) => t.key === input.key && t.scope === scope && !t.leaving)
    : undefined;
  if (existing) {
    update(existing.id, { ...input, kind, duration });
    return existing.id;
  }
  const toast: Toast = {
    ...input,
    id: `toast-${++counter}`,
    kind,
    scope,
    duration,
    version: 0,
  };
  useToasts.setState((s) => {
    const next = [...s.toasts, toast];
    // Keep at most three: retire the oldest that is not an active operation.
    const visible = next.filter((t) => !t.leaving);
    if (visible.length > MAX_VISIBLE_TOASTS) {
      const oldest = visible.find((t) => t.kind !== "loading");
      if (oldest) return { toasts: next.filter((t) => t.id !== oldest.id) };
    }
    return { toasts: next };
  });
  announce(toast);
  return toast.id;
}

function update(
  id: string,
  patch: Partial<ToastInput> & { kind?: ToastKind },
): boolean {
  let changed: Toast | undefined;
  useToasts.setState((s) => ({
    toasts: s.toasts.map((t) => {
      if (t.id !== id) return t;
      const kind = patch.kind ?? t.kind;
      changed = {
        ...t,
        ...patch,
        kind,
        // A finished operation drops actions that belonged to the old state.
        action: "action" in patch ? patch.action : kind !== t.kind ? undefined : t.action,
        description:
          "description" in patch ? patch.description : kind !== t.kind ? undefined : t.description,
        duration:
          patch.duration !== undefined
            ? patch.duration
            : kind !== t.kind
              ? TOAST_DURATIONS[kind]
              : t.duration,
        version: t.version + 1,
        leaving: false,
      };
      return changed;
    }),
  }));
  if (changed) announce(changed);
  return !!changed;
}

function dismiss(id: string) {
  useToasts.setState((s) => ({
    toasts: s.toasts.map((t) => (t.id === id ? { ...t, leaving: true } : t)),
  }));
  setTimeout(
    () =>
      useToasts.setState((s) => ({
        toasts: s.toasts.filter((t) => t.id !== id || !t.leaving),
      })),
    TOAST_EXIT_MS,
  );
}

export const toast = {
  success: (title: string, input: Omit<ToastInput, "title"> = {}) =>
    show("success", { ...input, title }),
  error: (title: string, input: Omit<ToastInput, "title"> = {}) =>
    show("error", { ...input, title }),
  warning: (title: string, input: Omit<ToastInput, "title"> = {}) =>
    show("warning", { ...input, title }),
  info: (title: string, input: Omit<ToastInput, "title"> = {}) =>
    show("info", { ...input, title }),
  loading: (title: string, input: Omit<ToastInput, "title"> = {}) =>
    show("loading", { ...input, title }),
  update,
  dismiss,
  /** Removes every toast, e.g. on sign-out or business change. */
  clear: () => useToasts.setState({ toasts: [] }),
};

/** Updates an operation's toast, or reports afresh if it was dismissed. */
function settle(id: string, kind: ToastKind, input: ToastInput) {
  const live = useToasts.getState().toasts.some((t) => t.id === id && !t.leaving);
  if (!live || !update(id, { ...input, kind })) show(kind, input);
}

type Outcome = string | { title: string; description?: string };
const asInput = (outcome: Outcome) =>
  typeof outcome === "string" ? { title: outcome } : outcome;

/**
 * Tracks one user-initiated operation in a single toast:
 * loading → success only after `operation` resolves, or → error (with an
 * optional retry). Errors are re-thrown so the owner keeps its own handling.
 */
export async function trackOperation<T>(
  operation: () => Promise<T>,
  messages: {
    key: string;
    loading: Outcome;
    success: Outcome | ((result: T) => Outcome);
    error: Outcome | ((error: unknown) => Outcome | null);
    /** Only offer when repeating the operation is safe. */
    retry?: (error: unknown) => (() => void) | undefined;
    retryLabel?: string;
  },
): Promise<T> {
  const id = toast.loading(asInput(messages.loading).title, {
    ...asInput(messages.loading),
    key: messages.key,
  });
  try {
    const result = await operation();
    const success =
      typeof messages.success === "function"
        ? messages.success(result)
        : messages.success;
    settle(id, "success", { ...asInput(success), key: messages.key });
    return result;
  } catch (error) {
    const outcome =
      typeof messages.error === "function"
        ? messages.error(error)
        : messages.error;
    if (!outcome) toast.dismiss(id);
    else {
      const retry = messages.retry?.(error);
      settle(id, "error", {
        ...asInput(outcome),
        key: messages.key,
        action:
          retry && messages.retryLabel
            ? {
                label: messages.retryLabel,
                onClick: () => {
                  toast.dismiss(id);
                  retry();
                },
              }
            : undefined,
      });
    }
    throw error;
  }
}

import { reconcileDocumentEditor } from "@/features/income/document-save-state";
import { bankDestinations, type BankDestination } from "@/features/bank/navigation";
function localMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}
import { create } from "zustand";
import type { TableView } from "@/lib/column-filters";
import { initialBankFilters, type BankFilters } from "@/features/bank/contracts";
import type { DocumentKind, EditorState } from "@/features/income/document-contracts";
import { z } from "zod";
import {
  incomeHandoffs,
  type IncomeHandoff,
} from "@/features/income/navigation";
export type Destination =
  | "premiumPlans"
  | "invoiceClients"
  | BankDestination
  | "quickNotes"
  | IncomeHandoff
  | "settings"
  | "telegram"
  | "expenses"
  | "aiChat"
  | "notifications"
  | "emails"
  | "workers"
  | "map"
  | "businessChat"
  | "proposals"
  | "presupuestos"
  | "createProposal"
  | "proposalTemplates"
  | "proposalVariables"
  | "proposalImages"
  | "home"
  | "invoices"
  | "clients"
  | "services"
  | "providers"
  | "calendar";
const destination = z.enum([
  "premiumPlans",
  "invoiceClients",
  ...bankDestinations,
  "quickNotes",
  ...incomeHandoffs,
  "settings",
  "telegram",
  "expenses",
  "aiChat",
  "notifications",
  "emails",
  "workers",
  "map",
  "businessChat",
  "proposals",
  "presupuestos",
  "createProposal",
  "proposalTemplates",
  "proposalVariables",
  "proposalImages",
  "home",
  "invoices",
  "clients",
  "services",
  "providers",
  "calendar",
]);
const persisted = z.object({
  tabs: z.array(destination).max(30),
  active: destination,
  recent: z.array(destination).max(5),
  closed: z.array(destination).max(10),
  compact: z.boolean(),
  expandedNodes: z.array(z.string()).default([]),
  collapsedCategories: z.array(z.string()).default([]),
  incomeCollapsed: z.array(z.string()).default([]),
});
type Navigation = z.infer<typeof persisted>;
/** A pending Telegram upload or a quotation the server renders when sending. */
export type TelegramAttachment =
  | { kind: "file"; id: string; file: File }
  | { kind: "quotation"; id: string; label: string; draft: boolean };
export type TelegramDraft = {
  text: string;
  attachments?: TelegramAttachment[];
  replyTo?: { messageId: string; sender: string; preview: string };
  busy?: boolean;
  uncertain?: boolean;
  error?: string;
};
export type InvoiceFilters = {
  search: string;
  status: string;
  payment: string;
  from: string;
  to: string;
};
export const emptyFilters: InvoiceFilters = {
  search: "",
  status: "issued",
  payment: "all",
  from: "",
  to: "",
};
const initial = (): Navigation => ({
  tabs: ["home"],
  active: "home",
  recent: ["home"],
  closed: [],
  compact: false,
  incomeCollapsed: [],
  expandedNodes: [],
  collapsedCategories: [],
});
function save(scope: string, navigation: Navigation) {
  try {
    localStorage.setItem(
      `hexora.react.nav.${scope}`,
      JSON.stringify(persisted.parse(navigation)),
    );
  } catch {
    /* Optional persistence. */
  }
}
function load(scope: string, compact = false): Navigation {
  try {
    return persisted.parse(
      JSON.parse(localStorage.getItem(`hexora.react.nav.${scope}`) || "null"),
    );
  } catch {
    return { ...initial(), compact };
  }
}
type Workspace = Navigation & {
  workerDrafts: Record<string, { values: Record<string, string>; dirty?: boolean; busy?: boolean; uncertain?: boolean; message?: string }>;
  setWorkerDraft: (id: string, patch: Partial<Workspace["workerDrafts"][string]>) => void;
  incomeDrafts: Record<string, { values: Record<string, string>; file?: File; dirty?: boolean; busy?: boolean; uncertain?: boolean; message?: string }>;
  setIncomeDraft: (id: string, patch: Partial<Workspace["incomeDrafts"][string]>) => void;
  receiptFilters: { search: string; status: string; page: number; selected: string };
  setReceiptFilters: (patch: Partial<Workspace["receiptFilters"]>) => void;
  documentEditors: Partial<Record<DocumentKind, EditorState>>;
  setDocumentEditor: (kind: DocumentKind, state: EditorState) => void;
  noteFilters: { search: string; status: string; page: number };
  setNoteFilters: (patch: Partial<Workspace["noteFilters"]>) => void;
  toggleIncomeGroup: (id: string) => void;
  setExpandedNodes: (ids: string[]) => void;
  setCollapsedCategories: (ids: string[]) => void;
  telegramFilters: {
    topicId?: string;
    category?: string;
    accountId: string;
    chatId: string;
    search: string;
    page: number;
    cursors: string[];
  };
  setTelegramFilters: (patch: Partial<Workspace["telegramFilters"]>) => void;
  telegramDrafts: Record<string, TelegramDraft>;
  setTelegramDraft: (key: string, patch: Partial<Workspace["telegramDrafts"][string]>) => void;
  expenseFilters: { search: string; from: string; to: string; page: number };
  setExpenseFilters: (patch: Partial<Workspace["expenseFilters"]>) => void;
  mailFilters: {
    panel?: "mail" | "compose" | "account" | "footers" | "templates";
    view?: "all" | "unread" | "important";
    folder: string;
    search: string;
    cursors: string[];
    selected: string;
  };
  setMailFilters: (patch: Partial<Workspace["mailFilters"]>) => void;
  scope: string;
  businessManagementViews: Record<string, Record<string, string>>;
  setBusinessManagementView: (id: string, patch: Record<string, string>) => void;
  tableViews: Record<string, TableView>;
  setTableView: (id: string, view: TableView) => void;
  homeTab: "summary" | "business" | "members" | "agenda" | "assistant" | "finance" | "activity" | "documents" | "news";
  setHomeTab: (tab: Workspace["homeTab"]) => void;
  homeChartContext: string;
  setHomeChartContext: (value: string) => void;
  aiDraft: string;
  setAiDraft: (value: string) => void;
  chatSelection: string;
  /** Active Settings section and Documentos sub-view; the URL can override it. */
  settingsView: { section: string; documents: string };
  setSettingsView: (patch: Partial<Workspace["settingsView"]>) => void;
  /** Novedades browsing state; survives internal Home tab switches only. */
  newsView: { category: string; page: number; selected: string };
  setNewsView: (patch: Partial<Workspace["newsView"]>) => void;
  chatDrafts: Record<string, { text: string; dirty?: boolean; busy?: boolean; uncertain?: boolean; error?: string }>;
  setChatDraft: (id: string, patch: Partial<Workspace["chatDrafts"][string]>) => void;
  setChatSelection: (id: string) => void;
  filters: InvoiceFilters;
  bankFilters: BankFilters;
  setBankFilters: (patch: Partial<BankFilters>) => void;
  notificationFilters: { search: string; mode: string };
  setNotificationFilters: (
    patch: Partial<Workspace["notificationFilters"]>,
  ) => void;
  mapSearch: string;
  mapPlanning: { open: boolean; date: string; prompt: string };
  setMapPlanning: (patch: Partial<Workspace["mapPlanning"]>) => void;
  setMapSearch: (search: string) => void;
  clientFilters: { search: string; status: string; page: number };
  serviceFilters: { search: string; status: string; page: number };
  workerFilters: {
    month?: string; partners?: boolean; descending?: boolean; grid?: boolean; selected?: string; panel?: "edit" | "create" | "hours";
    /** Narrow layouts: the detail/editor replaces the list until Back. */
    detail?: boolean;
    search: string;
    status: "active" | "archived" | "all";
    page: number;
  };
  setWorkerFilters: (patch: Partial<Workspace["workerFilters"]>) => void;
  calendarFilters: { month: string; page: number; date?: string; view?: string; search?: string; status?: string; mine?: boolean; weather?: boolean; toolsOpen?: boolean; assignee?: string; hoursDraft?: {start:string;end:string;timezone:string} };
  calendarDraft: Record<string, string> | null;
  setCalendarDraft: (draft: Record<string, string> | null) => void;
  calendarPrompt: string;
  setCalendarPrompt: (prompt: string) => void;
  setCalendarFilters: (patch: Partial<Workspace["calendarFilters"]>) => void;
  proposalFilters: { search: string; status: string; page: number };
  setProposalFilters: (patch: Partial<Workspace["proposalFilters"]>) => void;
  presupuestoFilters: { search: string; status: string; page: number };
  setPresupuestoFilters: (
    patch: Partial<Workspace["presupuestoFilters"]>,
  ) => void;
  providerFilters: { search: string; page: number };
  setServiceFilters: (patch: Partial<Workspace["serviceFilters"]>) => void;
  setClientFilters: (patch: Partial<Workspace["clientFilters"]>) => void;
  setProviderFilters: (patch: Partial<Workspace["providerFilters"]>) => void;
  enter: (scope: string, compact?: boolean) => void;
  open: (id: Destination) => void;
  close: (id: Destination) => void;
  toggle: () => void;
  setFilters: (patch: Partial<InvoiceFilters>) => void;
};
export const useWorkspace = create<Workspace>((set, get) => ({
  receiptFilters: {search: "", status: "all", page: 0, selected: ""},
  setReceiptFilters: patch => set(s => ({receiptFilters: {...s.receiptFilters, ...patch}})),
  workerDrafts: {},
  documentEditors: {},
  incomeDrafts: {},
  setIncomeDraft: (id, patch) => set(s => ({ incomeDrafts: { ...s.incomeDrafts, [id]: { ...(s.incomeDrafts[id] ?? { values: {} }), ...patch } } })),
  setWorkerDraft: (id, patch) => set(s => ({ workerDrafts: { ...s.workerDrafts, [id]: { ...s.workerDrafts[id], values: s.workerDrafts[id]?.values || {}, ...patch } } })),
  setDocumentEditor: (kind, state) => set(s => ({documentEditors: {...s.documentEditors, [kind]: reconcileDocumentEditor(s.documentEditors[kind], state)}})),
  setCollapsedCategories: (collapsedCategories) => { const s = get(); set({ collapsedCategories }); save(s.scope, { ...s, collapsedCategories }); },
  setExpandedNodes: (expandedNodes) => { const s = get(); set({ expandedNodes }); save(s.scope, { ...s, expandedNodes }); },
  toggleIncomeGroup: (id) => {
    const s = get();
    const next = {
      ...s,
      incomeCollapsed: s.incomeCollapsed.includes(id)
        ? s.incomeCollapsed.filter((value) => value !== id)
        : [...s.incomeCollapsed, id],
    };
    set(next);
    save(s.scope, next);
  },
  mailFilters: { folder: "INBOX", search: "", cursors: [], selected: "" },
  setMailFilters: (patch) =>
    set((s) => ({ mailFilters: { ...s.mailFilters, ...patch } })),
  ...initial(),
  telegramFilters: {
    accountId: "",
    chatId: "",
    search: "",
    page: 0,
    cursors: [],
  },
  setTelegramFilters: (patch) =>
    set((s) => ({ telegramFilters: { ...s.telegramFilters, ...patch } })),
  telegramDrafts: {},
  setTelegramDraft: (key, patch) => set(s => ({ telegramDrafts: { ...s.telegramDrafts, [key]: { ...(s.telegramDrafts[key] ?? { text: "" }), ...patch } } })),
  scope: "",
  businessManagementViews: {},
  setBusinessManagementView: (id, patch) => set(s => ({ businessManagementViews: { ...s.businessManagementViews, [id]: { ...s.businessManagementViews[id], ...patch } } })),
  tableViews: {},
  setTableView: (id, view) => set(s => ({ tableViews: { ...s.tableViews, [id]: view } })),
  noteFilters: { search: "", status: "all", page: 0 },
  setNoteFilters: (patch) =>
    set((s) => ({ noteFilters: { ...s.noteFilters, ...patch } })),
  expenseFilters: { search: "", from: "", to: "", page: 1 },
  setExpenseFilters: (patch) =>
    set((s) => ({ expenseFilters: { ...s.expenseFilters, ...patch } })),
  homeTab: "summary",
  setHomeTab: (homeTab) => set({ homeTab }),
  homeChartContext: "",
  setHomeChartContext: (homeChartContext) => set({ homeChartContext }),
  aiDraft: "",
  setAiDraft: (aiDraft) => set({ aiDraft }),
  chatSelection: "",
  settingsView: { section: "preferences", documents: "design" },
  setSettingsView: (patch) =>
    set((s) => ({ settingsView: { ...s.settingsView, ...patch } })),
  newsView: { category: "", page: 1, selected: "" },
  setNewsView: (patch) => set((s) => ({ newsView: { ...s.newsView, ...patch } })),
  chatDrafts: {},
  setChatDraft: (id, patch) => set(s => ({ chatDrafts: { ...s.chatDrafts, [id]: { ...(s.chatDrafts[id] ?? { text: "" }), ...patch } } })),
  setChatSelection: (chatSelection) => set({ chatSelection }),
  filters: { ...emptyFilters },
  bankFilters: initialBankFilters(),
  setBankFilters: (patch) => set((s) => ({ bankFilters: { ...s.bankFilters, ...patch } })),
  notificationFilters: { search: "", mode: "all" },
  setNotificationFilters: (patch) =>
    set((s) => ({
      notificationFilters: { ...s.notificationFilters, ...patch },
    })),
  mapSearch: "",
  mapPlanning: {open:false,date:"",prompt:""},
  setMapPlanning: patch => set(s => ({mapPlanning:{...s.mapPlanning,...patch}})),
  setMapSearch: (mapSearch) => set({ mapSearch }),
  clientFilters: { search: "", status: "all", page: 0 },
  serviceFilters: { search: "", status: "all", page: 0 },
  proposalFilters: { search: "", status: "all", page: 0 },
  presupuestoFilters: { search: "", status: "all", page: 0 },
  providerFilters: { search: "", page: 0 },
  workerFilters: { search: "", status: "active", page: 0 },
  calendarDraft: null, calendarPrompt: "",
  calendarFilters: { month: localMonth(), page: 0 },
  setWorkerFilters: (patch) =>
    set((s) => ({ workerFilters: { ...s.workerFilters, ...patch } })),
  setCalendarDraft: (calendarDraft) => set({ calendarDraft }),
  setCalendarPrompt: (calendarPrompt) => set({ calendarPrompt }),
  setCalendarFilters: (patch) =>
    set((s) => ({ calendarFilters: { ...s.calendarFilters, ...patch } })),
  setServiceFilters: (patch) =>
    set((s) => ({ serviceFilters: { ...s.serviceFilters, ...patch } })),
  setClientFilters: (patch) =>
    set((s) => ({ clientFilters: { ...s.clientFilters, ...patch } })),
  setProposalFilters: (patch) => set((s) => ({ proposalFilters: { ...s.proposalFilters, ...patch } })),
  setPresupuestoFilters: (patch) =>
    set((s) => ({ presupuestoFilters: { ...s.presupuestoFilters, ...patch } })),
  setProviderFilters: (patch) =>
    set((s) => ({ providerFilters: { ...s.providerFilters, ...patch } })),
  enter: (scope, compact) => {
    if (scope !== get().scope)
      set({
        ...load(scope, compact),
        businessManagementViews: {},
        tableViews: {},
        workerDrafts: {},
  documentEditors: {},
        incomeDrafts: {},
        receiptFilters: {search: "", status: "all", page: 0, selected: ""},
        noteFilters: { search: "", status: "all", page: 0 },
        telegramFilters: {
          accountId: "",
          chatId: "",
          search: "",
          page: 0,
          cursors: [],
        },
        telegramDrafts: {},
        expenseFilters: { search: "", from: "", to: "", page: 1 },
        scope,
        homeTab: "summary",
        homeChartContext: "",
        aiDraft: "",
        mailFilters: { folder: "INBOX", search: "", cursors: [], selected: "" },
        chatSelection: "",
        newsView: { category: "", page: 1, selected: "" },
        chatDrafts: {},
        filters: { ...emptyFilters },
        bankFilters: initialBankFilters(),
        notificationFilters: { search: "", mode: "all" },
        mapSearch: "",
        mapPlanning: {open:false,date:"",prompt:""},
        clientFilters: { search: "", status: "all", page: 0 },
        serviceFilters: { search: "", status: "all", page: 0 },
        proposalFilters: { search: "", status: "all", page: 0 },
        presupuestoFilters: { search: "", status: "all", page: 0 },
        providerFilters: { search: "", page: 0 },
        workerFilters: { search: "", status: "active", page: 0 },
        calendarDraft: null, calendarPrompt: "",
  calendarFilters: { month: localMonth(), page: 0 },
      });
  },
  open: (id) => {
    const s = get();
    if (s.active === id && s.tabs.includes(id)) return;
    const next = {
      ...s,
      tabs: s.tabs.includes(id) ? s.tabs : [...s.tabs, id],
      active: id,
      recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 5),
      closed: s.closed.filter((x) => x !== id),
    };
    set(next);
    save(s.scope, next);
  },
  close: (id) => {
    const s = get();
    if (id === "home") return;
    const next = {
      ...s,
      tabs: s.tabs.filter((x) => x !== id),
      active: s.active === id ? ("home" as const) : s.active,
      closed: [id, ...s.closed.filter((x) => x !== id)].slice(0, 10),
      recent: s.recent.filter((x) => x !== id),
    };
    set(next);
    save(s.scope, next);
  },
  toggle: () => {
    const s = get();
    const next = { ...s, compact: !s.compact };
    set(next);
    save(s.scope, next);
  },
  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
}));

import { it, expect } from "vitest";
import {
  flattenNavigation,
  navigationAncestors,
  permittedNavigation,
  destinationPath,
  pathDestination,
  navigationIcons,
  setNavigationBranchOpen,
  revealNavigationPath,
  setNavigationCategoryOpen,
  normalizeNavigationExpansion,
} from "../src/app/navigation-tree";
import { incomeDestinations } from "../src/features/income/navigation";
it("has one leaf per destination and preserves income workflows and routes", () => {
  const leaves = flattenNavigation().filter((n) => !n.children);
  const ids = leaves.map((n) => n.destination!);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of incomeDestinations) expect(ids).toContain(id);
  for (const id of ids) expect(pathDestination(destinationPath(id))).toBe(id);
  for (const node of leaves) expect(navigationIcons[node.destination!]).toBe(node.icon);
  expect(navigationAncestors("createInvoice")).toEqual([
    "income",
    "invoice-group",
    "createInvoice",
  ]);
});
it("prunes inaccessible leaves and empty parents", () => {
  expect(permittedNavigation(["home"], false).map((n) => n.id)).toEqual([
    "home",
  ]);
  expect(permittedNavigation(["createInvoice"], false)).toEqual([]);
  expect(permittedNavigation(["createInvoice"], true)[0].id).toBe("income");
});

import { vi } from "vitest";
import { useWorkspace } from "../src/stores/workspace";
it("persists expansion per user/business without altering tabs or drafts", () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  try {
    const state = useWorkspace.getState;
    state().enter("tree-user:one");
    state().setExpandedNodes(["income", "invoice-group"]);
    state().setCollapsedCategories(["menuOperations"]);
    state().setCalendarDraft({ title: "Unsaved event" });
    state().setTableView("invoices", {filters:{status:{values:["draft"]}}});
    state().open("calendar");
    state().open("invoices");
    state().toggle();
    expect(state().calendarDraft?.title).toBe("Unsaved event");
    expect(state().tableViews.invoices.filters.status.values).toEqual(["draft"]);
    expect(state().expandedNodes).toEqual(["income", "invoice-group"]);
    expect(state().collapsedCategories).toEqual(["menuOperations"]);
    state().enter("tree-user:two");
    expect(state().expandedNodes).toEqual([]);
    expect(state().collapsedCategories).toEqual([]);
    expect(state().calendarDraft).toBeNull();
    expect(state().tableViews).toEqual({});
    state().enter("tree-user:one");
    expect(state().expandedNodes).toEqual(["income", "invoice-group"]);
    expect(state().collapsedCategories).toEqual(["menuOperations"]);
    expect(state().tabs).toEqual(["home", "calendar", "invoices"]);
    expect(state().active).toBe("invoices");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("separates proposals and financial quotations with independent ancestors", () => {
  expect(navigationAncestors("proposals")).toEqual(["proposal-group", "proposals"]);
  expect(navigationAncestors("proposalTemplates")).toEqual(["proposal-group", "proposalTemplates"]);
  expect(navigationAncestors("createQuotation")).toEqual(["quotation-group", "createQuotation"]);
  expect(navigationAncestors("convertQuotation")).toEqual(["quotation-group", "convertQuotation"]);
  expect(navigationIcons.proposals).not.toBe(navigationIcons.presupuestos);
  expect(permittedNavigation(["proposals", "presupuestos", "convertQuotation"], false).flatMap(n => n.children || [])
    .map(n => n.destination)).toEqual(["proposals", "presupuestos"]);
});
it("retains independent listing filters across tabs and clears them across businesses", () => {
  const state = useWorkspace.getState;
  state().enter("document-modules:one");
  state().setProposalFilters({search:"Commercial",status:"draft"});
  state().setPresupuestoFilters({search:"Financial",status:"issued"});
  state().open("proposals"); state().open("presupuestos");
  expect(state().proposalFilters.search).toBe("Commercial");
  expect(state().presupuestoFilters.search).toBe("Financial");
  state().enter("document-modules:two");
  expect(state().proposalFilters.search).toBe("");
  expect(state().presupuestoFilters.search).toBe("");
});

it("accordions sibling groups, retaining descendant preferences and unrelated modules", () => {
  const initial = ["income", "invoice-group", "bank-group", "bank-analytics", "bank-performance"];
  const receipts = setNavigationBranchOpen(initial, "receipt-group", true);
  expect(receipts).not.toContain("invoice-group");
  expect(receipts).toEqual(["income", "bank-group", "bank-analytics", "bank-performance", "receipt-group"]);
  expect(setNavigationBranchOpen(receipts, "client-group", true)).toContain("income");
  const advanced = setNavigationBranchOpen(receipts, "bank-advanced", true);
  expect(advanced).not.toContain("bank-performance");
  expect(advanced).toContain("receipt-group");
  expect(setNavigationBranchOpen(advanced, "bank-group", false)).toContain("bank-advanced");
  expect(setNavigationBranchOpen(advanced, "unknown", true)).toEqual(advanced);
  expect(setNavigationBranchOpen(advanced, "home", true)).toEqual(advanced);
  const revealed = revealNavigationPath(receipts, "createInvoice");
  expect(revealed).toContain("invoice-group");
  expect(revealed).not.toContain("receipt-group");
  expect(revealed).not.toContain("bank-group");
});

it("accordions root siblings within their category, preserving descendant memory", () => {
 const expanded = ["income", "invoice-group", "client-group"];
 const next = setNavigationBranchOpen(expanded, "bank-group", true);
 expect(next).not.toContain("income");
 expect(next).toContain("invoice-group");
 expect(next).toContain("client-group");
 expect(setNavigationBranchOpen(next, "income", true)).toContain("invoice-group");
 expect(normalizeNavigationExpansion(["income", "bank-group", "invoice-group", "receipt-group"])).toEqual(["bank-group", "receipt-group"]);
});
it("allows multiple siblings at every level when automatic collapse is disabled", () => {
 expect(setNavigationBranchOpen(["income"], "bank-group", true, false)).toEqual(["income", "bank-group"]);
 expect(setNavigationBranchOpen(["invoice-group"], "receipt-group", true, false)).toEqual(["invoice-group", "receipt-group"]);
 expect(revealNavigationPath(["bank-group", "receipt-group"], "createInvoice", false)).toEqual(["bank-group", "receipt-group", "income", "invoice-group"]);
});
it("category disclosure does not lose submenu state and may close the open category", () => {
 const collapsed = setNavigationCategoryOpen([], "menuOperations", true);
 expect(collapsed).not.toContain("menuOperations");
 expect(collapsed).toContain("menuManagement");
 expect(setNavigationCategoryOpen(collapsed,"menuOperations",false)).toContain("menuOperations");
 expect(setNavigationCategoryOpen(collapsed,"menuManagement",true,false)).not.toContain("menuOperations");
 expect(setNavigationCategoryOpen(collapsed,"menuManagement",true,false)).not.toContain("menuManagement");
});

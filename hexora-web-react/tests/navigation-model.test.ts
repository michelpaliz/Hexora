import { it, expect } from "vitest";
import {
  flattenNavigation,
  navigationAncestors,
  permittedNavigation,
  destinationPath,
  pathDestination,
  navigationIcons,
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
    state().setCalendarDraft({ title: "Unsaved event" });
    state().setTableView("invoices", {filters:{status:{values:["draft"]}}});
    state().open("calendar");
    state().open("invoices");
    state().toggle();
    expect(state().calendarDraft?.title).toBe("Unsaved event");
    expect(state().tableViews.invoices.filters.status.values).toEqual(["draft"]);
    expect(state().expandedNodes).toEqual(["income", "invoice-group"]);
    state().enter("tree-user:two");
    expect(state().expandedNodes).toEqual([]);
    expect(state().calendarDraft).toBeNull();
    expect(state().tableViews).toEqual({});
    state().enter("tree-user:one");
    expect(state().expandedNodes).toEqual(["income", "invoice-group"]);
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

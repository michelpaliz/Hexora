import {
  House,
  Upload, BarChart3, Link, Activity, ArrowLeftRight, ShieldCheck,
  Sparkles,
  Award,
  FileText,
  Users,
  TrendingDown,
  Landmark,
  CalendarDays,
  Map,
  SquareKanban,
  MessageCircle,
  Mail,
  Send,
  Bell,
  Settings,
  Wrench,
  ContactRound,
  Repeat2,
  Plus,
  Shapes,
  ChartNoAxesCombined,
  GitMerge, Calculator, LayoutTemplate, Images, Braces,
  HardHat,
  type LucideIcon,
} from "lucide-react";
import type { Destination } from "@/stores/workspace";
import type { useLocale } from "@/i18n";
type Label = Parameters<ReturnType<typeof useLocale>["t"]>[0];
type Base = { id: string; label: Label; icon: LucideIcon };
export type NavigationNode = Base &
  (
    | { children: readonly NavigationNode[]; destination?: never }
    | {
        destination: Destination;
        route: string;
        permission?: "billing";
        external?: "flutter";
        children?: never;
      }
  );
const leaf = (
  destination: Destination,
  icon: LucideIcon,
  label: Label = destination,
  permission?: "billing",
  external?: "flutter",
): NavigationNode => ({
  id: destination,
  destination,
  route: destination === "home" ? "/" : `/${destination}`,
  label,
  icon,
  permission,
  external,
});
export const navigationTree: readonly NavigationNode[] = [
  leaf("home", House),
  leaf("aiChat", Sparkles),
  leaf("premiumPlans", Award),
  {
    id: "income",
    label: "incomeMenu",
    icon: FileText,
    children: [
      {
        id: "invoice-group",
        label: "invoices",
        icon: FileText,
        children: [
          leaf("invoices", FileText, "incomeAllInvoices"),
          leaf("recurringInvoices", Repeat2, "incomeRecurring"),
          leaf("invoiceSends", Mail, "navSends"),
          leaf("createInvoice", Plus, "createInvoice", "billing"),
        ],
      },
      {
        id: "receipt-group",
        label: "receipts",
        icon: FileText,
        children: [
          leaf("receipts", FileText, "incomeAll"),
          leaf("recurringReceipts", Repeat2, "incomeRecurring"),
          leaf("createReceipt", Plus, "createReceipt", "billing"),
        ],
      },
      leaf("invoiceClients", Users, "invoiceClients"),
    ],
  },
  {
    id: "proposal-group",
    label: "proposals",
    icon: FileText,
    children: [
      leaf("proposals", FileText, "incomeAllInvoices"),
      leaf("createProposal", Plus),
      leaf("proposalTemplates", LayoutTemplate),
      leaf("proposalImages", Images),
      leaf("proposalVariables", Braces),
    ],
  },
  {
    id: "quotation-group",
    label: "presupuestos",
    icon: Calculator,
    children: [
      leaf("presupuestos", Calculator, "incomeAll"),
      leaf("createQuotation", Plus, "createQuotation", "billing"),
      leaf("convertQuotation", GitMerge, "convertQuotation", "billing"),
    ],
  },
  leaf("expenses", TrendingDown),
  { id: "bank-group", label: "bank", icon: Landmark, children: [
    leaf("bankImport", Upload), leaf("bank", Landmark, "bankTransactions"),
    {id:"bank-analytics",label:"bankAnalyticsNav",icon:BarChart3,children:[
      leaf("bankOverview",BarChart3),
      {id:"bank-performance",label:"bankPerformanceNav",icon:ChartNoAxesCombined,children:[leaf("bankSplit",ChartNoAxesCombined),leaf("bankVolume",BarChart3),leaf("bankTicket",BarChart3),leaf("bankAverageMovement",BarChart3),leaf("bankTrends",ChartNoAxesCombined)]},
      {id:"bank-movements",label:"bankMovementsNav",icon:Activity,children:[leaf("bankLinked",Link),leaf("bankActivity",Activity),leaf("bankMerchants",BarChart3)]},
      {id:"bank-advanced",label:"bankAdvancedNav",icon:ShieldCheck,children:[leaf("bankComparison",ArrowLeftRight),leaf("bankStatus",ShieldCheck)]},
    ]},
  ]},
  {
    id: "client-group",
    label: "clients",
    icon: Users,
    children: [
      leaf("clients", Users, "incomeAll"),
      leaf("services", Wrench),
      leaf("providers", ContactRound),
      leaf("organizeClients", Shapes),
      leaf("incomeAnalysis", ChartNoAxesCombined),
      leaf("createClientService", Plus, "createClientService", "billing"),
    ],
  },
  leaf("workers", HardHat),
  leaf("calendar", CalendarDays),
  leaf("map", Map),
  leaf("quickNotes", SquareKanban, "menuQuickNotes"),
  leaf("businessChat", MessageCircle),
  leaf("emails", Mail, "menuEmails"),
  leaf("telegram", Send),
  leaf("notifications", Bell),
  leaf("settings", Settings),
];
export function flattenNavigation(
  nodes: readonly NavigationNode[] = navigationTree,
): NavigationNode[] {
  return nodes.flatMap((node) => [
    node,
    ...(node.children ? flattenNavigation(node.children) : []),
  ]);
}
export function navigationAncestors(
  destination: Destination,
  nodes: readonly NavigationNode[] = navigationTree,
): string[] {
  for (const node of nodes) {
    if (node.destination === destination) return [node.id];
    if (node.children) {
      const path = navigationAncestors(destination, node.children);
      if (path.length) return [node.id, ...path];
    }
  }
  return [];
}
export function permittedNavigation(
  allowed: readonly Destination[],
  billing: boolean,
  nodes: readonly NavigationNode[] = navigationTree,
): NavigationNode[] {
  return nodes.flatMap<NavigationNode>((node) => {
    if (node.children) {
      const children = permittedNavigation(allowed, billing, node.children);
      return children.length ? [{ ...node, children }] : [];
    }
    return allowed.includes(node.destination) &&
      (node.permission !== "billing" || billing)
      ? [node]
      : [];
  });
}
export const legacyDestinations = flattenNavigation()
  .filter((n) => !n.children && n.external)
  .map((n) => n.destination!);
export function destinationPath(id: Destination) {
  const node = flattenNavigation().find((n) => n.destination === id);
  return node && !node.children ? node.route : "/";
}
/** Canonical destination icons for tabs, shortcuts, headers and navigation. */
export const navigationIcons = Object.fromEntries(
  flattenNavigation().filter((node) => node.destination)
    .map((node) => [node.destination, node.icon]),
) as Record<Destination, LucideIcon>;
export function pathDestination(path: string): Destination {
  return (
    flattenNavigation().find((n) => !n.children && n.route === path)
      ?.destination ?? "home"
  );
}

/** Category headings do not participate in disclosure or workspace routing. */
export function navigationCategory(id: string): Label {
  if (["home", "aiChat", "premiumPlans"].includes(id)) return "menuGeneral";
  if (["income", "proposal-group", "quotation-group", "expenses", "bank-group"].includes(id)) return "menuOperations";
  if (["client-group", "workers", "calendar", "map", "quickNotes"].includes(id)) return "menuManagement";
  if (id === "settings") return "menuConfiguration";
  return "menuCommunication";
}

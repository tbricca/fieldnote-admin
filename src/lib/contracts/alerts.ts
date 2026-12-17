/** alertsApi + searchApi: the bell drawer and the ⌘K palette. */
import { tasksSync } from "./analytics";
import { backend, mock, USE_MOCKS } from "./config";
import { contentOverviewSync } from "./content";
import { customerName } from "./derive";
import { emit, getDb } from "./store";

export type AlertSeverity = "critical" | "warning" | "info";

export interface Alert {
  id: string;
  severity: AlertSeverity;
  title: string;
  body: string;
  href: string;
  read: boolean;
  group: "Commerce + content" | "Orders" | "Integrations";
}

const readIds = new Set<string>();

function alertsSync(): Alert[] {
  const tasks = tasksSync();
  const content = contentOverviewSync();
  const out: Omit<Alert, "read">[] = [];
  for (const a of content.stockAlerts) {
    out.push({
      id: `stock-${a.entryId}-${a.productId}`,
      severity: a.severity,
      group: "Commerce + content",
      title: a.available <= 0 ? `${a.productTitle} is sold out but featured` : `${a.productTitle}: ${a.available} left`,
      body: `Featured in the ${a.entryStatus === "scheduled" ? "scheduled" : "live"} ${a.slotOrPath ? `"${a.entryName}" (${a.slotOrPath})` : `"${a.entryName}"`}.`,
      href: `/products/${a.productId}`,
    });
  }
  if (tasks.pastSla) out.push({ id: "sla", severity: "warning", group: "Orders", title: `${tasks.pastSla} orders past the 48h SLA`, body: "Unfulfilled for more than two days.", href: "/orders?tab=unfulfilled&sla=1" });
  if (tasks.failedPayments) out.push({ id: "failed", severity: "warning", group: "Orders", title: `${tasks.failedPayments} failed payments`, body: "Cards declined. Customers have been emailed a retry link.", href: "/orders?tab=awaiting_payment&failed=1" });
  if (tasks.highRisk) out.push({ id: "risk", severity: "warning", group: "Orders", title: `${tasks.highRisk} high-risk order${tasks.highRisk > 1 ? "s" : ""} to review`, body: "Fraud analysis flagged these before fulfillment.", href: "/orders?tab=unfulfilled&risk=high" });
  if (tasks.returnsOutsideWindow) out.push({ id: "window", severity: "info", group: "Orders", title: `${tasks.returnsOutsideWindow} returns outside the 30-day window`, body: "Need a decision: approve as a courtesy or deny.", href: "/returns" });
  const builderLive = process.env.NEXT_PUBLIC_CONTENT_SOURCE === "builder";
  out.push({ id: "int-commerce", severity: "info", group: "Integrations", title: "Commerce API: operational", body: "Mock Shopify Admin API · p95 140 ms", href: "/" });
  out.push({ id: "int-builder", severity: "info", group: "Integrations", title: `Builder Content API: ${builderLive ? "connected" : "demo entries"}`, body: builderLive ? "Reading the Fieldnote space." : "Set NEXT_PUBLIC_CONTENT_SOURCE=builder to read the real space.", href: "/content" });
  out.push({ id: "int-cloudinary", severity: "info", group: "Integrations", title: "Cloudinary: operational", body: "Product imagery CDN", href: "/products" });
  return out.map((a) => ({ ...a, read: readIds.has(a.id) || a.group === "Integrations" }));
}

export interface SearchResults {
  orders: { id: string; name: string; customer: string; total: number }[];
  customers: { id: string; name: string; email: string }[];
  products: { id: string; title: string; sku?: string; imageUrl?: string }[];
}

export function searchSync(raw: string, limit = 5): SearchResults {
  const db = getDb();
  let q = raw.trim().toLowerCase();
  let scope: "all" | "orders" | "customers" | "products" = "all";
  if (q.startsWith("#")) scope = "orders";
  else if (q.startsWith("@")) scope = "customers";
  else if (q.startsWith("$")) scope = "products";
  if (scope !== "all") q = q.slice(1).trim();
  const empty: SearchResults = { orders: [], customers: [], products: [] };
  if (!q && scope === "all") return empty;
  const customers = new Map(db.customers.map((c) => [c.id, c]));
  const res: SearchResults = { orders: [], customers: [], products: [] };
  if (scope === "all" || scope === "orders") {
    res.orders = db.orders
      .filter((o) => o.name.slice(1).startsWith(q) || (scope === "orders" && !q) || (scope === "all" && customerName(customers.get(o.customerId)!).toLowerCase().includes(q) && q.length > 2))
      .slice(0, limit)
      .map((o) => ({ id: o.id, name: o.name, customer: customerName(customers.get(o.customerId)!), total: o.total }));
  }
  if (scope === "all" || scope === "customers") {
    res.customers = db.customers
      .filter((c) => !q || `${c.firstName} ${c.lastName} ${c.email} ${c.company ?? ""}`.toLowerCase().includes(q))
      .slice(0, limit)
      .map((c) => ({ id: c.id, name: customerName(c), email: c.email }));
  }
  if (scope === "all" || scope === "products") {
    res.products = db.products
      .map((p) => ({ p, sku: p.variants.find((v) => v.sku.toLowerCase().includes(q))?.sku }))
      .filter(({ p, sku }) => !q || p.title.toLowerCase().includes(q) || sku)
      .slice(0, limit)
      .map(({ p, sku }) => ({ id: p.id, title: p.title, sku, imageUrl: p.imageUrl }));
  }
  return res;
}

export const alertsApi = {
  list(): Promise<Alert[]> {
    if (!USE_MOCKS) return backend<never>("GET /admin/alerts");
    return mock(() => alertsSync(), 60);
  },
  markRead(ids: string[], read = true) {
    if (!USE_MOCKS) return backend<never>("POST /admin/alerts/read");
    return mock(() => {
      ids.forEach((id) => (read ? readIds.add(id) : readIds.delete(id)));
      emit();
      return { ok: true };
    }, 0);
  },
};

export const searchApi = {
  search(q: string): Promise<SearchResults> {
    if (!USE_MOCKS) return backend<never>("GET /admin/search");
    return mock(() => searchSync(q), 30);
  },
};

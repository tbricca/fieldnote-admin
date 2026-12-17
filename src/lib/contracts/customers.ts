/** customersApi. TODO(backend): Admin GraphQL `customers`, `customer`, `customerUpdate`. */
import { backend, mock, USE_MOCKS } from "./config";
import { customerName, orderDisplayStatus } from "./derive";
import { dayKey, startOfDay } from "./seed";
import { audit, emit, getDb } from "./store";
import type { Customer, CustomerStatus, Order, Page, ReturnRequest } from "./types";

export type CustomerTab = "all" | CustomerStatus | "pro";

export interface CustomerRow extends Customer {
  name: string;
  orderCount: number;
  spend: number;
  lastOrderAt?: string;
}

export interface CustomerList extends Page<CustomerRow> {
  counts: Record<CustomerTab, number>;
}

export interface CustomerSummary {
  total: number;
  active: number;
  pending: number;
  newThisPeriod: number;
  newPrevPeriod: number;
  activePrev: number;
  totalPrev: number;
  signups: { date: string; count: number; prevCount: number }[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function stats(orders: Order[]) {
  const m = new Map<string, { count: number; spend: number; last?: string }>();
  for (const o of orders) {
    if (o.cancelledAt) continue;
    const s = m.get(o.customerId) ?? { count: 0, spend: 0 };
    s.count += 1;
    s.spend += o.total - o.totalRefunded;
    if (!s.last || o.createdAt > s.last) s.last = o.createdAt;
    m.set(o.customerId, s);
  }
  return m;
}

export interface CustomerListQuery {
  tab?: CustomerTab;
  q?: string;
  sort?: "name" | "email" | "status" | "tier" | "verified" | "lastLogin" | "orders" | "spend" | "created";
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

function matchesTab(c: Customer, tab: CustomerTab) {
  if (tab === "all") return true;
  if (tab === "pro") return c.isPro;
  return c.status === tab;
}

export function listCustomersSync(query: CustomerListQuery = {}): CustomerList {
  const db = getDb();
  const s = stats(db.orders);
  const q = query.q?.trim().toLowerCase();
  const base = db.customers.filter((c) => !q || `${c.firstName} ${c.lastName} ${c.email} ${c.id} ${c.company ?? ""}`.toLowerCase().includes(q));
  const tabs: CustomerTab[] = ["all", "active", "inactive", "pending", "pro"];
  const counts = Object.fromEntries(tabs.map((t) => [t, base.filter((c) => matchesTab(c, t)).length])) as Record<CustomerTab, number>;
  const rows: CustomerRow[] = base
    .filter((c) => matchesTab(c, query.tab ?? "all"))
    .map((c) => ({ ...c, name: customerName(c), orderCount: s.get(c.id)?.count ?? 0, spend: r2(s.get(c.id)?.spend ?? 0), lastOrderAt: s.get(c.id)?.last }));
  const dir = query.dir === "asc" ? 1 : -1;
  const key = query.sort ?? "created";
  const tierRank = { basic: 0, trail: 1, summit: 2 };
  rows.sort((a, b) => {
    switch (key) {
      case "name": return a.name.localeCompare(b.name) * dir;
      case "email": return a.email.localeCompare(b.email) * dir;
      case "status": return a.status.localeCompare(b.status) * dir;
      case "tier": return (tierRank[a.tier] - tierRank[b.tier]) * dir;
      case "verified": return (Number(a.verified) - Number(b.verified)) * dir;
      case "lastLogin": return (a.lastLoginAt ?? "").localeCompare(b.lastLoginAt ?? "") * dir;
      case "orders": return (a.orderCount - b.orderCount) * dir;
      case "spend": return (a.spend - b.spend) * dir;
      default: return a.createdAt.localeCompare(b.createdAt) * dir;
    }
  });
  const pageSize = query.pageSize ?? 25;
  const page = Math.max(1, query.page ?? 1);
  return { items: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, pageSize, counts };
}

function findCustomer(id: string) {
  const c = getDb().customers.find((x) => x.id === id);
  if (!c) throw new Error(`Customer ${id} not found`);
  return c;
}

export const customersApi = {
  list(query: CustomerListQuery = {}): Promise<CustomerList> {
    if (!USE_MOCKS) return backend<never>("GET /admin/customers");
    return mock(() => listCustomersSync(query));
  },

  /** KPI tiles + signups chart. `days` is the period length; compares to the period before. */
  summary(days = 30): Promise<CustomerSummary> {
    if (!USE_MOCKS) return backend<never>("GET /admin/customers/summary");
    return mock(() => {
      const db = getDb();
      const now = Date.now();
      const today = startOfDay(new Date(now)).getTime();
      const start = today - (days - 1) * 86400_000;
      const prevStart = start - days * 86400_000;
      const created = (c: Customer) => new Date(c.createdAt).getTime();
      const signups = Array.from({ length: days }, (_, i) => {
        const d0 = start + i * 86400_000;
        const p0 = prevStart + i * 86400_000;
        return {
          date: dayKey(new Date(d0)),
          count: db.customers.filter((c) => created(c) >= d0 && created(c) < d0 + 86400_000).length,
          prevCount: db.customers.filter((c) => created(c) >= p0 && created(c) < p0 + 86400_000).length,
        };
      });
      const active = db.customers.filter((c) => c.status === "active");
      return {
        total: db.customers.length,
        totalPrev: db.customers.filter((c) => created(c) < start).length,
        active: active.length,
        activePrev: active.filter((c) => created(c) < start).length,
        pending: db.customers.filter((c) => c.status === "pending").length,
        newThisPeriod: db.customers.filter((c) => created(c) >= start).length,
        newPrevPeriod: db.customers.filter((c) => created(c) >= prevStart && created(c) < start).length,
        signups,
      };
    });
  },

  get(id: string): Promise<{ customer: Customer; orders: (Order & { displayStatus: ReturnType<typeof orderDisplayStatus> })[]; returns: ReturnRequest[]; spend: number }> {
    if (!USE_MOCKS) return backend<never>(`GET /admin/customers/${id}`);
    return mock(() => {
      const db = getDb();
      const customer = findCustomer(id);
      const orders = db.orders.filter((o) => o.customerId === id).map((o) => ({ ...o, displayStatus: orderDisplayStatus(o) }));
      return {
        customer,
        orders,
        returns: db.returns.filter((r) => r.customerId === id),
        spend: r2(orders.filter((o) => !o.cancelledAt).reduce((s, o) => s + o.total - o.totalRefunded, 0)),
      };
    });
  },

  setStatus(ids: string[], status: "active" | "inactive") {
    if (!USE_MOCKS) return backend<never>("POST /admin/customers/status");
    return mock(() => {
      const changed: { id: string; previous: CustomerStatus }[] = [];
      for (const id of ids) {
        const c = findCustomer(id);
        if (c.status === status) continue;
        if (status === "active" && c.status === "pending") continue; // can't skip verification
        changed.push({ id, previous: c.status });
        c.status = status;
        audit({ action: status === "inactive" ? "customer.deactivated" : "customer.reactivated", targetType: "customer", targetId: id, summary: `${status === "inactive" ? "Deactivated" : "Reactivated"} ${customerName(c)}` });
      }
      emit();
      return { changed };
    });
  },

  /** Undo for setStatus: put each customer back exactly as they were. */
  restoreStatus(changes: { id: string; previous: CustomerStatus }[]) {
    if (!USE_MOCKS) return backend<never>("POST /admin/customers/status/restore");
    return mock(() => {
      for (const ch of changes) findCustomer(ch.id).status = ch.previous;
      emit();
      return { ok: true };
    });
  },

  resendVerification(id: string) {
    if (!USE_MOCKS) return backend<never>(`POST /admin/customers/${id}/verification`);
    return mock(() => {
      const c = findCustomer(id);
      c.verificationSentAt = new Date().toISOString();
      audit({ action: "customer.verification_sent", targetType: "customer", targetId: id, summary: `Resent identity verification to ${c.email}` });
      emit();
      return { sentTo: c.email };
    });
  },
};

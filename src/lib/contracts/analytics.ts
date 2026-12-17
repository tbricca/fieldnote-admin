/**
 * analyticsApi: Home KPIs, charts and the "needs attention" queue.
 * TODO(backend): ShopifyQL (`shopifyqlQuery`) for sales/sessions, plus the
 * order/return/inventory counts below.
 */
import { backend, mock, USE_MOCKS } from "./config";
import { hasFailedPayment, isAwaitingPayment, isOutsideReturnWindow, isPastSla, lowStockLevels, needsFulfillment } from "./derive";
import { dayKey, startOfDay } from "./seed";
import { getDb } from "./store";
import type { Channel, Db, Order } from "./types";

export type RangeKey = "today" | "7d" | "30d" | "90d";
export const RANGE_LABEL: Record<RangeKey, string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days" };
const RANGE_DAYS: Record<RangeKey, number> = { today: 1, "7d": 7, "30d": 30, "90d": 90 };

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export interface Kpi {
  key: "sales" | "orders" | "sessions" | "conversion" | "aov" | "returnRate";
  label: string;
  value: number;
  previous: number;
  format: "money" | "number" | "percent";
  /** For return rate, going down is good. */
  goodWhen: "up" | "down";
}

export interface SeriesPoint {
  label: string; // ISO date or hour label
  value: number;
  previous: number;
}

export interface Overview {
  range: RangeKey;
  window: { start: string; end: string; prevStart: string; prevEnd: string };
  kpis: Kpi[];
  sales: SeriesPoint[];
  bucket: "hour" | "day" | "week";
  /** The last bucket is still in progress (today, this hour, this week). */
  partialLast: boolean;
  byChannel: { channel: Channel; sales: number; orders: number; previous: number }[];
  topProducts: { productId: string; title: string; units: number; revenue: number; imageUrl?: string }[];
}

export interface Tasks {
  toFulfill: number;
  pastSla: number;
  failedPayments: number;
  invoicesDue: number;
  returnRequests: number;
  returnsOutsideWindow: number;
  lowStockSkus: number;
  pendingVerification: number;
  highRisk: number;
}

function windowFor(range: RangeKey, now: number) {
  const today = startOfDay(new Date(now)).getTime();
  if (range === "today") {
    const elapsed = now - today;
    return { start: today, end: now, prevStart: today - DAY, prevEnd: today - DAY + elapsed };
  }
  const days = RANGE_DAYS[range];
  const start = today - (days - 1) * DAY;
  return { start, end: now, prevStart: start - days * DAY, prevEnd: start };
}

const inWindow = (iso: string, a: number, b: number) => {
  const t = new Date(iso).getTime();
  return t >= a && t < b;
};

const net = (o: Order) => o.total - o.totalRefunded;

function sessionsBetween(db: Db, a: number, b: number) {
  let total = 0;
  for (const d of db.traffic) {
    const t0 = new Date(`${d.date}T00:00:00`).getTime();
    const t1 = t0 + DAY;
    const overlap = Math.max(0, Math.min(b, t1) - Math.max(a, t0));
    if (overlap > 0) total += d.sessions * (overlap / DAY);
  }
  return Math.round(total);
}

function metrics(db: Db, a: number, b: number) {
  const orders = db.orders.filter((o) => !o.cancelledAt && inWindow(o.createdAt, a, b));
  const sales = orders.reduce((s, o) => s + net(o), 0);
  const gross = orders.reduce((s, o) => s + o.total, 0);
  const sessions = sessionsBetween(db, a, b);
  const webOrders = orders.filter((o) => o.channel === "web").length;
  // Returns requested in the window (not "returns of orders placed in the
  // window", which always looks low for recent periods).
  const returns = db.returns.filter((r) => r.kind === "return" && inWindow(r.requestedAt, a, b)).length;
  return {
    orders,
    sales,
    count: orders.length,
    sessions,
    conversion: sessions ? webOrders / sessions : 0,
    aov: orders.length ? gross / orders.length : 0,
    returnRate: orders.length ? returns / orders.length : 0,
  };
}

export function overviewSync(range: RangeKey): Overview {
  const db = getDb();
  const now = Date.now();
  const w = windowFor(range, now);
  const cur = metrics(db, w.start, w.end);
  const prev = metrics(db, w.prevStart, w.prevEnd);

  const kpis: Kpi[] = [
    { key: "sales", label: "Total sales", value: cur.sales, previous: prev.sales, format: "money", goodWhen: "up" },
    { key: "orders", label: "Orders", value: cur.count, previous: prev.count, format: "number", goodWhen: "up" },
    { key: "sessions", label: "Sessions", value: cur.sessions, previous: prev.sessions, format: "number", goodWhen: "up" },
    { key: "conversion", label: "Conversion rate", value: cur.conversion, previous: prev.conversion, format: "percent", goodWhen: "up" },
    { key: "aov", label: "Average order value", value: cur.aov, previous: prev.aov, format: "money", goodWhen: "up" },
    { key: "returnRate", label: "Return rate", value: cur.returnRate, previous: prev.returnRate, format: "percent", goodWhen: "down" },
  ];

  // Sales series: hourly for today, daily up to 30d, weekly for 90d.
  const bucket: Overview["bucket"] = range === "today" ? "hour" : range === "90d" ? "week" : "day";
  const size = bucket === "hour" ? HOUR : bucket === "day" ? DAY : 7 * DAY;
  const count = bucket === "hour" ? 24 : Math.ceil((w.end - w.start) / size);
  const sales: SeriesPoint[] = [];
  for (let i = 0; i < count; i++) {
    const a = w.start + i * size;
    const pa = w.prevStart + i * size;
    const future = a > now;
    sales.push({
      label: bucket === "hour" ? new Date(a).toISOString() : dayKey(new Date(a)),
      value: future ? NaN : cur.orders.filter((o) => inWindow(o.createdAt, a, a + size)).reduce((s, o) => s + net(o), 0),
      previous: db.orders.filter((o) => !o.cancelledAt && inWindow(o.createdAt, pa, pa + size)).reduce((s, o) => s + net(o), 0),
    });
  }

  const channels: Channel[] = ["web", "store", "pro"];
  const byChannel = channels.map((channel) => ({
    channel,
    sales: cur.orders.filter((o) => o.channel === channel).reduce((s, o) => s + net(o), 0),
    orders: cur.orders.filter((o) => o.channel === channel).length,
    previous: prev.orders.filter((o) => o.channel === channel).reduce((s, o) => s + net(o), 0),
  }));

  const byProduct = new Map<string, { units: number; revenue: number }>();
  for (const o of cur.orders) {
    const share = o.subtotal ? 1 - o.discount / o.subtotal : 1;
    for (const li of o.lineItems) {
      const s = byProduct.get(li.productId) ?? { units: 0, revenue: 0 };
      s.units += li.quantity;
      s.revenue += li.price * li.quantity * share;
      byProduct.set(li.productId, s);
    }
  }
  const topProducts = [...byProduct.entries()]
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 5)
    .map(([productId, s]) => {
      const p = db.products.find((x) => x.id === productId)!;
      return { productId, title: p.title, units: s.units, revenue: Math.round(s.revenue), imageUrl: p.imageUrl };
    });

  const iso = (t: number) => new Date(t).toISOString();
  const lastStart = w.start + (count - 1) * size;
  const partialLast = bucket !== "hour" && lastStart + size > now;
  return { range, window: { start: iso(w.start), end: iso(w.end), prevStart: iso(w.prevStart), prevEnd: iso(w.prevEnd) }, kpis, sales, bucket, partialLast, byChannel, topProducts };
}

export function tasksSync(): Tasks {
  const db = getDb();
  const now = Date.now();
  const orders = new Map(db.orders.map((o) => [o.id, o]));
  return {
    toFulfill: db.orders.filter(needsFulfillment).length,
    pastSla: db.orders.filter((o) => isPastSla(o, now)).length,
    failedPayments: db.orders.filter(hasFailedPayment).length,
    invoicesDue: db.orders.filter((o) => o.channel === "pro" && isAwaitingPayment(o)).length,
    returnRequests: db.returns.filter((r) => r.status === "requested").length,
    returnsOutsideWindow: db.returns.filter((r) => r.status === "requested" && isOutsideReturnWindow(r, orders.get(r.orderId))).length,
    lowStockSkus: lowStockLevels(db).length,
    pendingVerification: db.customers.filter((c) => c.status === "pending").length,
    highRisk: db.orders.filter((o) => o.riskLevel === "high" && needsFulfillment(o)).length,
  };
}

export const analyticsApi = {
  overview(range: RangeKey): Promise<Overview> {
    if (!USE_MOCKS) return backend<never>("GET /admin/analytics/overview");
    return mock(() => overviewSync(range));
  },
  tasks(): Promise<Tasks> {
    if (!USE_MOCKS) return backend<never>("GET /admin/tasks");
    return mock(() => tasksSync());
  },
};

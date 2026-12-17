import { beforeEach, describe, expect, it } from "vitest";
import { createSeed } from "./seed";
import { getDb, resetDb } from "./store";
import { listOrdersSync, ordersApi } from "./orders";
import { overviewSync, tasksSync } from "./analytics";
import { listCustomersSync } from "./customers";
import { contentOverviewSync } from "./content";
import { listReturnsSync, returnsApi } from "./returns";
import { inventoryApi, listInventorySync } from "./products";
import { searchSync } from "./alerts";
import { needsFulfillment } from "./derive";

const NOW = new Date("2026-12-17T15:00:00");

describe("seed", () => {
  it("is deterministic", () => {
    const a = createSeed(NOW);
    const b = createSeed(NOW);
    expect(a.orders.length).toBe(b.orders.length);
    expect(a.orders[100]).toEqual(b.orders[100]);
    expect(a.customers.map((c) => c.email)).toEqual(b.customers.map((c) => c.email));
  });

  it("has referential integrity", () => {
    const db = createSeed(NOW);
    const customers = new Set(db.customers.map((c) => c.id));
    const variants = new Set(db.products.flatMap((p) => p.variants.map((v) => v.id)));
    const orders = new Map(db.orders.map((o) => [o.id, o]));
    for (const o of db.orders) {
      expect(customers.has(o.customerId)).toBe(true);
      for (const li of o.lineItems) expect(variants.has(li.variantId)).toBe(true);
      expect(new Date(o.createdAt).getTime()).toBeLessThanOrEqual(NOW.getTime());
    }
    for (const r of db.returns) {
      const o = orders.get(r.orderId);
      expect(o).toBeDefined();
      expect(o!.lineItems.some((li) => li.id === r.items[0].lineItemId)).toBe(true);
    }
    for (const l of db.inventory) expect(variants.has(l.variantId)).toBe(true);
    for (const e of db.content) for (const id of e.featuredProductIds) expect(db.products.some((p) => p.id === id)).toBe(true);
  });

  it("order totals add up", () => {
    const db = createSeed(NOW);
    for (const o of db.orders) {
      const subtotal = o.lineItems.reduce((s, li) => s + li.price * li.quantity, 0);
      expect(o.subtotal).toBeCloseTo(subtotal, 2);
      expect(o.total).toBeCloseTo(o.subtotal - o.discount + o.shipping + o.tax, 1);
      expect(o.totalRefunded).toBeLessThanOrEqual(o.total + 0.01);
    }
  });

  it("plants the demo story beats", () => {
    resetDb(NOW);
    const content = contentOverviewSync();
    const titles = content.stockAlerts.map((a) => a.productTitle);
    expect(titles).toContain("Cascade 3L Shell");
    expect(content.stockAlerts.find((a) => a.productTitle === "Nightfall 20° Bag")?.severity).toBe("critical");
    expect(content.governance.some((g) => g.kind === "ended_still_published" && g.entryName === "Trail Week Sale")).toBe(true);
    const tasks = tasksSync();
    expect(tasks.pastSla).toBeGreaterThan(0);
    expect(tasks.returnsOutsideWindow).toBe(2);
    expect(tasks.pendingVerification).toBeGreaterThan(0);
  });
});

describe("screens agree", () => {
  beforeEach(() => resetDb(NOW));

  it("Home task counts match the Orders tabs", () => {
    const tasks = tasksSync();
    const list = listOrdersSync({ tab: "unfulfilled" });
    expect(list.counts.unfulfilled).toBe(tasks.toFulfill);
    expect(listOrdersSync({ tab: "unfulfilled", sla: true }).total).toBe(tasks.pastSla);
  });

  it("Home order count matches the Orders list for the same period", () => {
    const overview = overviewSync("30d");
    const start = new Date(overview.window.start).getTime();
    const count = getDb().orders.filter((o) => !o.cancelledAt && new Date(o.createdAt).getTime() >= start).length;
    expect(overview.kpis.find((k) => k.key === "orders")!.value).toBe(count);
  });

  it("customer tabs add up", () => {
    const { counts } = listCustomersSync();
    expect(counts.active + counts.inactive + counts.pending).toBe(counts.all);
  });
});

describe("mutations", () => {
  beforeEach(() => resetDb(NOW));

  it("fulfilling an order moves it out of the unfulfilled tab", async () => {
    const before = tasksSync().toFulfill;
    const order = getDb().orders.find(needsFulfillment)!;
    await ordersApi.fulfill(order.id, { locationId: "loc-reno", carrier: "UPS", trackingNumber: "1Z999", notify: true });
    expect(tasksSync().toFulfill).toBe(before - 1);
    expect(getDb().orders.find((o) => o.id === order.id)!.events.at(-1)!.type).toBe("fulfilled");
  });

  it("refunds update totals and status", async () => {
    const order = getDb().orders.find((o) => o.financialStatus === "paid" && o.lineItems.length > 1 && !o.cancelledAt)!;
    const li = order.lineItems[0];
    const quote = await ordersApi.refund(order.id, { items: [{ lineItemId: li.id, quantity: 1 }], refundShipping: false, reason: "Damaged", restock: false });
    const after = getDb().orders.find((o) => o.id === order.id)!;
    expect(after.totalRefunded).toBeCloseTo(quote.total, 2);
    expect(after.financialStatus).toBe("partially_refunded");
  });

  it("can't refund more than what's left", async () => {
    const order = getDb().orders.find((o) => o.financialStatus === "paid" && !o.cancelledAt)!;
    const li = order.lineItems[0];
    await expect(ordersApi.refund(order.id, { items: [{ lineItemId: li.id, quantity: li.quantity + 1 }], refundShipping: false, reason: "x", restock: false })).rejects.toThrow();
  });

  it("walks a return from requested to refunded", async () => {
    const ret = listReturnsSync("requested").items.find((r) => !r.outsideWindow)!;
    await returnsApi.approve(ret.id);
    await returnsApi.markReceived(ret.id);
    await returnsApi.refund(ret.id);
    expect(getDb().returns.find((r) => r.id === ret.id)!.status).toBe("refunded");
  });

  it("inventory can't drop below committed", async () => {
    const row = listInventorySync({ stock: "all" }).items.find((r) => r.committed > 0)!;
    await expect(inventoryApi.adjust({ variantId: row.variantId, locationId: row.locationId, delta: -row.onHand, reason: "Correction" })).rejects.toThrow();
  });
});

describe("search", () => {
  beforeEach(() => resetDb(NOW));
  it("supports # @ $ prefixes", () => {
    const order = getDb().orders[0];
    expect(searchSync(order.name).orders[0].id).toBe(order.id);
    expect(searchSync("@elena").customers.length).toBeGreaterThan(0);
    expect(searchSync("$cascade").products[0].title).toBe("Cascade 3L Shell");
  });
});

/**
 * THE seed. Every screen reads from the Db this returns, so numbers agree
 * across Home, Orders, Customers, Products and Content.
 *
 * - Deterministic: same SEED -> same data on every load and every machine.
 * - Relative: all dates are offsets from `now`, so the demo never goes stale.
 * - Shaped: weekday/weekend rhythm, slow growth, one sale spike ~3 weeks ago,
 *   a long tail of repeat customers, realistic return and cancel rates.
 *
 * Story beats planted on purpose (the demo script relies on them):
 * - Cascade 3L Shell is featured in a live promo slot and is almost sold out.
 * - Nightfall 20° Bag is featured in a live PLP tile and is out of stock.
 * - "Trail Week Sale" ended two weeks ago but is still published in Builder.
 * - A handful of orders are past the 48h fulfillment SLA.
 * - Two return requests are outside the 30-day window.
 */
import { CATALOG, CITIES, EMAIL_DOMAINS, FIRST_NAMES, LAST_NAMES, PRO_COMPANIES, SIZE_SETS, STREETS } from "./catalog";
import { createRng, type Rng } from "./random";
import type {
  Channel,
  ContentEntry,
  Customer,
  CustomerTier,
  DailyTraffic,
  Db,
  InventoryLevel,
  LineItem,
  Location,
  Order,
  OrderEvent,
  Product,
  ReturnReason,
  ReturnRequest,
  Variant,
} from "./types";

export const SEED = 20261217;
export const ORDER_HISTORY_DAYS = 200;
export const SALE_SPIKE_DAYS_AGO = 20;
export const TAX_RATE = 0.0825;
export const FREE_SHIPPING_THRESHOLD = 150;
export const SHIPPING_FEE = 9.95;

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export const STAFF = { me: "Riley Morgan", ops: "Jordan Lee", support: "Sam Patel" } as const;

const round2 = (n: number) => Math.round(n * 100) / 100;

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const weekdayFactor = (d: Date) => [1.12, 0.94, 0.96, 0.98, 1.0, 1.04, 1.18][d.getDay()];

function spikeFactor(daysAgo: number): number {
  const delta = daysAgo - SALE_SPIKE_DAYS_AGO; // spike runs SALE_SPIKE_DAYS_AGO .. -3
  if (delta === 0) return 2.4;
  if (delta === -1) return 1.9;
  if (delta === -2) return 1.6;
  if (delta === -3) return 1.3;
  if (delta === 1) return 1.15; // teaser email the day before
  return 1;
}

function makeLocations(): Location[] {
  return [
    { id: "loc-reno", name: "Reno warehouse", kind: "warehouse", city: "Reno, NV" },
    { id: "loc-sf", name: "San Francisco store", kind: "store", city: "San Francisco, CA" },
    { id: "loc-sea", name: "Seattle store", kind: "store", city: "Seattle, WA" },
    { id: "loc-den", name: "Denver store", kind: "store", city: "Denver, CO" },
  ];
}

function makeProducts(now: Date): Product[] {
  let variantSeq = 41000;
  return CATALOG.map((item, i) => {
    const productId = String(8391029348401 + i);
    const isNew = item.badges?.includes("New");
    const createdAt = new Date(now.getTime() - (isNew ? 45 + (i % 20) : 420 + i * 3) * DAY).toISOString();
    const sizes = SIZE_SETS[item.sizes];
    const variants: Variant[] = [];
    for (const color of item.colors) {
      for (const size of sizes) {
        variantSeq += 1;
        const colorCode = color.slice(0, 3).toUpperCase();
        const sizeCode = size ? `-${size.replace("/", "")}` : "";
        variants.push({
          id: String(variantSeq),
          productId,
          sku: `${item.code}-${colorCode}${sizeCode}`,
          title: [size, color].filter(Boolean).join(" / ") || "Default",
          price: item.price,
          compareAtPrice: item.compareAt,
        });
      }
    }
    return {
      id: productId,
      handle: item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
      title: item.title,
      category: item.category,
      status: item.status ?? "active",
      badges: item.badges ?? [],
      imageUrl: item.imageUrl,
      imageAlt: item.imageAlt ?? item.title,
      description: item.description,
      variants,
      createdAt,
      popularity: item.popularity,
    };
  });
}

function makeCustomers(rng: Rng, now: Date): Customer[] {
  const customers: Customer[] = [];
  const today = startOfDay(now);
  let seq = 0;
  const HISTORY = 540;
  for (let daysAgo = HISTORY; daysAgo >= 0; daysAgo--) {
    const day = new Date(today.getTime() - daysAgo * DAY);
    const growth = 1 + 0.7 * (1 - daysAgo / HISTORY);
    const expected = 2.1 * growth * weekdayFactor(day) * spikeFactor(daysAgo);
    const count = Math.max(0, Math.round(rng.normalish(expected, expected * 0.6)));
    for (let k = 0; k < count; k++) {
      const hour = rng.int(7, 22);
      const createdAt = new Date(day.getTime() + hour * HOUR + rng.int(0, 59) * 60_000);
      if (createdAt > now) continue;
      seq += 1;
      const firstName = rng.pick(FIRST_NAMES);
      const lastName = rng.pick(LAST_NAMES);
      const isPro = rng.chance(0.06);
      const recent = daysAgo <= 14;
      const status: Customer["status"] = recent && rng.chance(0.4) ? "pending" : rng.chance(0.07) ? "inactive" : "active";
      const tier: CustomerTier = isPro ? rng.pick(["trail", "summit"] as const) : rng.weighted(["basic", "trail", "summit"] as const, (t) => ({ basic: 6, trail: 3, summit: 1 })[t]);
      const lastLoginAt =
        status === "pending"
          ? undefined
          : new Date(Math.min(now.getTime() - rng.int(1, 6) * HOUR, createdAt.getTime() + rng.int(0, daysAgo) * DAY)).toISOString();
      customers.push({
        id: String(7200000 + seq),
        firstName,
        lastName,
        email: `${firstName}.${lastName}${seq % 7 === 0 ? seq % 100 : ""}@${rng.pick(EMAIL_DOMAINS)}`.toLowerCase(),
        tier,
        status,
        verified: status !== "pending",
        isPro,
        company: isPro ? rng.pick(PRO_COMPANIES) : undefined,
        city: rng.pick(CITIES)[0],
        createdAt: createdAt.toISOString(),
        lastLoginAt,
        verificationSentAt: status === "pending" ? createdAt.toISOString() : undefined,
      });
    }
  }
  return customers;
}

function makeTraffic(rng: Rng, now: Date): DailyTraffic[] {
  const today = startOfDay(now);
  const out: DailyTraffic[] = [];
  const hoursToday = Math.max(1, now.getHours() + now.getMinutes() / 60);
  for (let daysAgo = ORDER_HISTORY_DAYS; daysAgo >= 0; daysAgo--) {
    const day = new Date(today.getTime() - daysAgo * DAY);
    const growth = 1 + 0.35 * (1 - daysAgo / ORDER_HISTORY_DAYS);
    let sessions = 640 * growth * weekdayFactor(day) * spikeFactor(daysAgo) * rng.normalish(1, 0.08);
    if (daysAgo === 0) sessions *= Math.min(1, hoursToday / 24);
    out.push({ date: dayKey(day), sessions: Math.round(sessions) });
  }
  return out;
}

interface OrderBuildContext {
  rng: Rng;
  now: Date;
  products: Product[];
  locations: Location[];
  customersByAge: Customer[]; // oldest first
  customerWeight: Map<string, number>;
}

/**
 * Picks the customer for each order. Orders are generated in time order, so
 * eligible customers (signed up before the order, not pending) only ever
 * grow: keep running prefix arrays + cumulative weights and binary-search.
 */
function createCustomerPicker(ctx: OrderBuildContext) {
  const { rng, customersByAge, customerWeight } = ctx;
  const pool = { all: [] as Customer[], allCum: [] as number[], pro: [] as Customer[], proCum: [] as number[] };
  let cursor = 0;
  const times = customersByAge.map((c) => new Date(c.createdAt).getTime());
  const weightedPick = (list: Customer[], cum: number[]) => {
    const r = rng.next() * cum[cum.length - 1];
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    return list[lo];
  };
  return (at: Date, channel: Channel): Customer | undefined => {
    const t = at.getTime();
    while (cursor < customersByAge.length && times[cursor] <= t) {
      const c = customersByAge[cursor];
      cursor += 1;
      if (c.status === "pending") continue;
      const w = customerWeight.get(c.id) ?? 1;
      pool.all.push(c);
      pool.allCum.push((pool.allCum[pool.allCum.length - 1] ?? 0) + w);
      if (c.isPro) {
        pool.pro.push(c);
        pool.proCum.push((pool.proCum[pool.proCum.length - 1] ?? 0) + w);
      }
    }
    if (channel === "pro") return pool.pro.length ? weightedPick(pool.pro, pool.proCum) : undefined;
    if (pool.all.length === 0) return undefined;
    // ~30% of orders come from someone who signed up in the last 10 days.
    if (rng.chance(0.3)) {
      const cutoff = t - 10 * DAY;
      let start = pool.all.length;
      while (start > 0 && new Date(pool.all[start - 1].createdAt).getTime() >= cutoff) start -= 1;
      if (start < pool.all.length) return pool.all[rng.int(start, pool.all.length - 1)];
    }
    return weightedPick(pool.all, pool.allCum);
  };
}

function buildLineItems(ctx: OrderBuildContext, at: Date, channel: Channel, orderSeq: number): LineItem[] {
  const { rng } = ctx;
  const eligible = ctx.products.filter(
    (p) => p.status === "active" && new Date(p.createdAt) <= at && (channel === "pro" || !p.badges.includes("Pro Only")),
  );
  const count = rng.weighted([1, 2, 3] as const, (n) => ({ 1: 60, 2: 28, 3: 12 })[n]);
  const items: LineItem[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    const product = rng.weighted(eligible, (p) => p.popularity);
    if (used.has(product.id)) continue;
    used.add(product.id);
    const variant = rng.pick(product.variants);
    const quantity = channel === "pro" ? rng.int(4, 16) : rng.chance(0.08) ? 2 : 1;
    items.push({
      id: `${orderSeq}-${i + 1}`,
      productId: product.id,
      variantId: variant.id,
      title: product.title,
      variantTitle: variant.title,
      sku: variant.sku,
      quantity,
      price: variant.price,
    });
  }
  return items;
}

const CARRIERS = ["UPS", "USPS", "FedEx"] as const;
const CARD_BRANDS = ["Visa", "Mastercard", "Amex", "Apple Pay", "Shop Pay"] as const;

function makeOrders(ctx: OrderBuildContext): Order[] {
  const { rng, now } = ctx;
  const today = startOfDay(now);
  const orders: Order[] = [];
  let seq = 1000;
  const stores = ctx.locations.filter((l) => l.kind === "store");
  const warehouse = ctx.locations.find((l) => l.kind === "warehouse")!;
  const pickCustomer = createCustomerPicker(ctx);

  for (let daysAgo = ORDER_HISTORY_DAYS; daysAgo >= 0; daysAgo--) {
    const day = new Date(today.getTime() - daysAgo * DAY);
    const growth = 1 + 0.35 * (1 - daysAgo / ORDER_HISTORY_DAYS);
    const wf = weekdayFactor(day);
    const spike = spikeFactor(daysAgo);
    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
    const plan: Channel[] = [];
    const webCount = Math.round(rng.normalish(14.5 * growth * wf * spike * (spike > 1 ? 1.15 : 1), 3));
    const proCount = isWeekend ? 0 : Math.round(rng.normalish(1.4 * growth, 1.2));
    const storeCount = Math.round(rng.normalish((isWeekend ? 6 : 3.5) * growth * (spike > 1 ? 1.4 : 1), 1.5));
    for (let i = 0; i < Math.max(0, webCount); i++) plan.push("web");
    for (let i = 0; i < Math.max(0, proCount); i++) plan.push("pro");
    for (let i = 0; i < Math.max(0, storeCount); i++) plan.push("store");

    const times = plan
      .map((channel) => {
        const hour = channel === "store" ? rng.int(10, 19) : rng.weighted([7, 9, 11, 12, 13, 15, 18, 19, 20, 21, 22], (h) => (h >= 19 ? 3 : 2));
        return { channel, at: new Date(day.getTime() + hour * HOUR + rng.int(0, 59) * 60_000 + rng.int(0, 59) * 1000) };
      })
      .filter((o) => o.at <= now)
      .sort((a, b) => a.at.getTime() - b.at.getTime());

    for (const { channel, at } of times) {
      const customer = pickCustomer(at, channel);
      if (!customer) continue;
      seq += 1;
      const lineItems = buildLineItems(ctx, at, channel, seq);
      if (lineItems.length === 0) continue;
      const subtotal = round2(lineItems.reduce((s, li) => s + li.price * li.quantity, 0));
      let discountCode: string | undefined;
      let discountRate = 0;
      if (spike > 1.2 && channel !== "pro" && rng.chance(0.7)) {
        discountCode = "TRAILWEEK20";
        discountRate = 0.2;
      } else if (channel === "pro") {
        discountCode = "PRO-TRADE";
        discountRate = 0.25;
      } else if (rng.chance(0.07)) {
        discountCode = "WELCOME10";
        discountRate = 0.1;
      }
      const discount = round2(subtotal * discountRate);
      const afterDiscount = subtotal - discount;
      const shipping = channel === "web" && afterDiscount < FREE_SHIPPING_THRESHOLD ? SHIPPING_FEE : 0;
      const tax = round2(afterDiscount * TAX_RATE);
      const total = round2(afterDiscount + shipping + tax);
      const [city, region, postal] = rng.pick(CITIES);
      const ageHours = (now.getTime() - at.getTime()) / HOUR;
      const name = `#${seq}`;
      const events: OrderEvent[] = [];
      let eventSeq = 0;
      const ev = (when: Date, type: OrderEvent["type"], message: string, actor: string) =>
        events.push({ id: `${seq}-e${++eventSeq}`, at: when.toISOString(), type, message, actor });

      const card = channel === "store" ? "Card present" : channel === "pro" ? "Net 30 invoice" : rng.pick(CARD_BRANDS);
      ev(at, "placed", channel === "store" ? "Order placed in store" : channel === "pro" ? "Pro order placed from trade portal" : "Order placed on fieldnote.com", channel === "store" ? STAFF.support : "Customer");

      const order: Order = {
        id: String(5800000 + seq),
        name,
        createdAt: at.toISOString(),
        customerId: customer.id,
        channel,
        storeLocationId: channel === "store" ? rng.pick(stores).id : undefined,
        lineItems,
        subtotal,
        discount,
        discountCode,
        shipping,
        tax,
        total,
        totalRefunded: 0,
        financialStatus: "paid",
        fulfillmentStatus: "unfulfilled",
        riskLevel: rng.chance(0.015) ? "high" : rng.chance(0.04) ? "medium" : "low",
        paymentMethod: card,
        shippingAddress:
          channel === "store"
            ? undefined
            : {
                name: `${customer.firstName} ${customer.lastName}`,
                line1: `${rng.int(12, 4800)} ${rng.pick(STREETS)}`,
                city,
                region,
                postalCode: postal,
                country: "United States",
              },
        fulfillments: [],
        refunds: [],
        events,
        tags: channel === "pro" ? ["trade"] : [],
      };

      // Cancellations (~1.5%) happen within a few hours.
      if (channel !== "store" && rng.chance(0.015) && ageHours > 3) {
        const when = new Date(at.getTime() + rng.int(1, 3) * HOUR);
        order.cancelledAt = when.toISOString();
        order.cancelReason = rng.pick(["Customer changed their mind", "Ordered the wrong size", "Suspected fraud"]);
        order.financialStatus = "voided";
        ev(when, "cancelled", `Order cancelled: ${order.cancelReason}`, STAFF.support);
        orders.push(order);
        continue;
      }

      // Payment.
      if (channel === "pro") {
        const paidAfterDays = rng.int(12, 34);
        if (ageHours / 24 > paidAfterDays) {
          order.financialStatus = "paid";
          ev(new Date(at.getTime() + paidAfterDays * DAY), "paid", `Invoice paid: $${total.toFixed(2)} by ACH`, "System");
        } else {
          order.financialStatus = "pending";
        }
      } else if (channel === "web" && ageHours < 72 && rng.chance(0.03)) {
        order.financialStatus = "pending";
        ev(new Date(at.getTime() + 60_000), "payment_failed", `Payment of $${total.toFixed(2)} failed: card declined`, "System");
      } else {
        ev(new Date(at.getTime() + 30_000), "paid", `Payment of $${total.toFixed(2)} captured (${card})`, "System");
      }

      // Fulfillment.
      if (channel === "store") {
        order.fulfillmentStatus = "fulfilled";
        order.deliveredAt = at.toISOString();
        order.fulfillments.push({
          id: `${seq}-f1`,
          createdAt: at.toISOString(),
          locationId: order.storeLocationId!,
          carrier: "In store",
          trackingNumber: "",
          lineItems: lineItems.map((li) => ({ lineItemId: li.id, quantity: li.quantity })),
        });
        ev(at, "fulfilled", "Picked up in store", STAFF.support);
      } else if (order.financialStatus !== "pending" || channel === "pro") {
        // A few orders slip past the 48h SLA (backorders, address checks).
        const slipped = ageHours > 50 && ageHours < 140 && rng.chance(0.14);
        const delayHours = slipped ? ageHours + 1 : Math.max(2, Math.min(80, rng.normalish(24, 26)));
        const fulfilledAt = new Date(at.getTime() + delayHours * HOUR);
        if (fulfilledAt <= now) {
          const carrier = rng.pick(CARRIERS);
          const tracking = carrier === "UPS" ? `1Z${rng.int(100000, 999999)}${rng.int(1000000, 9999999)}` : `94${rng.int(10000000, 99999999)}${rng.int(10000000, 99999999)}`;
          order.fulfillmentStatus = "fulfilled";
          order.fulfillments.push({
            id: `${seq}-f1`,
            createdAt: fulfilledAt.toISOString(),
            locationId: warehouse.id,
            carrier,
            trackingNumber: tracking,
            lineItems: lineItems.map((li) => ({ lineItemId: li.id, quantity: li.quantity })),
          });
          const units = lineItems.reduce((s, li) => s + li.quantity, 0);
          ev(fulfilledAt, "fulfilled", `Fulfilled ${units} item${units > 1 ? "s" : ""} from ${warehouse.name} via ${carrier} ${tracking}`, STAFF.ops);
          const deliveredAt = new Date(fulfilledAt.getTime() + rng.int(2, 5) * DAY + rng.int(0, 8) * HOUR);
          if (deliveredAt <= now) {
            order.deliveredAt = deliveredAt.toISOString();
            ev(deliveredAt, "delivered", `Delivered by ${carrier}`, "System");
          }
        }
      }
      orders.push(order);
    }
  }
  return orders;
}

const RETURN_REASONS: ReturnReason[] = ["wrong_size", "damaged", "not_as_described", "changed_mind"];
const RETURN_NOTES: Record<ReturnReason, string[]> = {
  wrong_size: ["Runs small in the shoulders, need a size up.", "Too long in the sleeves.", "Need a half size bigger."],
  damaged: ["Zipper pull came off on day one.", "Arrived with a tear near the seam.", "Box was crushed and the buckle is cracked."],
  not_as_described: ["Color is much darker than the photos.", "Expected more insulation for the price."],
  changed_mind: ["Found something that fits my trip better.", "Bought two by accident."],
  repair: ["Hip belt buckle snapped after three seasons.", "Seam tape is peeling at the hood.", "Delaminating on the shoulders after heavy use."],
};

function applyReturnRefund(order: Order, ret: ReturnRequest, when: Date, actor: string) {
  const amount = round2(
    ret.items.reduce((sum, item) => {
      const li = order.lineItems.find((l) => l.id === item.lineItemId)!;
      const share = (li.price * item.quantity) / order.subtotal;
      return sum + (order.subtotal - order.discount) * share * (1 + TAX_RATE);
    }, 0),
  );
  order.refunds.push({ id: `${order.id}-r${order.refunds.length + 1}`, createdAt: when.toISOString(), amount, reason: `Return ${ret.name}`, shipping: 0, lineItems: ret.items });
  order.totalRefunded = round2(order.totalRefunded + amount);
  order.financialStatus = order.totalRefunded >= order.total - 0.01 ? "refunded" : "partially_refunded";
  order.events.push({ id: `${order.id}-e${order.events.length + 1}`, at: when.toISOString(), type: "refunded", message: `Refunded $${amount.toFixed(2)} for return ${ret.name}`, actor });
}

function makeReturns(rng: Rng, now: Date, orders: Order[]): ReturnRequest[] {
  const returns: ReturnRequest[] = [];
  let seq = 1000;
  const delivered = orders.filter((o) => o.deliveredAt && !o.cancelledAt && o.channel !== "store");
  const push = (order: Order, requestedAt: Date, reason: ReturnReason, forceStatus?: ReturnRequest["status"]) => {
    seq += 1;
    const kind = reason === "repair" ? "repair" : "return";
    const li = rng.pick(order.lineItems);
    const ageDays = (now.getTime() - requestedAt.getTime()) / DAY;
    let status: ReturnRequest["status"] = forceStatus ?? "requested";
    if (!forceStatus) {
      if (ageDays > 9) status = reason === "wrong_size" && rng.chance(0.5) ? "exchanged" : rng.chance(0.04) ? "denied" : "refunded";
      else if (ageDays > 5) status = "received";
      else if (ageDays > 2) status = "approved";
      if (kind === "repair" && (status === "refunded" || status === "exchanged" || status === "denied")) status = "exchanged"; // repaired and shipped back
    }
    const ret: ReturnRequest = {
      id: String(9100000 + seq),
      name: `R-${seq}`,
      orderId: order.id,
      customerId: order.customerId,
      requestedAt: requestedAt.toISOString(),
      updatedAt: requestedAt.toISOString(),
      items: [{ lineItemId: li.id, quantity: 1 }],
      reason,
      kind,
      status,
      customerNote: rng.pick(RETURN_NOTES[reason]),
      labelNumber: status !== "requested" && status !== "denied" ? `RL${rng.int(10000000, 99999999)}` : undefined,
      denyReason: status === "denied" ? "Item shows wear beyond normal use" : undefined,
    };
    order.events.push({ id: `${order.id}-e${order.events.length + 1}`, at: requestedAt.toISOString(), type: "return_requested", message: `${kind === "repair" ? "Repair" : "Return"} ${ret.name} requested: ${li.title}`, actor: "Customer" });
    if (status === "refunded") applyReturnRefund(order, ret, new Date(requestedAt.getTime() + rng.int(9, 12) * DAY), STAFF.support);
    if (status === "refunded" || status === "exchanged" || status === "denied" || status === "received") {
      ret.updatedAt = new Date(Math.min(now.getTime(), requestedAt.getTime() + rng.int(6, 12) * DAY)).toISOString();
    }
    returns.push(ret);
  };

  for (const order of delivered) {
    if (rng.chance(0.06)) {
      const requestedAt = new Date(new Date(order.deliveredAt!).getTime() + rng.int(1, 20) * DAY + rng.int(0, 10) * HOUR);
      if (requestedAt <= now) push(order, requestedAt, rng.pick(RETURN_REASONS));
    } else if (rng.chance(0.006)) {
      const requestedAt = new Date(new Date(order.deliveredAt!).getTime() + rng.int(40, 150) * DAY);
      if (requestedAt <= now) push(order, requestedAt, "repair");
    }
  }
  // Two requests outside the 30-day return window, still waiting on a decision.
  const old = delivered.filter((o) => now.getTime() - new Date(o.deliveredAt!).getTime() > 45 * DAY).slice(-60);
  for (const order of [old[3], old[17]].filter(Boolean)) {
    push(order, new Date(now.getTime() - rng.int(4, 30) * HOUR), "changed_mind", "requested");
  }
  return returns.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
}

function makeInventory(rng: Rng, products: Product[], locations: Location[], orders: Order[]): InventoryLevel[] {
  const committed = new Map<string, number>();
  for (const o of orders) {
    if (o.cancelledAt || o.fulfillmentStatus === "fulfilled") continue;
    for (const li of o.lineItems) committed.set(li.variantId, (committed.get(li.variantId) ?? 0) + li.quantity);
  }
  const levels: InventoryLevel[] = [];
  for (const p of products) {
    for (const v of p.variants) {
      for (const loc of locations) {
        const isWarehouse = loc.kind === "warehouse";
        let onHand = isWarehouse ? rng.int(10, 40) + p.popularity * rng.int(2, 7) : rng.int(0, 9);
        const c = isWarehouse ? committed.get(v.id) ?? 0 : 0;
        // Story beats.
        if (p.title === "Cascade 3L Shell") onHand = isWarehouse ? c + (rng.chance(0.4) ? 1 : 0) : loc.id === "loc-sf" && v.title === "M / Moss" ? 1 : 0;
        if (p.title === "Nightfall 20° Bag") onHand = isWarehouse ? c : 0;
        if (p.title === "Ridgeline Down Parka" && v.title.startsWith("S /")) onHand = isWarehouse ? c : 0;
        if (p.title === "Merino 190 Crew" && isWarehouse && v.title.startsWith("M /")) onHand = c + 4;
        levels.push({ variantId: v.id, locationId: loc.id, onHand: Math.max(onHand, c), committed: c, reorderPoint: isWarehouse ? 12 : 2 });
      }
    }
  }
  return levels;
}

function makeContent(now: Date, products: Product[]): ContentEntry[] {
  const today = startOfDay(now);
  const at = (days: number, hour = 0) => new Date(today.getTime() + days * DAY + hour * HOUR).toISOString();
  const pid = (title: string) => products.find((p) => p.title === title)!.id;
  let seq = 0;
  const entry = (e: Omit<ContentEntry, "id" | "updatedAt" | "updatedBy"> & { updatedDaysAgo?: number; by?: string }): ContentEntry => {
    seq += 1;
    const { updatedDaysAgo = 3, by = "Marketing team", ...rest } = e;
    return { id: `bld-${(0x5f3a00 + seq * 7919).toString(16)}`, updatedAt: at(-updatedDaysAgo, 15), updatedBy: by, ...rest };
  };
  return [
    entry({ model: "page", name: "Homepage", urlPath: "/", locale: "en-US", published: "published", featuredProductIds: [pid("Cascade 3L Shell"), pid("Longhaul 45L Pack"), pid("Traverse Mid GTX")], heroImageAlt: "Hikers crossing a ridge at sunrise", updatedDaysAgo: 2 }),
    entry({ model: "landing-page", name: "Holiday Gift Guide", urlPath: "/holiday-gift-guide", locale: "en-US", published: "published", startDate: at(-10, 6), endDate: at(9, 23), campaignCode: "HOL26", featuredProductIds: [pid("Cascade 3L Shell"), pid("Longhaul 45L Pack"), pid("Merino 190 Crew"), pid("Basin Trail Bottle")], heroImageAlt: "Gift-wrapped gear by a cabin fire", updatedDaysAgo: 4 }),
    entry({ model: "promo-slot", name: "Cascade 3L Shell — 20% off", slotId: "pdp-upper", locale: "en-US", published: "published", startDate: at(-6, 6), endDate: at(5, 23), campaignCode: "HOL26", featuredProductIds: [pid("Cascade 3L Shell")], heroImageAlt: "Cascade 3L Shell in Moss", updatedDaysAgo: 6 }),
    entry({ model: "promo-slot", name: "Nightfall 20° Bag — Limited run", slotId: "plp-tile", locale: "en-US", published: "published", startDate: at(-3, 6), endDate: at(11, 23), campaignCode: "HOL26", featuredProductIds: [pid("Nightfall 20° Bag")], heroImageAlt: "Nightfall sleeping bag in a tent", updatedDaysAgo: 3 }),
    entry({ model: "promo-slot", name: "Free shipping over $150", slotId: "global-banner", locale: "en-US", published: "published", featuredProductIds: [], updatedDaysAgo: 40 }),
    entry({ model: "promo-slot", name: "Add a Merino Beanie", slotId: "cart-upsell", locale: "en-US", published: "published", startDate: at(-14), featuredProductIds: [pid("Merino Beanie")], heroImageAlt: "Merino Beanie in Ember", updatedDaysAgo: 14 }),
    entry({ model: "landing-page", name: "Trail Week Sale", urlPath: "/trail-week", locale: "en-US", published: "published", startDate: at(-SALE_SPIKE_DAYS_AGO, 6), endDate: at(-SALE_SPIKE_DAYS_AGO + 4, 23), campaignCode: "TRAILWEEK", featuredProductIds: [pid("Traverse Mid GTX"), pid("Daybreak 22L"), pid("Gridfleece Half-Zip")], heroImageAlt: "Trail runners on a forest path", updatedDaysAgo: 24 }),
    entry({ model: "landing-page", name: "Winter Layering Event", urlPath: "/winter-layering", locale: "en-US", published: "published", startDate: at(5, 6), endDate: at(19, 23), campaignCode: "WINTER27", featuredProductIds: [pid("Merino 250 Hoodie"), pid("Loft Pile Fleece"), pid("Ridgeline Down Parka")], heroImageAlt: "Layered jackets on a snowy trail", updatedDaysAgo: 1, by: STAFF.me }),
    entry({ model: "landing-page", name: "New Year, New Trail", urlPath: "/new-year", locale: "en-US", published: "published", startDate: at(15, 6), endDate: at(30, 23), campaignCode: "NY27", featuredProductIds: [pid("Switchback Trail Runner"), pid("Ridgerunner 30L")], heroImageAlt: null, updatedDaysAgo: 2 }),
    entry({ model: "landing-page", name: "Spring Preview", urlPath: "/spring-preview", locale: "en-US", published: "draft", featuredProductIds: [pid("Sun Hoodie"), pid("Riverbed Sandal")], heroImageAlt: "Desert hike in spring", updatedDaysAgo: 1 }),
    entry({ model: "page", name: "Fieldnote Pro", urlPath: "/pro", locale: "en-US", published: "published", featuredProductIds: [pid("Summit Pack 65L")], heroImageAlt: "Guides outfitting a group at a trailhead", updatedDaysAgo: 30 }),
    entry({ model: "page", name: "Fieldnote Card", urlPath: "/card", locale: "en-US", published: "published", featuredProductIds: [], heroImageAlt: "Fieldnote Card on a map", updatedDaysAgo: 18, by: "Legal & Compliance" }),
    entry({ model: "article", name: "How to start a return", urlPath: "/help/how-to-start-a-return", locale: "en-US", published: "published", featuredProductIds: [], heroImageAlt: "Packing a return box", updatedDaysAgo: 60, by: "Support team" }),
    entry({ model: "article", name: "The Fieldnote repair program", urlPath: "/help/repair-program", locale: "en-US", published: "published", featuredProductIds: [], heroImageAlt: "Sewing a pack strap at the repair bench", updatedDaysAgo: 45, by: "Support team" }),
    entry({ model: "article", name: "Field-testing the Cascade 3L in Patagonia", urlPath: "/blog/cascade-3l-patagonia", locale: "en-US", published: "published", startDate: at(-12), featuredProductIds: [pid("Cascade 3L Shell")], heroImageAlt: null, updatedDaysAgo: 12 }),
    entry({ model: "article", name: "Packing for 10 days in one 45L", urlPath: "/blog/packing-45l", locale: "en-US", published: "published", startDate: at(-26), featuredProductIds: [pid("Longhaul 45L Pack")], heroImageAlt: null, updatedDaysAgo: 26 }),
    entry({ model: "article", name: "Winter layering for wet climates", urlPath: "/blog/winter-layering-wet", locale: "en-US", published: "published", startDate: at(2, 8), featuredProductIds: [pid("Merino 190 Crew"), pid("Driftwood Rain Jacket")], heroImageAlt: "Layers drying at a hut", updatedDaysAgo: 1 }),
    entry({ model: "article", name: "Our 2026 materials report", urlPath: "/blog/materials-report-2026", locale: "en-US", published: "draft", featuredProductIds: [], heroImageAlt: "Recycled fabric swatches", updatedDaysAgo: 5 }),
    entry({ model: "promo-slot", name: "Free shipping over $200 CAD", slotId: "global-banner", locale: "en-CA", published: "published", featuredProductIds: [], updatedDaysAgo: 40 }),
    entry({ model: "landing-page", name: "Holiday Gift Guide (UK)", urlPath: "/en-gb/holiday-gift-guide", locale: "en-GB", published: "published", startDate: at(-8, 6), endDate: at(8, 23), campaignCode: "HOL26-UK", featuredProductIds: [pid("Cascade 3L Shell"), pid("Merino Beanie")], heroImageAlt: "Gift-wrapped gear on a windowsill", updatedDaysAgo: 8 }),
  ];
}

export function createSeed(now: Date = new Date()): Db {
  const rng = createRng(SEED);
  const locations = makeLocations();
  const products = makeProducts(now);
  const customers = makeCustomers(rng, now).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const customerWeight = new Map<string, number>();
  for (const c of customers) customerWeight.set(c.id, rng.weighted([1, 3, 9] as const, (w) => ({ 1: 70, 3: 22, 9: 8 })[w]));
  const traffic = makeTraffic(rng, now);
  const orders = makeOrders({ rng, now, products, locations, customersByAge: customers, customerWeight });
  const returns = makeReturns(rng, now, orders);
  const inventory = makeInventory(rng, products, locations, orders);
  const content = makeContent(now, products);
  for (const o of orders) o.events.sort((a, b) => a.at.localeCompare(b.at));
  return {
    now: now.toISOString(),
    locations,
    products,
    inventory,
    customers,
    orders: orders.reverse(), // newest first
    returns,
    content,
    traffic,
    audit: [],
  };
}

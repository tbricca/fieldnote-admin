/**
 * productsApi + inventoryApi.
 * TODO(backend): Admin GraphQL `products`, `product`, `inventoryLevels`,
 * `inventoryAdjustQuantities`.
 */
import { backend, mock, USE_MOCKS } from "./config";
import { available, contentStatus, stockForProduct } from "./derive";
import { dayKey, startOfDay } from "./seed";
import { audit, emit, getDb } from "./store";
import type { Category, ContentEntry, InventoryLevel, Location, Product, Variant } from "./types";

export type StockFilter = "all" | "low" | "out";

export interface ProductRow {
  id: string;
  title: string;
  category: Category;
  status: Product["status"];
  badges: Product["badges"];
  imageUrl?: string;
  imageAlt: string;
  variantCount: number;
  priceMin: number;
  priceMax: number;
  compareAt?: number;
  onHand: number;
  available: number;
  variantsOut: number;
  unitsSold30d: number;
  revenue30d: number;
  featuredIn: number;
}

export interface ProductListQuery {
  q?: string;
  category?: Category | "all";
  status?: Product["status"] | "all";
  stock?: StockFilter;
  sort?: "title" | "available" | "revenue" | "price";
  dir?: "asc" | "desc";
}

function salesByProduct(days: number) {
  const db = getDb();
  const since = Date.now() - days * 86400_000;
  const m = new Map<string, { units: number; revenue: number }>();
  for (const o of db.orders) {
    if (o.cancelledAt || new Date(o.createdAt).getTime() < since) continue;
    const discountShare = o.subtotal ? 1 - o.discount / o.subtotal : 1;
    for (const li of o.lineItems) {
      const s = m.get(li.productId) ?? { units: 0, revenue: 0 };
      s.units += li.quantity;
      s.revenue += li.price * li.quantity * discountShare;
      m.set(li.productId, s);
    }
  }
  return m;
}

export function listProductsSync(query: ProductListQuery = {}): { items: ProductRow[]; categories: Category[] } {
  const db = getDb();
  const sales = salesByProduct(30);
  const now = Date.now();
  const q = query.q?.trim().toLowerCase();
  const rows: ProductRow[] = db.products
    .filter((p) => !q || `${p.title} ${p.variants.map((v) => v.sku).join(" ")}`.toLowerCase().includes(q))
    .filter((p) => !query.category || query.category === "all" || p.category === query.category)
    .filter((p) => !query.status || query.status === "all" || p.status === query.status)
    .map((p) => {
      const stock = stockForProduct(db, p);
      const prices = p.variants.map((v) => v.price);
      return {
        id: p.id,
        title: p.title,
        category: p.category,
        status: p.status,
        badges: p.badges,
        imageUrl: p.imageUrl,
        imageAlt: p.imageAlt,
        variantCount: p.variants.length,
        priceMin: Math.min(...prices),
        priceMax: Math.max(...prices),
        compareAt: p.variants[0]?.compareAtPrice,
        onHand: stock.onHand,
        available: stock.available,
        variantsOut: stock.variantsOut,
        unitsSold30d: sales.get(p.id)?.units ?? 0,
        revenue30d: Math.round(sales.get(p.id)?.revenue ?? 0),
        featuredIn: db.content.filter((e) => e.featuredProductIds.includes(p.id) && ["live", "scheduled"].includes(contentStatus(e, now))).length,
      };
    })
    .filter((r) => {
      if (query.stock === "out") return r.available <= 0;
      if (query.stock === "low") return r.variantsOut > 0 || r.available <= 25;
      return true;
    });
  const dir = query.dir === "asc" ? 1 : -1;
  const sort = query.sort ?? "revenue";
  rows.sort((a, b) => {
    if (sort === "title") return a.title.localeCompare(b.title) * dir;
    if (sort === "available") return (a.available - b.available) * dir;
    if (sort === "price") return (a.priceMin - b.priceMin) * dir;
    return (a.revenue30d - b.revenue30d) * dir;
  });
  const categories = Array.from(new Set(db.products.map((p) => p.category)));
  return { items: rows, categories };
}

export interface ProductDetail {
  product: Product;
  locations: Location[];
  levels: InventoryLevel[];
  featuredIn: (ContentEntry & { status: ReturnType<typeof contentStatus> })[];
  unitsSold30d: number;
  revenue30d: number;
  dailyUnits: { date: string; units: number }[]; // last 30 days, oldest first
}

export interface InventoryRow {
  variantId: string;
  productId: string;
  productTitle: string;
  imageUrl?: string;
  category: Category;
  sku: string;
  variantTitle: string;
  locationId: string;
  locationName: string;
  onHand: number;
  committed: number;
  available: number;
  reorderPoint: number;
  state: "ok" | "low" | "out";
}

export function listInventorySync(query: { q?: string; locationId?: string; stock?: StockFilter } = {}): { items: InventoryRow[]; counts: Record<StockFilter, number> } {
  const db = getDb();
  const variants = new Map<string, { v: Variant; p: Product }>();
  for (const p of db.products) for (const v of p.variants) variants.set(v.id, { v, p });
  const locs = new Map(db.locations.map((l) => [l.id, l]));
  const q = query.q?.trim().toLowerCase();
  const rows: InventoryRow[] = db.inventory
    .filter((l) => !query.locationId || query.locationId === "all" || l.locationId === query.locationId)
    .map((l) => {
      const { v, p } = variants.get(l.variantId)!;
      const avail = available(l);
      return {
        variantId: v.id,
        productId: p.id,
        productTitle: p.title,
        imageUrl: p.imageUrl,
        category: p.category,
        sku: v.sku,
        variantTitle: v.title,
        locationId: l.locationId,
        locationName: locs.get(l.locationId)!.name,
        onHand: l.onHand,
        committed: l.committed,
        available: avail,
        reorderPoint: l.reorderPoint,
        state: avail <= 0 ? "out" : avail <= l.reorderPoint ? "low" : "ok",
      } satisfies InventoryRow;
    })
    .filter((r) => !q || `${r.productTitle} ${r.sku} ${r.variantTitle}`.toLowerCase().includes(q));
  const counts = { all: rows.length, low: rows.filter((r) => r.state === "low").length, out: rows.filter((r) => r.state === "out").length };
  const items = rows
    .filter((r) => !query.stock || query.stock === "all" || r.state === query.stock)
    .sort((a, b) => a.available - a.reorderPoint - (b.available - b.reorderPoint) || a.sku.localeCompare(b.sku));
  return { items, counts };
}

export const ADJUST_REASONS = ["Received", "Correction", "Damaged", "Cycle count", "Returned to stock"] as const;

export const productsApi = {
  list(query: ProductListQuery = {}) {
    if (!USE_MOCKS) return backend<ReturnType<typeof listProductsSync>>("GET /admin/products");
    return mock(() => listProductsSync(query));
  },

  get(id: string): Promise<ProductDetail> {
    if (!USE_MOCKS) return backend<never>(`GET /admin/products/${id}`);
    return mock(() => {
      const db = getDb();
      const product = db.products.find((p) => p.id === id || p.handle === id);
      if (!product) throw new Error(`Product ${id} not found`);
      const ids = new Set(product.variants.map((v) => v.id));
      const now = Date.now();
      const sales = salesByProduct(30).get(product.id);
      const dayMs = 86400_000;
      const today = startOfDay(new Date(now)).getTime();
      const dailyUnits = Array.from({ length: 30 }, (_, i) => ({ date: dayKey(new Date(today - (29 - i) * dayMs)), units: 0 }));
      for (const o of db.orders) {
        if (o.cancelledAt) continue;
        const idx = 29 - Math.floor((today - startOfDay(new Date(o.createdAt)).getTime()) / dayMs);
        if (idx < 0 || idx > 29) continue;
        for (const li of o.lineItems) if (li.productId === product.id) dailyUnits[idx].units += li.quantity;
      }
      return {
        product,
        locations: db.locations,
        levels: db.inventory.filter((l) => ids.has(l.variantId)),
        featuredIn: db.content.filter((e) => e.featuredProductIds.includes(product.id)).map((e) => ({ ...e, status: contentStatus(e, now) })),
        unitsSold30d: sales?.units ?? 0,
        revenue30d: Math.round(sales?.revenue ?? 0),
        dailyUnits,
      };
    });
  },
};

export const inventoryApi = {
  list(query: { q?: string; locationId?: string; stock?: StockFilter } = {}) {
    if (!USE_MOCKS) return backend<ReturnType<typeof listInventorySync>>("GET /admin/inventory");
    return mock(() => listInventorySync(query));
  },

  locations(): Promise<Location[]> {
    if (!USE_MOCKS) return backend<never>("GET /admin/locations");
    return mock(() => getDb().locations);
  },

  /** TODO(backend): Admin GraphQL `inventoryAdjustQuantities` */
  adjust(input: { variantId: string; locationId: string; delta: number; reason: string }) {
    if (!USE_MOCKS) return backend<never>("POST /admin/inventory/adjust");
    return mock(() => {
      const db = getDb();
      const level = db.inventory.find((l) => l.variantId === input.variantId && l.locationId === input.locationId);
      if (!level) throw new Error("Inventory level not found");
      const next = level.onHand + input.delta;
      if (next < level.committed) throw new Error(`On hand can't drop below the ${level.committed} units committed to open orders`);
      const before = level.onHand;
      level.onHand = next;
      const product = db.products.find((p) => p.variants.some((v) => v.id === input.variantId))!;
      const variant = product.variants.find((v) => v.id === input.variantId)!;
      const loc = db.locations.find((l) => l.id === input.locationId)!;
      audit({ action: "inventory.adjusted", targetType: "inventory", targetId: `${input.variantId}@${input.locationId}`, summary: `${variant.sku} at ${loc.name}: ${before} → ${next} (${input.reason})` });
      emit();
      return { onHand: next };
    });
  },
};

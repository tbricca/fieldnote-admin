import type { StockAlert } from "@/lib/contracts";

export interface ProductStockAlert {
  productId: string;
  productTitle: string;
  available: number;
  severity: StockAlert["severity"];
  entries: { id: string; name: string; status: StockAlert["entryStatus"] }[];
}

/** One row per product, listing every entry that features it. */
export function groupAlertsByProduct(alerts: StockAlert[]): ProductStockAlert[] {
  const m = new Map<string, ProductStockAlert>();
  for (const a of alerts) {
    const g = m.get(a.productId) ?? { productId: a.productId, productTitle: a.productTitle, available: a.available, severity: a.severity, entries: [] };
    g.entries.push({ id: a.entryId, name: a.entryName, status: a.entryStatus });
    if (a.severity === "critical") g.severity = "critical";
    m.set(a.productId, g);
  }
  return [...m.values()].sort((a, b) => a.available - b.available);
}

export const CONTENT_MODEL_LABEL = { page: "Page", "landing-page": "Landing page", "promo-slot": "Promo slot", article: "Article" } as const;

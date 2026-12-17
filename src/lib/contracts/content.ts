/**
 * contentApi: Builder Content entries seen from the ops side, plus the
 * checks and alerts that only exist because commerce and content are joined.
 *
 * Source: seeded demo entries by default. Set NEXT_PUBLIC_CONTENT_SOURCE=builder
 * and NEXT_PUBLIC_BUILDER_API_KEY to read the real Fieldnote space from the
 * Builder Content API instead; if that call fails the demo entries are used
 * and the screen says so.
 */
import { backend, mock, USE_MOCKS } from "./config";
import { available, contentStatus, LOW_STOCK_PROMO_THRESHOLD } from "./derive";
import { getDb } from "./store";
import type { ContentEntry, ContentModel, ContentStatus } from "./types";

export interface ContentRow extends ContentEntry {
  status: ContentStatus;
  editorUrl: string;
  featured: { id: string; title: string; available: number }[];
}

export interface GovernanceIssue {
  entryId: string;
  entryName: string;
  kind: "ended_still_published" | "missing_alt" | "scheduled_soon";
  message: string;
}

export interface StockAlert {
  entryId: string;
  entryName: string;
  entryStatus: ContentStatus;
  slotOrPath: string;
  productId: string;
  productTitle: string;
  available: number;
  severity: "critical" | "warning";
}

export interface ContentOverview {
  source: "demo" | "builder" | "demo-fallback";
  entries: ContentRow[];
  governance: GovernanceIssue[];
  stockAlerts: StockAlert[];
}

const BUILDER_MODELS: ContentModel[] = ["page", "landing-page", "promo-slot", "article"];

export function editorUrlFor(id: string) {
  return `https://builder.io/content/${id}`;
}

function availableFor(productId: string) {
  const db = getDb();
  const p = db.products.find((x) => x.id === productId);
  if (!p) return 0;
  const ids = new Set(p.variants.map((v) => v.id));
  return db.inventory.filter((l) => ids.has(l.variantId)).reduce((s, l) => s + available(l), 0);
}

function build(entries: ContentEntry[]): Omit<ContentOverview, "source"> {
  const db = getDb();
  const now = Date.now();
  const rows: ContentRow[] = entries.map((e) => ({
    ...e,
    status: contentStatus(e, now),
    editorUrl: editorUrlFor(e.id),
    featured: e.featuredProductIds
      .map((id) => db.products.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => ({ id: p.id, title: p.title, available: availableFor(p.id) })),
  }));

  const governance: GovernanceIssue[] = [];
  for (const r of rows) {
    if (r.published === "published" && r.endDate && new Date(r.endDate).getTime() < now) {
      governance.push({ entryId: r.id, entryName: r.name, kind: "ended_still_published", message: "Ended but still published. Archive it or extend the end date." });
    }
    if (r.heroImageAlt === null && r.status !== "draft") {
      governance.push({ entryId: r.id, entryName: r.name, kind: "missing_alt", message: "Hero image has no alt text." });
    }
    if (r.status === "scheduled" && r.startDate && new Date(r.startDate).getTime() - now < 7 * 86400_000) {
      governance.push({ entryId: r.id, entryName: r.name, kind: "scheduled_soon", message: `Goes live ${new Date(r.startDate).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}. Last chance to review.` });
    }
  }

  const stockAlerts: StockAlert[] = [];
  for (const r of rows) {
    if (r.status !== "live" && r.status !== "scheduled") continue;
    for (const f of r.featured) {
      if (f.available > LOW_STOCK_PROMO_THRESHOLD) continue;
      stockAlerts.push({
        entryId: r.id,
        entryName: r.name,
        entryStatus: r.status,
        slotOrPath: r.slotId ?? r.urlPath ?? "",
        productId: f.id,
        productTitle: f.title,
        available: f.available,
        severity: f.available <= 0 && r.status === "live" ? "critical" : "warning",
      });
    }
  }
  stockAlerts.sort((a, b) => (a.severity === b.severity ? a.available - b.available : a.severity === "critical" ? -1 : 1));
  return { entries: rows, governance, stockAlerts };
}

interface BuilderApiEntry {
  id: string;
  name?: string;
  published?: "published" | "draft" | "archived";
  startDate?: number;
  endDate?: number;
  lastUpdated?: number;
  lastUpdatedBy?: string;
  data?: { url?: string; title?: string; slotId?: ContentEntry["slotId"]; campaignCode?: string; heroImageAlt?: string; locale?: string };
}

async function fetchBuilderEntries(apiKey: string): Promise<ContentEntry[]> {
  const results = await Promise.all(
    BUILDER_MODELS.map(async (model) => {
      const res = await fetch(`https://cdn.builder.io/api/v3/content/${model}?apiKey=${apiKey}&limit=50&cachebust=true&includeUnpublished=true`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Builder ${model}: ${res.status}`);
      const json = (await res.json()) as { results: BuilderApiEntry[] };
      return json.results.map(
        (r): ContentEntry => ({
          id: r.id,
          model,
          name: r.name || r.data?.title || "Untitled entry",
          urlPath: r.data?.url,
          slotId: r.data?.slotId,
          locale: r.data?.locale ?? "en-US",
          published: r.published === "published" ? "published" : "draft",
          startDate: r.startDate ? new Date(r.startDate).toISOString() : undefined,
          endDate: r.endDate ? new Date(r.endDate).toISOString() : undefined,
          featuredProductIds: [],
          heroImageAlt: r.data && "heroImageAlt" in r.data ? r.data.heroImageAlt ?? null : undefined,
          campaignCode: r.data?.campaignCode,
          updatedAt: new Date(r.lastUpdated ?? Date.now()).toISOString(),
          updatedBy: r.lastUpdatedBy ?? "Builder",
        }),
      );
    }),
  );
  return results.flat();
}

export const contentApi = {
  async overview(): Promise<ContentOverview> {
    if (!USE_MOCKS) return backend<never>("GET /admin/content");
    const apiKey = process.env.NEXT_PUBLIC_BUILDER_API_KEY;
    if (process.env.NEXT_PUBLIC_CONTENT_SOURCE === "builder" && apiKey) {
      try {
        const live = await fetchBuilderEntries(apiKey);
        return { source: "builder", ...build(live) };
      } catch {
        return mock(() => ({ source: "demo-fallback" as const, ...build(getDb().content) }));
      }
    }
    return mock(() => ({ source: "demo" as const, ...build(getDb().content) }));
  },
};

/** Sync version for alerts/search (always the seeded entries). */
export function contentOverviewSync() {
  return { source: "demo" as const, ...build(getDb().content) };
}

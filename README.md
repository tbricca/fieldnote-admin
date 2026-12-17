# Fieldnote Ops

The back office for **Fieldnote**, the fictional outdoor-gear retailer behind Builder.io's demo storefront ([hgillispie/Fieldnote](https://github.com/hgillispie/Fieldnote)). It's a standalone Next.js app meant to be opened as its own Builder Code project, so prospects can watch Builder edit a real internal tool, not just a marketing site.

Everything runs on deterministic mock data, so there's no backend to set up and no keys needed.

## Run it

```bash
npm install
npm run dev        # http://localhost:3001 (honors $PORT)
npm run test       # data-layer tests: integrity, cross-screen agreement, mutations
npm run typecheck
npm run lint
npm run build      # builds clean on Next.js 16.5.3
```

## What's in it

| Section | What it does |
|---|---|
| **Home** | KPI tiles with change vs the previous period (Today / 7d / 30d / 90d), a "Needs attention" queue that links into filtered lists, sales over time with a previous-period line, sales by channel, top products, and promo-vs-stock alerts |
| **Orders** | Status tabs with counts, channel/payment/date filters as chips, search, sort, pagination, bulk "mark fulfilled", tags, CSV export. Every filter lives in the URL |
| **Order detail** | Line items, payment summary, customer card, timeline with internal notes. **Fulfill** (location, carrier, tracking, notify), **Refund** (per item, shipping, restock, with a confirm step), **Cancel** |
| **Returns** | Return and lifetime-repair queue: approve (emails a label), mark received, refund or exchange, deny with a reason. Flags requests outside the 30-day window |
| **Products** | Catalog with stock, price, 30-day sales and "featured in Builder" counts. Detail page has stock per variant × location, a daily sales chart, and every Builder entry that features the product |
| **Inventory** | Stock by SKU and location, low/out tabs, adjust with a reason. On-hand can't drop below units committed to open orders |
| **Customers** | KPI tiles, signups chart, status tabs, bulk deactivate (confirm + undo), reactivate, resend identity verification, detail drawer with order history |
| **Content** | Calendar and list of Builder entries (pages, landing pages, promo slots, articles), content checks (ended but still published, missing alt text, going live soon), and **promos vs. stock**: products featured in live or scheduled content that are running out |
| **⌘K** | Search orders (`#`), customers (`@`) and products (`$`), plus quick jumps |
| **Alerts** | Bell drawer: promo stock alerts, SLA misses, failed payments, high-risk orders, integration status |

## The demo story beats

The seed plants these on purpose. They're stable across reloads:

- **Cascade 3L Shell** is featured in five live Builder entries, including a "20% off" promo slot, and only ~5 are left.
- **Nightfall 20° Bag** is featured in a live PLP tile and is **sold out**.
- **Trail Week Sale** ended two weeks ago but is still published.
- Several orders are past the 48-hour fulfillment SLA; a few cards were declined.
- Two return requests arrived outside the 30-day window.
- A sale spike shows ~3 weeks ago in sales, sessions and signups.

Reload the page to reset everything to the seed. Mutations (refunds, fulfillments, deactivations…) only last for the browser session.

## How it's built

- **Next.js 16.5 App Router**, React 19, Tailwind 4, TypeScript strict. No UI or chart library: the components in `src/components/ui` are small and readable on purpose, so Builder can change them.
- **Design tokens** (`--fn-*`) are copied from the storefront's `globals.css`, which stays the source of truth. Change tokens there first, then copy them here and into `fieldnote-storybook`.
- **Contracts layer** (`src/lib/contracts`): every screen calls a typed service (`ordersApi`, `customersApi`, `returnsApi`, `productsApi`, `inventoryApi`, `analyticsApi`, `contentApi`, `alertsApi`, `searchApi`). Each has a `USE_MOCKS` branch and a `TODO(backend)` note naming the Shopify Admin API operation it stands in for. Screens never import the seed.
- **One seed** (`src/lib/contracts/seed.ts`): seeded PRNG, dates relative to "now", ~4,900 orders over 200 days, ~1,570 customers, 48 products / 257 variants across 4 locations, ~220 returns, 20 Builder entries. Order shapes follow Shopify's Admin GraphQL API.
- **Tests** check that the data is deterministic, referentially sound and internally consistent, and that Home's counts match the Orders tabs.

## Environment

| Variable | Default | What it does |
|---|---|---|
| `NEXT_PUBLIC_USE_MOCKS` | `true` | `false` sends every call to the (not yet built) admin backend, so screens show their error states |
| `NEXT_PUBLIC_CONTENT_SOURCE` | unset | `builder` reads real entries from the Builder Content API instead of the demo entries (falls back to demo entries on error) |
| `NEXT_PUBLIC_BUILDER_API_KEY` | unset | Public API key of the Fieldnote Builder space, used when `NEXT_PUBLIC_CONTENT_SOURCE=builder` |

## Builder Code project

- Dev command: `npm run dev` (the app reads `$PORT`, which Builder sets).
- Rules for the AI live in `.builder/rules/admin.mdc` and `AGENTS.md`.

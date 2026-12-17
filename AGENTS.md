<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Fieldnote Ops: agent notes

Read `README.md` for what the app does and `.builder/rules/admin.mdc` for the rules every change must follow.

## Where things live

- `src/app/**/page.tsx`: thin server pages; each wraps a client view in `<Suspense>`.
- `src/features/<area>/`: one folder per section (home, orders, returns, products, inventory, customers, content).
- `src/components/ui/`: the shared kit (primitives, table, overlay, toast, kpi, charts). Reuse before adding.
- `src/components/shell/`: sidebar, header, ⌘K palette, alerts drawer.
- `src/lib/contracts/`: types, seed, store and services. `contracts.test.ts` guards the data.
- `src/lib/hooks/`: `useQuery` (refetches when the mock store changes), `useUrlState`, `useNow`, `useMounted`.

## Adding a screen

1. Add the service function in `src/lib/contracts` (mock branch + `TODO(backend)`), with a test if it derives numbers shown elsewhere.
2. Build the view in `src/features/<area>/` with loading, empty and error states.
3. Add `src/app/<route>/page.tsx` wrapping the view in `<Suspense fallback={<PageFallback />}>`.
4. Add it to `NAV` in `src/components/shell/AppShell.tsx` only once it works.

## Demo data

The seed's story beats (Cascade nearly sold out while promoted, Nightfall sold out, Trail Week Sale still published, SLA misses, out-of-window returns) are listed at the top of `seed.ts`. Keep them, or update the README if you change them.

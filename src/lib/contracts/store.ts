/**
 * In-memory session store for mock mode.
 *
 * The Db is generated once per browser session from the deterministic seed.
 * Mutations (refunds, fulfillments, inventory adjustments...) change it in
 * place and notify subscribers so every open view refetches. Reloading the
 * page resets the demo to the seed, which is exactly what you want before a
 * customer call.
 */
import { createSeed, STAFF } from "./seed";
import type { AuditEvent, Db } from "./types";

let db: Db | null = null;
const listeners = new Set<() => void>();
let version = 0;

export function getDb(): Db {
  if (!db) db = createSeed(new Date());
  return db;
}

/** For tests: build a fresh Db at a fixed time. */
export function resetDb(now?: Date) {
  db = createSeed(now ?? new Date());
  emit();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getVersion() {
  return version;
}

export function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

export const CURRENT_USER = { name: STAFF.me, role: "Ops lead", email: "riley.morgan@fieldnote.example" };

let auditSeq = 0;
export function audit(entry: Omit<AuditEvent, "id" | "at" | "actor"> & { actor?: string }) {
  auditSeq += 1;
  getDb().audit.unshift({ id: `audit-${auditSeq}`, at: new Date().toISOString(), actor: entry.actor ?? CURRENT_USER.name, ...entry });
}

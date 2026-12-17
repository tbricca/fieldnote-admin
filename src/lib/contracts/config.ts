/**
 * Mock vs real backend switch, same pattern as the storefront's accountsApi.
 *
 * USE_MOCKS defaults to true. Set NEXT_PUBLIC_USE_MOCKS=false once the
 * TODO(backend) endpoints exist; until then every service call fails with a
 * clear "backend not connected" error, which the screens show as an error
 * state (handy for demoing error handling, too).
 */
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";

/** Simulated network latency so loading states are real. */
export const MOCK_LATENCY_MS = 140;

export class BackendNotConnectedError extends Error {
  constructor(public endpoint: string) {
    super(`Backend not connected: ${endpoint}. Set NEXT_PUBLIC_USE_MOCKS=true or implement this endpoint.`);
    this.name = "BackendNotConnectedError";
  }
}

export async function mock<T>(fn: () => T, latency = MOCK_LATENCY_MS): Promise<T> {
  await new Promise((r) => setTimeout(r, latency));
  // Return a copy so callers can't mutate the store by accident.
  return structuredClone(fn());
}

export async function backend<T>(endpoint: string): Promise<T> {
  // TODO(backend): replace with fetch(`${process.env.NEXT_PUBLIC_ADMIN_API_URL}${endpoint}`) + auth header.
  throw new BackendNotConnectedError(endpoint);
}

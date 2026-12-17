"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { subscribe } from "@/lib/contracts";

export interface QueryState<T> {
  data: T | undefined;
  error: Error | undefined;
  /** True only for the first load (or when the key changes). */
  loading: boolean;
  refetch: () => void;
}

/**
 * Minimal data hook for the contracts layer.
 * - Shows a loading state the first time, and whenever `key` changes.
 * - Refetches quietly (no loading flash) when the mock store changes, so a
 *   refund on the order page also updates Home and the Orders list.
 */
export function useQuery<T>(key: string, fn: () => Promise<T>): QueryState<T> {
  const [state, setState] = useState<{ key: string; data?: T; error?: Error }>({ key: "" });
  const fnRef = useRef(fn);
  const run = useRef(0);
  useEffect(() => {
    fnRef.current = fn;
  });

  const load = useCallback((k: string) => {
    const id = ++run.current;
    fnRef.current().then(
      (data) => id === run.current && setState({ key: k, data }),
      (error: Error) => id === run.current && setState({ key: k, error }),
    );
  }, []);

  useEffect(() => {
    load(key);
  }, [key, load]);

  useEffect(() => subscribe(() => load(key)), [key, load]);

  const fresh = state.key === key;
  return {
    data: fresh ? state.data : undefined,
    error: fresh ? state.error : undefined,
    loading: !fresh,
    refetch: () => load(key),
  };
}

/** Wraps a mutation with pending + error state. */
export function useMutation<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  const mutate = useCallback(
    async (...args: A) => {
      setPending(true);
      setError(undefined);
      try {
        return await fn(...args);
      } catch (e) {
        setError(e as Error);
        throw e;
      } finally {
        setPending(false);
      }
    },
    [fn],
  );
  return { mutate, pending, error, reset: () => setError(undefined) };
}

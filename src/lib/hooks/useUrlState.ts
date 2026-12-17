"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/**
 * Filters, tabs, sort and page live in the URL so any view can be linked to
 * (Home's task list links straight into pre-filtered Orders views).
 */
export function useUrlState() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const get = useCallback((key: string, fallback = "") => params.get(key) ?? fallback, [params]);
  const getList = useCallback((key: string) => (params.get(key) ? params.get(key)!.split(",").filter(Boolean) : []), [params]);

  const set = useCallback(
    (updates: Record<string, string | string[] | number | undefined | null>, opts: { resetPage?: boolean } = { resetPage: true }) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(updates)) {
        const value = Array.isArray(v) ? v.join(",") : v === undefined || v === null ? "" : String(v);
        if (!value) next.delete(k);
        else next.set(k, value);
      }
      if (opts.resetPage && !("page" in updates)) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  return { get, getList, set, params };
}

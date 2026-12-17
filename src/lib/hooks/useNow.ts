"use client";

import { useSyncExternalStore } from "react";

const MINUTE = 60_000;
const currentMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 15_000);
  return () => clearInterval(id);
}

/** Current time, rounded to the minute, for "2h ago" labels. 0 during SSR. */
export function useNow() {
  return useSyncExternalStore(subscribe, currentMinute, () => 0);
}

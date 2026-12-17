"use client";

import { Button } from "@/components/ui/primitives";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md py-24 text-center">
      <h1 className="font-display text-2xl font-medium">Something broke on this page</h1>
      <p className="mt-2 text-sm text-slate">{error.message}</p>
      <Button className="mt-6" variant="primary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { ReturnsView } from "@/features/returns/ReturnsView";
import { PageFallback } from "@/components/PageFallback";

export const metadata: Metadata = { title: "Returns" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ReturnsView />
    </Suspense>
  );
}

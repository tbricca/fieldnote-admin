import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentView } from "@/features/content/ContentView";
import { PageFallback } from "@/components/PageFallback";

export const metadata: Metadata = { title: "Content" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ContentView />
    </Suspense>
  );
}

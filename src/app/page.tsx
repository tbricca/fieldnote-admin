import { Suspense } from "react";
import { HomeView } from "@/features/home/HomeView";
import { PageFallback } from "@/components/PageFallback";

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <HomeView />
    </Suspense>
  );
}

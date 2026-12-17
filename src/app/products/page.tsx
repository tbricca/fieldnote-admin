import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsView } from "@/features/products/ProductsView";
import { PageFallback } from "@/components/PageFallback";

export const metadata: Metadata = { title: "Products" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <ProductsView />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductDetailView } from "@/features/products/ProductDetailView";
import { PageFallback } from "@/components/PageFallback";

export const metadata: Metadata = { title: "Product" };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageFallback />}>
      <ProductDetailView params={params} />
    </Suspense>
  );
}

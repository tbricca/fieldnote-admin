import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomersView } from "@/features/customers/CustomersView";
import { PageFallback } from "@/components/PageFallback";

export const metadata: Metadata = { title: "Customers" };

export default function Page() {
  return (
    <Suspense fallback={<PageFallback />}>
      <CustomersView />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { Storefront } from "./storefront";

export const metadata: Metadata = { title: "Phones and accessories" };

// Rendered in the browser (stock changes all day), so there is no instant shell to validate.
export const instant = false;

export default function ShopPage() {
  // Storefront reads its filters from the URL; the boundary keeps production builds happy (see useSearchParams docs).
  return (
    <Suspense>
      <Storefront />
    </Suspense>
  );
}

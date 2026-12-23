import type { Metadata } from "next";
import { ProductDetail } from "./product-detail";

export const metadata: Metadata = { title: "Product" };

// Rendered in the browser (stock changes all day), so there is no instant shell to validate.
export const instant = false;

export default function ProductPage() {
  return <ProductDetail />;
}

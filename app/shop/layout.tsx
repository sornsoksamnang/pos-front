import type { Metadata } from "next";
import { ShopFrame } from "./shop-frame";

export const metadata: Metadata = {
  title: { default: "Shop", template: "%s | Shop" },
  description: "See what's in stock, order online and collect in store.",
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <ShopFrame>{children}</ShopFrame>;
}

import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { StockCount } from "./stock-count";

export const metadata: Metadata = { title: "Stock count" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function StockCountPage() {
  return (
    <AdminOnly>
      <StockCount />
    </AdminOnly>
  );
}

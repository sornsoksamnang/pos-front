import type { Metadata } from "next";
import { OrderTracking } from "./order-tracking";

export const metadata: Metadata = { title: "Your order" };

// Rendered in the browser and refreshed while open, so there is no instant shell to validate.
export const instant = false;

export default function OrderPage() {
  return <OrderTracking />;
}

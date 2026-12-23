import type { Metadata } from "next";
import { Orders } from "./orders";

export const metadata: Metadata = { title: "Online orders" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function OrdersPage() {
  return <Orders />;
}

import type { Metadata } from "next";
import { Checkout } from "./checkout";

export const metadata: Metadata = { title: "Checkout" };

// Rendered in the browser from the cart in localStorage, so there is no instant shell to validate.
export const instant = false;

export default function CheckoutPage() {
  return <Checkout />;
}

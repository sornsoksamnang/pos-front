import type { Metadata } from "next";
import { SalesHistory } from "./sales-history";

export const metadata: Metadata = { title: "Sales" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function SalesPage() {
  return <SalesHistory />;
}

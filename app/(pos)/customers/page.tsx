import type { Metadata } from "next";
import { Customers } from "./customers";

export const metadata: Metadata = { title: "Customers" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function CustomersPage() {
  return <Customers />;
}

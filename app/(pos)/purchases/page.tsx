import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { Purchases } from "./purchases";

export const metadata: Metadata = { title: "Purchases" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function PurchasesPage() {
  return (
    <AdminOnly>
      <Purchases />
    </AdminOnly>
  );
}

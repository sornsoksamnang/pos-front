import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { Expenses } from "./expenses";

export const metadata: Metadata = { title: "Expenses" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function ExpensesPage() {
  return (
    <AdminOnly>
      <Expenses />
    </AdminOnly>
  );
}

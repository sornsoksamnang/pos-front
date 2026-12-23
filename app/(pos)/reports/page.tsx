import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { Reports } from "./reports";

export const metadata: Metadata = { title: "Reports" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function ReportsPage() {
  return (
    <AdminOnly>
      <Reports />
    </AdminOnly>
  );
}

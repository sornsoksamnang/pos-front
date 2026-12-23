import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { Staff } from "./staff";

export const metadata: Metadata = { title: "Staff" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function StaffPage() {
  return (
    <AdminOnly>
      <Staff />
    </AdminOnly>
  );
}

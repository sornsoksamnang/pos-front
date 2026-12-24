import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { Branches } from "./branches";

export const metadata: Metadata = { title: "Branches" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function BranchesPage() {
  return (
    <AdminOnly>
      <Branches />
    </AdminOnly>
  );
}

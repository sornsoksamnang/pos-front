import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { Catalog } from "./catalog";

export const metadata: Metadata = { title: "Catalog" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function CatalogPage() {
  return (
    <AdminOnly>
      <Catalog />
    </AdminOnly>
  );
}

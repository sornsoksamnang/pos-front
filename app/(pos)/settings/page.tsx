import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Store settings" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function SettingsPage() {
  return (
    <AdminOnly>
      <SettingsForm />
    </AdminOnly>
  );
}

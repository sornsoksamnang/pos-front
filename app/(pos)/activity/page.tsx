import type { Metadata } from "next";
import { AdminOnly } from "@/components/app-shell";
import { ActivityLog } from "./activity";

export const metadata: Metadata = { title: "Activity log" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function ActivityLogPage() {
  return (
    <AdminOnly>
      <ActivityLog />
    </AdminOnly>
  );
}

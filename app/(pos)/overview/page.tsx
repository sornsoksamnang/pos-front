import type { Metadata } from "next";
import { Overview } from "./overview";

export const metadata: Metadata = { title: "Overview" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function OverviewPage() {
  return <Overview />;
}

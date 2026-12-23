import type { Metadata } from "next";
import { Shifts } from "./shifts";

export const metadata: Metadata = { title: "Shifts" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function ShiftsPage() {
  return <Shifts />;
}

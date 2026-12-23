import type { Metadata } from "next";
import { Help } from "./help";

export const metadata: Metadata = { title: "How it works" };

// Shows the store's live details (address, phone), loaded in the browser.
export const instant = false;

export default function HelpPage() {
  return <Help />;
}

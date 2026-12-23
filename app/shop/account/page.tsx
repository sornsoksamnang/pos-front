import type { Metadata } from "next";
import { Suspense } from "react";
import { Account } from "./account";

export const metadata: Metadata = { title: "Your account" };

// Rendered in the browser: who is signed in lives in localStorage.
export const instant = false;

export default function AccountPage() {
  // Account reads ?tab= from the URL.
  return (
    <Suspense>
      <Account />
    </Suspense>
  );
}

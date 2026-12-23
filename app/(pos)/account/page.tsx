import type { Metadata } from "next";
import { Account } from "./account";

export const metadata: Metadata = { title: "Change password" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function AccountPage() {
  return <Account />;
}

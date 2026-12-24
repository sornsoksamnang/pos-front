import type { Metadata } from "next";
import { Imei } from "./imei";

export const metadata: Metadata = { title: "Find an IMEI" };

// Rendered in the browser after sign-in, so there is no instant shell to validate.
export const instant = false;

export default function ImeiPage() {
  return <Imei />;
}

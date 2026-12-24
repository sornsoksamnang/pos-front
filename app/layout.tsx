import type { Metadata } from "next";
import { Noto_Sans_Khmer, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { SessionProvider } from "@/components/session-provider";
import { ToastProvider } from "@/components/toast";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const khmer = Noto_Sans_Khmer({
  variable: "--font-khmer",
  subsets: ["khmer"],
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "POS",
    template: "%s | POS",
  },
  description: "Point of sale for the shop counter.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${khmer.variable} h-full antialiased`}>
      <body className="min-h-full font-sans text-[15px] text-ink">
        <Suspense fallback={<div className="min-h-dvh bg-page" />}>
          <SessionProvider>
            <ToastProvider>{children}</ToastProvider>
          </SessionProvider>
        </Suspense>
      </body>
    </html>
  );
}

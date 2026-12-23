"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { RegisterIcon } from "./icons";
import { useSession } from "./session-provider";
import { Button, ErrorNote, Field, Text } from "./ui";

const storeName = process.env.NEXT_PUBLIC_STORE_NAME || "POS";

export function SignIn() {
  const { signIn } = useSession();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await signIn(String(form.get("username")).trim(), String(form.get("password")));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <span
            aria-hidden
            className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand text-white shadow-raised"
          >
            <RegisterIcon className="size-6" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Sign in to {storeName}</h1>
          <Text tone="muted" className="mt-1">
            Use the account your manager set up for you.
          </Text>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-card">
          <Field label="Username" name="username" autoComplete="username" autoFocus required />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" variant="primary" busy={busy} className="h-11 w-full">
            Sign in
          </Button>
        </form>
      </div>
    </main>
  );
}

"use client";

import { useState } from "react";
import { useToast } from "@/components/toast";
import { errorMessage } from "./api";

/**
 * Runs a request for a form or button: `busy` while it runs, and `error` with the reason if it fails.
 * Pass `stayBusy` when success closes the form or leaves the page, so it can't be sent twice on the way out.
 */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function act(task: () => Promise<unknown>, { stayBusy = false } = {}) {
    setBusy(true);
    setError("");
    try {
      await task();
      if (!stayBusy) setBusy(false);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return { busy, error, setError, act };
}

/** The same, with a toast once it worked. */
export function useSubmit() {
  const toast = useToast();
  const { busy, error, setError, act } = useAction();

  function run<T>(task: () => Promise<T>, successMessage: string | ((result: T) => string), onDone: () => void) {
    return act(async () => {
      const result = await task();
      toast(typeof successMessage === "function" ? successMessage(result) : successMessage);
      onDone();
    });
  }

  return { busy, error, setError, run };
}

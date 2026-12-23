"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { customers } from "@/lib/endpoints";
import type { Customer } from "@/lib/types";
import { Button, ErrorNote, Field } from "./ui";

/** Add or edit a customer. Phone is optional but unique, so it can find them again at the till. */
export function CustomerForm({
  customer,
  initialName = "",
  onSaved,
  onCancel,
}: {
  customer?: Customer;
  initialName?: string;
  onSaved: (customer: Customer) => void;
  onCancel: () => void;
}) {
  // A search that looks like a phone number fills the phone box instead of the name.
  const looksLikePhone = /^[\d\s+-]{6,}$/.test(initialName.trim());
  const [name, setName] = useState(customer?.name ?? (looksLikePhone ? "" : initialName));
  const [phone, setPhone] = useState(customer?.phone ?? (looksLikePhone ? initialName.trim() : ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const input = { name, phone: phone || undefined };
      onSaved(customer ? await customers.update(customer.id, input) : await customers.create(input));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Name" required autoFocus maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      <Field
        label="Phone"
        type="tel"
        inputMode="tel"
        maxLength={40}
        placeholder="012 345 678"
        hint="Optional. Used to find them quickly next time."
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" busy={busy}>
          {customer ? "Save changes" : "Add customer"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { shifts } from "@/lib/endpoints";
import { formatMoney, formatRiel, roundMoney, toRiel } from "@/lib/format";
import type { Shift } from "@/lib/types";
import { useSession } from "./session-provider";
import { useStoreSettings } from "./store-settings";
import { Button, ErrorNote, Field, Text } from "./ui";

/** Dollars plus riel at the store rate, to the cent. */
function cashTotal(usd: string, khr: string, rate: number | undefined) {
  const dollars = Number(usd) || 0;
  const riel = Number(khr) || 0;
  return roundMoney(dollars + (rate && riel ? riel / rate : 0));
}

function CashCount({
  usd,
  khr,
  onUsd,
  onKhr,
  autoFocus,
}: {
  usd: string;
  khr: string;
  onUsd: (value: string) => void;
  onKhr: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field
        label="Dollars"
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        placeholder="0.00"
        autoFocus={autoFocus}
        value={usd}
        onChange={(e) => onUsd(e.target.value)}
      />
      <Field
        label="Riel"
        type="number"
        inputMode="numeric"
        min={0}
        step="100"
        placeholder="0"
        value={khr}
        onChange={(e) => onKhr(e.target.value)}
      />
    </div>
  );
}

export function OpenShiftForm({ onOpened }: { onOpened: (shift: Shift) => void }) {
  const { settings } = useStoreSettings();
  const [usd, setUsd] = useState("");
  const [khr, setKhr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = cashTotal(usd, khr, settings?.exchangeRate);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onOpened(await shifts.open(total));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Text tone="muted" size="sm">
        Count the float in the drawer before the first sale.
      </Text>
      <CashCount usd={usd} khr={khr} onUsd={setUsd} onKhr={setKhr} autoFocus />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <Button type="submit" variant="primary" busy={busy} className="w-full">
        Open shift with {formatMoney(total)}
      </Button>
    </form>
  );
}

/** Count the drawer at the end. Admins can also close a shift someone else left open. */
export function CloseShiftForm({
  shift,
  onClosed,
  onCancel,
}: {
  shift: Shift;
  onClosed: (shift: Shift) => void;
  onCancel: () => void;
}) {
  const { settings } = useStoreSettings();
  const { user } = useSession();
  const [usd, setUsd] = useState("");
  const [khr, setKhr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rate = shift.exchangeRate ?? settings?.exchangeRate;
  const counted = cashTotal(usd, khr, rate ?? undefined);
  const difference = roundMoney(counted - shift.expectedCash);
  const touched = usd !== "" || khr !== "";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const count = { countedUsd: Number(usd) || 0, countedKhr: Number(khr) || 0, note: note || undefined };
    try {
      onClosed(shift.cashierId === user?.id ? await shifts.close(count) : await shifts.closeById(shift.id, count));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-xl bg-page p-4">
        <Text tone="muted" size="sm">
          Expected in the drawer
        </Text>
        <p className="text-2xl font-bold">{formatMoney(shift.expectedCash)}</p>
        {rate ? (
          <Text tone="muted" size="sm">
            or {formatRiel(toRiel(shift.expectedCash, rate))} all in riel
          </Text>
        ) : null}
      </div>
      <CashCount usd={usd} khr={khr} onUsd={setUsd} onKhr={setKhr} autoFocus />
      {touched ? (
        <p
          className={
            difference === 0
              ? "font-semibold text-brand-strong"
              : difference > 0
                ? "font-semibold text-warn"
                : "font-semibold text-stop"
          }
        >
          Counted {formatMoney(counted)}:{" "}
          {difference === 0
            ? "the drawer matches."
            : difference > 0
              ? `${formatMoney(difference)} over.`
              : `${formatMoney(-difference)} short.`}
        </p>
      ) : null}
      <Field
        label="Note"
        maxLength={255}
        placeholder={difference < 0 ? "What happened to the missing cash?" : "Anything to hand over"}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" className="flex-1" busy={busy} disabled={!touched}>
          Close shift
        </Button>
      </div>
    </form>
  );
}

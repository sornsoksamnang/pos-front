"use client";

import { useState } from "react";
import { shifts } from "@/lib/endpoints";
import { formatMoney, formatRiel, roundMoney, toRiel } from "@/lib/format";
import { useQueuedSales } from "@/lib/offline";
import type { Shift } from "@/lib/types";
import { useAction } from "@/lib/use-submit";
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
  const { busy, error, act } = useAction();
  const total = cashTotal(usd, khr, settings?.exchangeRate);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await act(async () => onOpened(await shifts.open(total)), { stayBusy: true });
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

/** Money that goes in or out of the open drawer without a sale: extra change, petty cash, a bank drop. */
export function MoveCashForm({
  type,
  onMoved,
  onCancel,
}: {
  type: "IN" | "OUT";
  onMoved: (shift: Shift) => void;
  onCancel: () => void;
}) {
  const { settings } = useStoreSettings();
  const [usd, setUsd] = useState("");
  const [khr, setKhr] = useState("");
  const [reason, setReason] = useState("");
  const { busy, error, act } = useAction();
  const total = cashTotal(usd, khr, settings?.exchangeRate);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await act(async () => onMoved(await shifts.moveCash({ type, amount: total, reason })), { stayBusy: true });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <CashCount usd={usd} khr={khr} onUsd={setUsd} onKhr={setKhr} autoFocus />
      <Field
        label="Reason"
        required
        maxLength={255}
        placeholder={type === "IN" ? "e.g. More change" : "e.g. Drinking water, bank deposit"}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <ErrorNote>{error}</ErrorNote>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" className="flex-1" busy={busy} disabled={total <= 0}>
          {type === "IN" ? "Put in" : "Take out"} {formatMoney(total)}
        </Button>
      </div>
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
  const { busy, error, act } = useAction();
  const rate = shift.exchangeRate ?? settings?.exchangeRate;
  const counted = cashTotal(usd, khr, rate ?? undefined);
  const difference = roundMoney(counted - shift.expectedCash);
  const touched = usd !== "" || khr !== "";
  // Sent after the shift is closed, these sales would be missing from its count.
  const unsent = useQueuedSales().filter((q) => q.username === user?.username).length;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const count = { countedUsd: Number(usd) || 0, countedKhr: Number(khr) || 0, note: note || undefined };
    await act(
      async () =>
        onClosed(shift.cashierId === user?.id ? await shifts.close(count) : await shifts.closeById(shift.id, count)),
      { stayBusy: true },
    );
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
      {unsent > 0 ? (
        <ErrorNote>
          {`${unsent} offline ${unsent === 1 ? "sale hasn't" : "sales haven't"} been sent yet. Send or remove them first, or this count will be wrong.`}
        </ErrorNote>
      ) : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" className="flex-1" busy={busy} disabled={!touched || unsent > 0}>
          Close shift
        </Button>
      </div>
    </form>
  );
}

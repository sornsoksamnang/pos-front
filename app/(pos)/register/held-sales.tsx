"use client";

import { Button, Dialog, ErrorNote, Field, Spinner, Text } from "@/components/ui";
import { heldSales } from "@/lib/endpoints";
import { formatMoney, formatTime } from "@/lib/format";
import type { HeldSale } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useSubmit } from "@/lib/use-submit";
import { useAction } from "@/lib/use-submit";
import type { Ticket } from "./use-ticket";

export function HoldDialog({
  open,
  ticket,
  onClose,
  onHeld,
}: {
  open: boolean;
  ticket: Ticket;
  onClose: () => void;
  onHeld: () => void;
}) {
  const { busy, error, run } = useSubmit();
  return (
    <Dialog open={open} onClose={onClose} title="Hold sale" width="max-w-sm">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const label = String(new FormData(event.currentTarget).get("label"));
          run(
            () => heldSales.hold({ label, cart: ticket.save(), itemCount: ticket.itemCount, total: ticket.total }),
            `Sale for ${label} is on hold.`,
            onHeld,
          );
        }}
      >
        <Text tone="muted" size="sm">
          Serve someone else and continue this later, on any till in this branch. Stock isn&apos;t reserved.
        </Text>
        <Field
          label="Name"
          name="label"
          required
          maxLength={100}
          autoFocus
          defaultValue={ticket.customer?.name}
          placeholder="e.g. Dara, blue shirt"
        />
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" variant="primary" className="w-full" busy={busy}>
          Hold sale
        </Button>
      </form>
    </Dialog>
  );
}

export function HeldSalesDialog({
  open,
  onClose,
  onResume,
}: {
  open: boolean;
  onClose: () => void;
  onResume: (sale: HeldSale) => Promise<void>;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Held sales">
      <HeldList onResume={onResume} />
    </Dialog>
  );
}

function HeldList({ onResume }: { onResume: (sale: HeldSale) => Promise<void> }) {
  const list = useResource("held", heldSales.list);
  const { busy, error, act } = useAction();

  async function change(task: () => Promise<void>) {
    await act(task);
    list.reload();
  }

  return (
    <div className="space-y-3">
      <ErrorNote>{error || list.error}</ErrorNote>
      {!list.data && list.loading ? <Spinner /> : null}
      {list.data?.length === 0 ? <Text tone="muted">Nothing on hold.</Text> : null}
      <ul className="divide-y divide-line">
        {list.data?.map((sale) => (
          <li key={sale.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{sale.label}</p>
              <Text tone="muted" size="sm">
                {sale.itemCount} × {formatMoney(sale.total)}, {formatTime(sale.createdAt)}, {sale.userName}
              </Text>
            </div>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Remove the held sale for ${sale.label}?`))
                  void change(() => heldSales.discard(sale.id));
              }}
            >
              Remove
            </Button>
            <Button size="sm" variant="primary" disabled={busy} onClick={() => change(() => onResume(sale))}>
              Continue
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

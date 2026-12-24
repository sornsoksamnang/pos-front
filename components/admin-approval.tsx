"use client";

import { auth } from "@/lib/endpoints";
import { formatMoney, roundMoney } from "@/lib/format";
import type { Approval } from "@/lib/types";
import { useAction } from "@/lib/use-submit";
import { useSession } from "./session-provider";
import { useStoreSettings } from "./store-settings";
import { Button, Dialog, ErrorNote, Field, Text } from "./ui";

/** Whether the signed-in user needs an admin for this discount; mirrors DiscountPolicy on the server. */
export function useDiscountLimit() {
  const { isAdmin } = useSession();
  const { settings } = useStoreSettings();
  const limit = settings?.maxCashierDiscount ?? 100;
  return (subtotal: number, discount: number) => !isAdmin && discount > roundMoney((subtotal * limit) / 100);
}

/** An admin types their sign-in on the cashier's screen. It is checked before anything is charged. */
export function DiscountApprovalDialog({
  open,
  discount,
  onClose,
  onApproved,
}: {
  open: boolean;
  discount: number;
  onClose: () => void;
  onApproved: (approval: Approval) => void;
}) {
  const { settings } = useStoreSettings();
  const { busy, error, setError, act } = useAction();

  function close() {
    setError("");
    onClose();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const approval = { username: String(form.get("admin")), password: String(form.get("admin-password")) };
    await act(async () => {
      await auth.verifyAdmin(approval);
      onApproved(approval);
    });
  }

  return (
    <Dialog open={open} onClose={close} title="Admin approval" width="max-w-sm">
      <form onSubmit={submit} className="space-y-4">
        <Text tone="muted">
          A {formatMoney(discount)} discount is over the {settings?.maxCashierDiscount ?? 0}% cashiers can give. Ask an
          admin to sign in here.
        </Text>
        <Field label="Admin username" name="admin" required autoFocus autoComplete="off" />
        <Field label="Admin password" name="admin-password" type="password" required autoComplete="off" />
        <ErrorNote>{error}</ErrorNote>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" className="flex-1" busy={busy}>
            Approve
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

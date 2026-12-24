"use client";

import { useState } from "react";
import { ProductPicker } from "@/components/product-picker";
import { SerialsField } from "@/components/serials-field";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  EmptyRow,
  ErrorNote,
  Field,
  Loading,
  Page,
  PageHeader,
  Pager,
  SelectField,
  Table,
  Text,
  type Tone,
} from "@/components/ui";
import { purchases } from "@/lib/endpoints";
import { formatDateTime, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Product, PurchaseOrder, PurchaseStatus, Supplier } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useSubmit } from "@/lib/use-submit";

const status: Record<PurchaseStatus, { label: string; tone: Tone }> = {
  ORDERED: { label: "Ordered", tone: "warn" },
  PARTLY_RECEIVED: { label: "Partly received", tone: "warn" },
  RECEIVED: { label: "Received", tone: "go" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

type Open = { kind: "new" } | { kind: "order"; id: number } | { kind: "supplier"; supplier: Supplier | null } | null;

export function Purchases() {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Open>(null);
  const orders = useResource(`purchases-${page}`, () => purchases.list(page));
  const suppliers = useResource("suppliers", purchases.suppliers);

  function done() {
    setOpen(null);
    orders.reload();
    suppliers.reload();
  }

  return (
    <Page>
      <PageHeader title="Purchases" description="Order stock from suppliers and receive it when it arrives.">
        <Button onClick={() => setOpen({ kind: "supplier", supplier: null })}>Add supplier</Button>
        <Button
          variant="primary"
          disabled={!suppliers.data?.some((s) => s.active)}
          onClick={() => setOpen({ kind: "new" })}
        >
          New order
        </Button>
      </PageHeader>
      <ErrorNote>{orders.error || suppliers.error}</ErrorNote>
      <Table
        head={
          <>
            <th>#</th>
            <th>Supplier</th>
            <th>Date</th>
            <th className="text-right">Total</th>
            <th>Status</th>
            <th className="sr-only">Actions</th>
          </>
        }
      >
        {orders.data?.list.map((order) => (
          <tr key={order.id}>
            <td>{order.id}</td>
            <td className="font-medium">{order.supplierName}</td>
            <td className="text-muted">{formatDateTime(order.createdAt)}</td>
            <td className="text-right font-semibold">{formatMoney(order.total)}</td>
            <td>
              <Badge tone={status[order.status].tone}>{status[order.status].label}</Badge>
            </td>
            <td className="text-right">
              <Button size="sm" variant="ghost" onClick={() => setOpen({ kind: "order", id: order.id })}>
                Open
              </Button>
            </td>
          </tr>
        ))}
        {orders.data?.list.length === 0 ? (
          <EmptyRow colSpan={6}>
            {suppliers.data?.length ? "No orders yet." : "Add a supplier first, then order from them."}
          </EmptyRow>
        ) : null}
      </Table>
      {orders.data ? <Pager page={page} totalPages={orders.data.pagination.totalPages} onChange={setPage} /> : null}

      <h2 className="mt-8 mb-3 font-semibold">{t("Suppliers")}</h2>
      <Table
        head={
          <>
            <th>Name</th>
            <th>Phone</th>
            <th>Note</th>
            <th className="sr-only">Actions</th>
          </>
        }
      >
        {suppliers.data?.map((s) => (
          <tr key={s.id} className={s.active ? undefined : "text-muted"}>
            <td className="font-medium">
              {s.name} {s.active ? null : <Badge>Not used</Badge>}
            </td>
            <td>{s.phone ?? "–"}</td>
            <td>{s.note ?? "–"}</td>
            <td className="text-right">
              <Button size="sm" variant="ghost" onClick={() => setOpen({ kind: "supplier", supplier: s })}>
                Edit
              </Button>
            </td>
          </tr>
        ))}
        {suppliers.data?.length === 0 ? <EmptyRow colSpan={4}>No suppliers yet.</EmptyRow> : null}
      </Table>

      <Dialog open={open?.kind === "supplier"} onClose={() => setOpen(null)} title="Supplier">
        {open?.kind === "supplier" ? <SupplierForm saved={open.supplier} onDone={done} /> : null}
      </Dialog>
      <Dialog open={open?.kind === "new"} onClose={() => setOpen(null)} title="New order" width="max-w-2xl">
        {open?.kind === "new" ? <NewOrderForm suppliers={suppliers.data ?? []} onDone={done} /> : null}
      </Dialog>
      <Dialog
        open={open?.kind === "order"}
        onClose={() => setOpen(null)}
        title={open?.kind === "order" ? `Order #${open.id}` : ""}
        width="max-w-2xl"
      >
        {open?.kind === "order" ? <OrderPanel id={open.id} onDone={done} /> : null}
      </Dialog>
    </Page>
  );
}

function SupplierForm({ saved, onDone }: { saved: Supplier | null; onDone: () => void }) {
  const { busy, error, run } = useSubmit();
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        run(
          () =>
            purchases.saveSupplier({
              id: saved?.id,
              name: String(form.get("name")),
              phone: String(form.get("phone")),
              note: String(form.get("note")),
              active: saved ? form.get("active") === "on" : true,
            }),
          "Supplier saved.",
          onDone,
        );
      }}
    >
      <Field label="Name" name="name" required maxLength={120} defaultValue={saved?.name} autoFocus />
      <Field label="Phone" name="phone" maxLength={40} defaultValue={saved?.phone ?? ""} />
      <Field label="Note" name="note" maxLength={255} defaultValue={saved?.note ?? ""} />
      {saved ? (
        <Checkbox name="active" defaultChecked={saved.active}>
          Still used
        </Checkbox>
      ) : null}
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" variant="primary" className="w-full" busy={busy}>
        Save
      </Button>
    </form>
  );
}

interface NewLine {
  product: Product;
  quantity: string;
  cost: string;
}

function NewOrderForm({ suppliers, onDone }: { suppliers: Supplier[]; onDone: () => void }) {
  const { busy, error, run } = useSubmit();
  const [lines, setLines] = useState<NewLine[]>([]);
  const update = (id: number, changes: Partial<NewLine>) =>
    setLines((all) => all.map((l) => (l.product.id === id ? { ...l, ...changes } : l)));
  const total = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.cost) || 0), 0);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        run(
          () =>
            purchases.create({
              supplierId: Number(form.get("supplier")),
              note: String(form.get("note")) || undefined,
              lines: lines.map((l) => ({
                productId: l.product.id,
                quantity: Number(l.quantity),
                unitCost: Number(l.cost),
              })),
            }),
          (order) => `Order #${order.id} saved. Receive it when it arrives.`,
          onDone,
        );
      }}
    >
      <SelectField label="Supplier" name="supplier" required>
        {suppliers
          .filter((s) => s.active)
          .map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
      </SelectField>
      <ProductPicker
        onPick={(product) =>
          setLines((all) =>
            all.some((l) => l.product.id === product.id) ? all : [...all, { product, quantity: "1", cost: "" }],
          )
        }
      />
      <ul className="space-y-2">
        {lines.map((line) => (
          <li key={line.product.id} className="flex flex-wrap items-end gap-3 rounded-xl border border-line p-3">
            <Text weight="semibold" className="min-w-40 flex-1 self-center">
              {line.product.name}
            </Text>
            <Field
              label="Units"
              type="number"
              min={1}
              step={1}
              required
              value={line.quantity}
              onChange={(event) => update(line.product.id, { quantity: event.target.value })}
              className="w-24"
            />
            <Field
              label="Cost each"
              type="number"
              min={0.01}
              step={0.01}
              required
              value={line.cost}
              onChange={(event) => update(line.product.id, { cost: event.target.value })}
              className="w-28"
            />
            <Button size="sm" variant="ghost" onClick={() => setLines((all) => all.filter((l) => l !== line))}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <Field label="Note" name="note" maxLength={255} />
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" variant="primary" className="w-full" busy={busy} disabled={lines.length === 0}>
        {`Save order for ${formatMoney(total)}`}
      </Button>
    </form>
  );
}

function OrderPanel({ id, onDone }: { id: number; onDone: () => void }) {
  const order = useResource(`purchase-${id}`, () => purchases.get(id));
  if (order.error) return <ErrorNote>{order.error}</ErrorNote>;
  return order.data ? <ReceiveForm order={order.data} onDone={onDone} /> : <Loading />;
}

function ReceiveForm({ order, onDone }: { order: PurchaseOrder; onDone: () => void }) {
  const { busy, error, run } = useSubmit();
  const open = order.status === "ORDERED" || order.status === "PARTLY_RECEIVED";
  const [arrived, setArrived] = useState<Record<number, string>>(() =>
    Object.fromEntries(order.items.map((i) => [i.id, String(i.quantity - i.received)])),
  );
  const [serials, setSerials] = useState<Record<number, string[]>>({});
  const lines = order.items
    .map((i) => ({ itemId: i.id, quantity: Number(arrived[i.id]) || 0, serials: serials[i.id] }))
    .filter((l) => l.quantity > 0);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => purchases.receive(order.id, lines), "Stock received.", onDone);
      }}
    >
      <Text tone="muted">
        {order.supplierName}, {formatDateTime(order.createdAt)}, {order.createdBy}
        {order.note ? `. ${order.note}` : ""}
      </Text>
      <ul className="space-y-2">
        {order.items.map((item) => {
          const left = item.quantity - item.received;
          return (
            <li key={item.id} className="space-y-2 rounded-xl border border-line p-3">
              <div className="flex items-end gap-3">
                <div className="flex-1 self-center">
                  <p className="font-semibold">{item.productName}</p>
                  <Text tone="muted" size="sm">
                    {item.received} of {item.quantity} received, {formatMoney(item.unitCost)} each
                  </Text>
                </div>
                {open && left > 0 ? (
                  <Field
                    label="Arrived now"
                    type="number"
                    min={0}
                    max={left}
                    step={1}
                    value={arrived[item.id]}
                    onChange={(event) => setArrived((all) => ({ ...all, [item.id]: event.target.value }))}
                    className="w-28"
                  />
                ) : null}
              </div>
              {open && left > 0 && item.tracksSerial ? (
                <SerialsField
                  value={serials[item.id] ?? []}
                  max={Number(arrived[item.id]) || 0}
                  onChange={(value) => setSerials((all) => ({ ...all, [item.id]: value }))}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      <ErrorNote>{error}</ErrorNote>
      {open ? (
        <div className="flex gap-2">
          <Button
            variant="danger"
            className="flex-1"
            busy={busy}
            onClick={() => {
              if (window.confirm("Stop waiting for the rest of this order? What already arrived stays in stock.")) {
                run(() => purchases.cancel(order.id), "Order cancelled.", onDone);
              }
            }}
          >
            Cancel order
          </Button>
          <Button type="submit" variant="primary" className="flex-1" busy={busy} disabled={lines.length === 0}>
            Receive stock
          </Button>
        </div>
      ) : null}
    </form>
  );
}

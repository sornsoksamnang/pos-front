"use client";

import { useState } from "react";
import { ProductPicker } from "@/components/product-picker";
import { SerialsField } from "@/components/serials-field";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Dialog,
  ErrorNote,
  Field,
  Page,
  PageHeader,
  SelectField,
  Table,
  Text,
} from "@/components/ui";
import { branches } from "@/lib/endpoints";
import type { Branch, Product } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useSubmit } from "@/lib/use-submit";

export function Branches() {
  const list = useResource("branches", branches.list);
  const [editing, setEditing] = useState<Branch | "new" | null>(null);
  const open = list.data?.filter((b) => b.active) ?? [];
  return (
    <Page>
      <PageHeader
        title="Branches"
        description="Each branch sells from its own stock. Choose where someone works under Staff."
      >
        <Button variant="primary" onClick={() => setEditing("new")}>
          Add branch
        </Button>
      </PageHeader>
      <ErrorNote>{list.error}</ErrorNote>
      <Table
        head={
          <>
            <th>Name</th>
            <th>Address</th>
            <th>Phone</th>
            <th>Status</th>
            <th className="sr-only">Actions</th>
          </>
        }
      >
        {list.data?.map((b) => (
          <tr key={b.id}>
            <td className="font-medium">{b.name}</td>
            <td className="text-muted">{b.address ?? "–"}</td>
            <td className="text-muted">{b.phone ?? "–"}</td>
            <td>
              {b.main ? (
                <Badge tone="go">Main</Badge>
              ) : b.active ? (
                <Badge>Open</Badge>
              ) : (
                <Badge tone="stop">Closed</Badge>
              )}
            </td>
            <td className="text-right">
              <Button size="sm" variant="ghost" onClick={() => setEditing(b)}>
                Edit
              </Button>
            </td>
          </tr>
        ))}
      </Table>
      {open.length > 1 ? (
        <Card title="Move stock" className="mt-6 max-w-3xl">
          <TransferForm branches={open} />
        </Card>
      ) : null}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add branch" : "Branch"}
      >
        {editing ? (
          <BranchForm
            saved={editing === "new" ? null : editing}
            onDone={() => {
              setEditing(null);
              list.reload();
            }}
          />
        ) : null}
      </Dialog>
    </Page>
  );
}

function BranchForm({ saved, onDone }: { saved: Branch | null; onDone: () => void }) {
  const { busy, error, run } = useSubmit();
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        run(
          () =>
            branches.save({
              id: saved?.id,
              name: String(form.get("name")),
              address: String(form.get("address")),
              phone: String(form.get("phone")),
              active: saved && !saved.main ? form.get("active") === "on" : true,
            }),
          "Branch saved.",
          onDone,
        );
      }}
    >
      <Field label="Name" name="name" required maxLength={100} defaultValue={saved?.name} autoFocus />
      <Field label="Address" name="address" maxLength={255} defaultValue={saved?.address ?? ""} />
      <Field label="Phone" name="phone" maxLength={40} defaultValue={saved?.phone ?? ""} />
      {saved && !saved.main ? (
        <Checkbox name="active" defaultChecked={saved.active}>
          Open
        </Checkbox>
      ) : null}
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" variant="primary" className="w-full" busy={busy}>
        Save
      </Button>
    </form>
  );
}

interface Line {
  product: Product;
  units: string;
  serials: string[];
}

function TransferForm({ branches: open }: { branches: Branch[] }) {
  const { busy, error, run } = useSubmit();
  const [from, setFrom] = useState(String(open[0].id));
  const [to, setTo] = useState(String(open[1].id));
  const [lines, setLines] = useState<Line[]>([]);
  const update = (id: number, changes: Partial<Line>) =>
    setLines((all) => all.map((l) => (l.product.id === id ? { ...l, ...changes } : l)));

  return (
    <form
      className="space-y-4 px-5 pb-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () =>
            branches.transfer({
              fromBranchId: Number(from),
              toBranchId: Number(to),
              lines: lines.map((l) => ({ productId: l.product.id, numberOfUnit: Number(l.units), serials: l.serials })),
            }),
          "Stock moved.",
          () => setLines([]),
        );
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="From" value={from} onChange={(event) => setFrom(event.target.value)}>
          {open.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="To" value={to} onChange={(event) => setTo(event.target.value)}>
          {open.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </SelectField>
      </div>
      <ProductPicker
        onPick={(product) =>
          setLines((all) =>
            all.some((l) => l.product.id === product.id) ? all : [...all, { product, units: "1", serials: [] }],
          )
        }
      />
      <ul className="space-y-3">
        {lines.map((line) => (
          <li key={line.product.id} className="space-y-2 rounded-xl border border-line p-3">
            <div className="flex items-end gap-3">
              <Text weight="semibold" className="flex-1 self-center">
                {line.product.name}
              </Text>
              <Field
                label="Units"
                type="number"
                min={1}
                step={1}
                required
                value={line.units}
                onChange={(event) => update(line.product.id, { units: event.target.value })}
                className="w-24"
              />
              <Button size="sm" variant="ghost" onClick={() => setLines((all) => all.filter((l) => l !== line))}>
                Remove
              </Button>
            </div>
            {line.product.tracksSerial ? (
              <SerialsField
                value={line.serials}
                max={Number(line.units) || 0}
                onChange={(serials) => update(line.product.id, { serials })}
              />
            ) : null}
          </li>
        ))}
      </ul>
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" variant="primary" busy={busy} disabled={lines.length === 0 || from === to}>
        Move stock
      </Button>
    </form>
  );
}

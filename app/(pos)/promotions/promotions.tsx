"use client";

import { useState } from "react";
import { ProductPicker } from "@/components/product-picker";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  EmptyRow,
  ErrorNote,
  Field,
  Page,
  PageHeader,
  SelectField,
  Table,
  Text,
} from "@/components/ui";
import { catalog, promotions } from "@/lib/endpoints";
import { daysAgo, formatDay } from "@/lib/format";
import type { Promotion } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useSubmit } from "@/lib/use-submit";

function state(p: Promotion) {
  const today = daysAgo(0);
  if (!p.active) return { label: "Off", tone: "neutral" as const };
  if (p.endsOn < today) return { label: "Ended", tone: "neutral" as const };
  if (p.startsOn > today) return { label: "Planned", tone: "warn" as const };
  return { label: "Running", tone: "go" as const };
}

export function Promotions() {
  const list = useResource("promotions", promotions.list);
  const [editing, setEditing] = useState<Promotion | "new" | null>(null);
  return (
    <Page>
      <PageHeader
        title="Promotions"
        description="A percent off for some days, at the register and in the online shop. If several fit a product, the biggest counts."
      >
        <Button variant="primary" onClick={() => setEditing("new")}>
          New promotion
        </Button>
      </PageHeader>
      <ErrorNote>{list.error}</ErrorNote>
      <Table
        head={
          <>
            <th>Name</th>
            <th>On</th>
            <th className="text-right">Off</th>
            <th>Date</th>
            <th>Status</th>
            <th className="sr-only">Actions</th>
          </>
        }
      >
        {list.data?.map((p) => (
          <tr key={p.id}>
            <td className="font-medium">{p.name}</td>
            <td>{p.productName ?? p.brandName ?? "Everything"}</td>
            <td className="text-right font-semibold">{p.percent}%</td>
            <td className="text-muted">
              {formatDay(p.startsOn)} – {formatDay(p.endsOn)}
            </td>
            <td>
              <Badge tone={state(p).tone}>{state(p).label}</Badge>
            </td>
            <td className="text-right">
              <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>
                Edit
              </Button>
            </td>
          </tr>
        ))}
        {list.data?.length === 0 ? <EmptyRow colSpan={6}>No promotions yet.</EmptyRow> : null}
      </Table>
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New promotion" : "Promotion"}
      >
        {editing ? (
          <PromotionForm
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

function PromotionForm({ saved, onDone }: { saved: Promotion | null; onDone: () => void }) {
  const { busy, error, setError, run } = useSubmit();
  const brands = useResource("brands", () => catalog.brands());
  const [scope, setScope] = useState(saved?.productId ? "product" : saved?.brandId ? "brand" : "all");
  const [brandId, setBrandId] = useState(saved?.brandId ? String(saved.brandId) : "");
  const [product, setProduct] = useState(
    saved?.productId ? { id: saved.productId, name: saved.productName ?? "" } : null,
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (scope === "product" && !product) {
          setError("Choose the product.");
          return;
        }
        const form = new FormData(event.currentTarget);
        run(
          () =>
            promotions.save({
              id: saved?.id,
              name: String(form.get("name")),
              percent: Number(form.get("percent")),
              brandId: scope === "brand" ? Number(brandId) : null,
              productId: scope === "product" ? product!.id : null,
              startsOn: String(form.get("from")),
              endsOn: String(form.get("to")),
              active: form.get("active") === "on",
            }),
          "Promotion saved.",
          onDone,
        );
      }}
    >
      <Field
        label="Name"
        name="name"
        required
        maxLength={100}
        defaultValue={saved?.name}
        hint="Printed on the receipt."
        autoFocus
      />
      <div className="grid grid-cols-3 gap-3">
        <Field
          label="Percent off"
          name="percent"
          type="number"
          min={0.01}
          max={99}
          step={0.01}
          required
          defaultValue={saved?.percent}
        />
        <Field label="From" name="from" type="date" required defaultValue={saved?.startsOn ?? daysAgo(0)} />
        <Field label="To" name="to" type="date" required defaultValue={saved?.endsOn ?? daysAgo(-6)} />
      </div>
      <SelectField label="On" value={scope} onChange={(event) => setScope(event.target.value)}>
        <option value="all">Everything</option>
        <option value="brand">One brand</option>
        <option value="product">One product</option>
      </SelectField>
      {scope === "brand" ? (
        <SelectField label="Brand" required value={brandId} onChange={(event) => setBrandId(event.target.value)}>
          <option value="">Choose…</option>
          {brands.data?.list.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </SelectField>
      ) : null}
      {scope === "product" ? (
        <>
          {product ? <Text weight="semibold">{product.name}</Text> : null}
          <ProductPicker label={product ? "Choose another" : "Product"} onPick={setProduct} />
        </>
      ) : null}
      <Checkbox name="active" defaultChecked={saved?.active ?? true}>
        Turned on
      </Checkbox>
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" variant="primary" className="w-full" busy={busy}>
        Save
      </Button>
    </form>
  );
}

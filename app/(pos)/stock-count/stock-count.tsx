"use client";

import { useState } from "react";
import { ProductPicker } from "@/components/product-picker";
import { SerialsField } from "@/components/serials-field";
import { Badge, Button, Card, EmptyRow, ErrorNote, Field, Input, Page, PageHeader, Table, Text } from "@/components/ui";
import { branches, products } from "@/lib/endpoints";
import type { Product, StockCountResult } from "@/lib/types";
import { useSubmit } from "@/lib/use-submit";

interface Line {
  product: Product;
  counted: string;
  serials: string[];
}

export function StockCount() {
  const { busy, error, setError, run } = useSubmit();
  const [lines, setLines] = useState<Line[]>([]);
  const [note, setNote] = useState("");
  const [results, setResults] = useState<StockCountResult[] | null>(null);

  function add(list: Product[]) {
    setResults(null);
    setLines((all) => [
      ...all,
      ...list
        .filter((p) => !all.some((l) => l.product.id === p.id))
        .map((product) => ({ product, counted: "", serials: [] })),
    ]);
  }

  async function addAll() {
    const found: Product[] = [];
    try {
      for (let page = 1; page <= 5; page++) {
        const result = await products.search({ inStock: true, page, limit: 100 });
        found.push(...result.list);
        if (result.pagination.last) break;
      }
      add(found.slice(0, 500 - lines.length));
    } catch {
      setError("The products couldn't be loaded. Try again.");
    }
  }

  const update = (id: number, changes: Partial<Line>) =>
    setLines((all) => all.map((l) => (l.product.id === id ? { ...l, ...changes } : l)));
  const counted = lines.filter((l) => l.counted !== "");

  return (
    <Page width="form">
      <PageHeader
        title="Stock count"
        description="Count the shelf in your branch. Where it differs, the stock is corrected."
      >
        <Button onClick={addAll}>Add everything in stock</Button>
      </PageHeader>
      {results ? (
        <Card title="Count saved" className="mb-5">
          <div className="px-5 pb-5 text-sm">
            {results.every((r) => r.difference === 0) ? <Text tone="go">Everything matched.</Text> : null}
            {results
              .filter((r) => r.difference !== 0)
              .map((r) => (
                <p key={r.productId} className="flex justify-between py-1">
                  <span>{r.productName}</span>
                  <Badge tone={r.difference < 0 ? "stop" : "warn"}>
                    {`${r.expected} → ${r.counted} (${r.difference > 0 ? "+" : ""}${r.difference})`}
                  </Badge>
                </p>
              ))}
          </div>
        </Card>
      ) : null}
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            async () =>
              setResults(
                await branches.count(
                  counted.map((l) => ({ productId: l.product.id, counted: Number(l.counted), serials: l.serials })),
                  note || undefined,
                ),
              ),
            "Count saved.",
            () => setLines((all) => all.filter((l) => l.counted === "")),
          );
        }}
      >
        <ProductPicker onPick={(product) => add([product])} />
        <Table
          head={
            <>
              <th>Product</th>
              <th className="text-right">In stock</th>
              <th className="w-28">Counted</th>
            </>
          }
        >
          {lines.map((line) => (
            <tr key={line.product.id}>
              <td className="font-medium">
                {line.product.name}
                {line.product.tracksSerial &&
                line.counted !== "" &&
                Number(line.counted) !== line.product.branchUnit ? (
                  <div className="mt-2">
                    <SerialsField
                      label={
                        Number(line.counted) < line.product.branchUnit ? "IMEI of missing units" : "IMEI of extra units"
                      }
                      value={line.serials}
                      max={Math.abs(Number(line.counted) - line.product.branchUnit)}
                      onChange={(serials) => update(line.product.id, { serials })}
                    />
                  </div>
                ) : null}
              </td>
              <td className="text-right">{line.product.branchUnit}</td>
              <td>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  aria-label={`Counted ${line.product.name}`}
                  value={line.counted}
                  onChange={(event) => update(line.product.id, { counted: event.target.value, serials: [] })}
                />
              </td>
            </tr>
          ))}
          {lines.length === 0 ? <EmptyRow colSpan={3}>Scan or add the products you count.</EmptyRow> : null}
        </Table>
        <Field label="Note" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" variant="primary" busy={busy} disabled={counted.length === 0}>
          Save count
        </Button>
        <Text tone="muted" size="sm">
          Don&apos;t sell the products while you count them. Empty rows are left alone.
        </Text>
      </form>
    </Page>
  );
}

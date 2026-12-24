"use client";

import { useState } from "react";
import { products } from "@/lib/endpoints";
import type { Product } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { useResource } from "@/lib/use-resource";
import { ProductThumb } from "./product-thumb";
import { ErrorNote, Field, Text } from "./ui";

/** Search for a product and pick it; the box empties, ready for the next one. */
export function ProductPicker({ label = "Add a product", onPick }: { label?: string; onPick: (p: Product) => void }) {
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim());
  const results = useResource(search ? `pick-${search}` : null, () => products.search({ q: search, limit: 6 }));

  function pick(product: Product) {
    onPick(product);
    setQuery("");
  }

  return (
    <div>
      <Field
        label={label}
        type="search"
        placeholder="Search by name or scan a barcode"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={async (event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          const typed = query.trim();
          const match = await products.byBarcode(typed).catch(() => null);
          if (match) pick(match);
        }}
      />
      <ErrorNote>{results.error}</ErrorNote>
      {query.trim() && results.data ? (
        <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
          {results.data.list.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                onClick={() => pick(product)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-page"
              >
                <ProductThumb product={product} size="sm" />
                <span className="flex-1 font-medium">{product.name}</span>
                <Text as="span" tone="muted">
                  {product.branchUnit} here
                </Text>
              </button>
            </li>
          ))}
          {results.data.list.length === 0 ? <li className="px-3 py-3 text-sm text-muted">No match.</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

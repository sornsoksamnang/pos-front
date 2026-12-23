"use client";

import { useState } from "react";
import { CustomerForm } from "@/components/customer-form";
import { PlusIcon, SearchIcon } from "@/components/icons";
import { Dialog, ErrorNote, Input, Spinner, Text } from "@/components/ui";
import { customers } from "@/lib/endpoints";
import { formatMoney } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { useResource } from "@/lib/use-resource";

/** Find a customer by name or phone, or add them without leaving the sale. */
export function CustomerPicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (customer: Customer) => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Customer">
      {open ? <Picker onPick={onPick} onClose={onClose} /> : null}
    </Dialog>
  );
}

function Picker({ onPick, onClose }: { onPick: (customer: Customer) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const search = useDebounced(query.trim(), 200);
  const results = useResource(`pick|${search}`, () => customers.search(search, 1, 6));

  if (adding) {
    return <CustomerForm initialName={query} onSaved={onPick} onCancel={() => setAdding(false)} />;
  }

  const list = results.data?.list ?? [];
  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">Name or phone</span>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted" />
        <Input
          type="search"
          autoFocus
          placeholder="Name or phone"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="pl-10"
        />
      </label>
      <ErrorNote>{results.error}</ErrorNote>
      <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line">
        {list.map((customer) => (
          <li key={customer.id}>
            <button
              type="button"
              onClick={() => onPick(customer)}
              className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-page"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold">{customer.name}</span>
                <Text as="span" tone="muted" size="sm" className="block">
                  {customer.phone ?? "No phone"}
                </Text>
              </span>
              <Text as="span" tone="muted" size="sm" className="shrink-0 text-right">
                {customer.visits} {customer.visits === 1 ? "visit" : "visits"}
                <span className="block">{formatMoney(customer.totalSpent)}</span>
              </Text>
            </button>
          </li>
        ))}
        {results.loading && !results.data ? (
          <li className="grid place-items-center py-6">
            <Spinner />
          </li>
        ) : null}
        {results.data && list.length === 0 ? (
          <li className="px-3.5 py-4 text-sm text-muted">
            {search ? `No one matches “${search}”.` : "No customers yet."}
          </li>
        ) : null}
      </ul>
      <div className="flex justify-between gap-2">
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-strong hover:underline"
        >
          <PlusIcon className="size-4" />
          {search ? `Add “${search}” as a new customer` : "Add a new customer"}
        </button>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-muted hover:text-ink">
          Skip
        </button>
      </div>
    </div>
  );
}

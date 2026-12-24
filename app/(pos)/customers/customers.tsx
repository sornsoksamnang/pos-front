"use client";

import { useState } from "react";
import { CustomerForm } from "@/components/customer-form";
import { SaleStatusBadge } from "@/components/receipt";
import { SaleDialog } from "@/components/sale-dialog";
import { useSession } from "@/components/session-provider";
import { useToast } from "@/components/toast";
import {
  Button,
  Dialog,
  EmptyRow,
  ErrorNote,
  Page,
  PageHeader,
  Pager,
  SearchField,
  Spinner,
  Stat,
  Table,
  Text,
} from "@/components/ui";
import { customers } from "@/lib/endpoints";
import { formatDateTime, formatDay, formatMoney } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { useResource } from "@/lib/use-resource";

export function Customers() {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const search = useDebounced(query.trim(), 250);

  const list = useResource(`${search}|${page}`, () => customers.search(search, page));
  const rows = list.data?.list ?? [];
  const pagination = list.data?.pagination;

  return (
    <Page>
      <PageHeader title="Customers" description="Who buys from you, how often and how much.">
        <Button variant="primary" onClick={() => setAdding(true)}>
          Add customer
        </Button>
      </PageHeader>

      <SearchField
        label="Search customers"
        placeholder="Name or phone"
        value={query}
        onChange={(value) => {
          setQuery(value);
          setPage(1);
        }}
        className="mb-4 max-w-md"
      />

      <ErrorNote>{list.error}</ErrorNote>

      <Table
        head={
          <>
            <th>Name</th>
            <th>Phone</th>
            <th className="text-right">Visits</th>
            <th className="text-right">Spent</th>
            <th className="text-right">Points</th>
            <th className="hidden md:table-cell">Last visit</th>
          </>
        }
      >
        {rows.map((customer) => (
          <tr key={customer.id} onClick={() => setOpenId(customer.id)} className="cursor-pointer hover:bg-page/70">
            <td className="font-semibold">{customer.name}</td>
            <td className="text-muted">{customer.phone ?? "–"}</td>
            <td className="text-right tabular-nums">{customer.visits}</td>
            <td className="text-right font-semibold tabular-nums">{formatMoney(customer.totalSpent)}</td>
            <td className="text-right tabular-nums">{customer.points}</td>
            <td className="hidden text-muted md:table-cell">
              {customer.lastVisit ? formatDateTime(customer.lastVisit) : "Not yet"}
            </td>
          </tr>
        ))}
        {list.data && rows.length === 0 ? (
          <EmptyRow colSpan={6}>
            {search ? `No customer matches “${search}”.` : "No customers yet. Add one here or from the register."}
          </EmptyRow>
        ) : null}
        {!list.data && list.loading ? (
          <EmptyRow colSpan={6}>
            <Spinner />
          </EmptyRow>
        ) : null}
      </Table>

      {pagination ? (
        <div className="flex items-center justify-between">
          <Text tone="muted" size="sm" className="mt-4">
            {pagination.totalElements} {pagination.totalElements === 1 ? "customer" : "customers"}
          </Text>
          <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} />
        </div>
      ) : null}

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add customer">
        <CustomerForm
          initialName={query}
          onCancel={() => setAdding(false)}
          onSaved={(customer) => {
            toast(`${customer.name} added.`);
            setAdding(false);
            list.reload();
          }}
        />
      </Dialog>

      <Dialog open={openId !== null} onClose={() => setOpenId(null)} title="Customer" variant="sheet">
        {openId !== null ? <CustomerDetail key={openId} customerId={openId} onChanged={list.reload} /> : null}
      </Dialog>
    </Page>
  );
}

function CustomerDetail({ customerId, onChanged }: { customerId: number; onChanged: () => void }) {
  const { isAdmin } = useSession();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [openSaleId, setOpenSaleId] = useState<number | null>(null);
  const customer = useResource(`customer-${customerId}`, () => customers.get(customerId));
  const history = useResource(`customer-${customerId}-sales-${page}`, () => customers.sales(customerId, page));

  if (!customer.data) {
    return customer.error ? <ErrorNote>{customer.error}</ErrorNote> : <Spinner />;
  }
  const c: Customer = customer.data;

  if (editing) {
    return (
      <CustomerForm
        customer={c}
        onCancel={() => setEditing(false)}
        onSaved={(saved) => {
          toast(`${saved.name} saved.`);
          setEditing(false);
          customer.reload();
          onChanged();
        }}
      />
    );
  }

  const rows = history.data?.list ?? [];
  const pagination = history.data?.pagination;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
      <div>
        <p className="text-2xl font-bold">{c.name}</p>
        <Text tone="muted">
          {c.phone ?? "No phone"}, customer since {formatDay(c.createdAt.slice(0, 10))}
        </Text>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <Stat label="Spent" value={formatMoney(c.totalSpent)} />
        <Stat label="Visits" value={c.visits} />
        <Stat label="Points" value={c.points} />
      </dl>

      {isAdmin ? (
        <Button onClick={() => setEditing(true)} className="self-start">
          Edit details
        </Button>
      ) : null}

      <section>
        <h3 className="mb-2 font-semibold">Purchases</h3>
        <ErrorNote>{history.error}</ErrorNote>
        {rows.length === 0 && history.data ? (
          <Text tone="muted" size="sm">
            {isAdmin ? "No purchases yet." : "No purchases that you rang up."}
          </Text>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {rows.map((sale) => (
              <li key={sale.saleId}>
                <button
                  type="button"
                  onClick={() => setOpenSaleId(sale.saleId)}
                  className="flex w-full items-center gap-3 px-3.5 py-3 text-left hover:bg-page"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      #{sale.saleId}{" "}
                      <Text as="span" tone="muted" weight="normal">
                        {formatDateTime(sale.saleDate)}, {sale.itemCount} {sale.itemCount === 1 ? "item" : "items"}
                      </Text>
                    </span>
                    <SaleStatusBadge status={sale.status} />
                  </span>
                  <span className="font-semibold tabular-nums">{formatMoney(sale.totalAmount)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {pagination && pagination.totalPages > 1 ? (
          <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} />
        ) : null}
      </section>

      <SaleDialog
        saleId={openSaleId}
        onClose={() => setOpenSaleId(null)}
        onChanged={() => {
          history.reload();
          customer.reload();
          onChanged();
        }}
      />
    </div>
  );
}

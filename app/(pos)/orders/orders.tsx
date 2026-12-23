"use client";

import { useEffect, useState } from "react";
import { SaleDialog } from "@/components/sale-dialog";
import { useToast } from "@/components/toast";
import { Badge, cx, Dialog, EmptyRow, ErrorNote, Page, PageHeader, Pager, Spinner, Table, Text } from "@/components/ui";
import { orders } from "@/lib/endpoints";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { OrderDetail } from "./order-detail";

const tabs: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: "open", label: "To do", statuses: ["PENDING", "CONFIRMED", "READY"] },
  { key: "done", label: "Collected", statuses: ["COMPLETED"] },
  { key: "cancelled", label: "Cancelled", statuses: ["CANCELLED"] },
];

export const orderStatusLabel: Record<OrderStatus, string> = {
  PENDING: "New",
  CONFIRMED: "Confirmed",
  READY: "Ready to collect",
  COMPLETED: "Collected",
  CANCELLED: "Cancelled",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const tone = status === "PENDING" ? "stop" : status === "READY" || status === "COMPLETED" ? "go" : "neutral";
  return <Badge tone={status === "CONFIRMED" ? "warn" : tone}>{orderStatusLabel[status]}</Badge>;
}

export function Orders() {
  const toast = useToast();
  const [tab, setTab] = useState(tabs[0]);
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [openId, setOpenId] = useState<number | null>(null);
  const [receiptSaleId, setReceiptSaleId] = useState<number | null>(null);

  // New orders can arrive at any time; look again every 30 seconds.
  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const list = useResource(`orders|${tab.key}|${page}|${tick}`, () => orders.list(tab.statuses, page));
  const counts = useResource(`orders-counts|${tick}`, orders.counts);
  const rows = list.data?.list ?? [];
  const pagination = list.data?.pagination;

  function refresh() {
    setTick((t) => t + 1);
  }

  const countFor = (statuses: OrderStatus[]) =>
    counts.data ? statuses.reduce((sum, s) => sum + (counts.data?.[s] ?? 0), 0) : null;

  return (
    <Page>
      <PageHeader
        title="Online orders"
        description="Orders from the online shop. Call to confirm, set them aside, and ring them up when the customer comes in."
      >
        <a
          href="/shop"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center rounded-[10px] border border-line bg-surface px-4 text-sm font-semibold hover:border-line-strong"
        >
          Open the shop
        </a>
      </PageHeader>

      <div
        role="tablist"
        aria-label="Order status"
        className="mb-4 flex gap-1 rounded-xl bg-surface p-1 shadow-card sm:inline-flex"
      >
        {tabs.map((t) => {
          const count = t.key === "open" ? countFor(t.statuses) : null;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab.key === t.key}
              onClick={() => {
                setTab(t);
                setPage(1);
              }}
              className={cx(
                "flex flex-1 items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold sm:flex-none",
                tab.key === t.key ? "bg-brand-soft text-brand-strong" : "text-muted hover:text-ink",
              )}
            >
              {t.label}
              {count ? <span className="tabular-nums">{count}</span> : null}
            </button>
          );
        })}
      </div>

      <ErrorNote>{list.error}</ErrorNote>

      <Table
        head={
          <>
            <th>Order</th>
            <th>Customer</th>
            <th className="hidden sm:table-cell">Placed</th>
            <th className="text-right">Items</th>
            <th className="text-right">Subtotal</th>
            <th>Status</th>
          </>
        }
      >
        {rows.map((order) => (
          <tr key={order.id} onClick={() => setOpenId(order.id)} className="cursor-pointer hover:bg-page/70">
            <td className="font-semibold tracking-wide tabular-nums">{order.code}</td>
            <td>
              <span className="block font-semibold">{order.customerName}</span>
              <Text as="span" tone="muted" size="sm">
                {order.phone}
              </Text>
            </td>
            <td className="hidden text-muted sm:table-cell">{formatDateTime(order.createdAt)}</td>
            <td className="text-right tabular-nums">{order.units}</td>
            <td className="text-right font-semibold tabular-nums">{formatMoney(order.subtotal)}</td>
            <td>
              <span className="flex flex-wrap gap-1">
                <OrderStatusBadge status={order.status} />
                {order.paidAt ? <Badge tone="go">Paid · KHQR</Badge> : null}
              </span>
            </td>
          </tr>
        ))}
        {list.data && rows.length === 0 ? (
          <EmptyRow colSpan={6}>
            {tab.key === "open"
              ? "Nothing to do. New orders from the shop show up here."
              : tab.key === "done"
                ? "No collected orders yet."
                : "No cancelled orders."}
          </EmptyRow>
        ) : null}
        {!list.data && list.loading ? (
          <EmptyRow colSpan={6}>
            <Spinner />
          </EmptyRow>
        ) : null}
      </Table>

      {pagination ? <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} /> : null}

      <Dialog open={openId !== null} onClose={() => setOpenId(null)} title="Online order" variant="sheet">
        {openId !== null ? (
          <OrderDetail
            key={openId}
            orderId={openId}
            onChanged={refresh}
            onCompleted={(receipt) => {
              toast(`Order rung up as sale #${receipt.saleId}.`);
              setOpenId(null);
              setReceiptSaleId(receipt.saleId);
              refresh();
            }}
            onShowReceipt={(saleId) => {
              setOpenId(null);
              setReceiptSaleId(saleId);
            }}
          />
        ) : null}
      </Dialog>

      <SaleDialog saleId={receiptSaleId} onClose={() => setReceiptSaleId(null)} onChanged={refresh} />
    </Page>
  );
}

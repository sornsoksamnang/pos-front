"use client";

import { useState } from "react";
import { DateRangePicker, todayRange } from "@/components/date-range";
import { DownloadIcon } from "@/components/icons";
import { SaleStatusBadge } from "@/components/receipt";
import { SaleDialog } from "@/components/sale-dialog";
import { useSession } from "@/components/session-provider";
import { useToast } from "@/components/toast";
import { Badge, Button, EmptyRow, ErrorNote, Page, PageHeader, Pager, Spinner, Table, Text } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { exports, sales, users, type DateRange } from "@/lib/endpoints";
import { formatDateTime, formatMoney, paymentLabel } from "@/lib/format";
import { useResource } from "@/lib/use-resource";

export function SalesHistory() {
  const { isAdmin } = useSession();
  const [range, setRange] = useState<DateRange>(todayRange);
  const [page, setPage] = useState(1);
  const [openSaleId, setOpenSaleId] = useState<number | null>(null);
  const [cashierId, setCashierId] = useState("");

  const history = useResource(`${range.from}|${range.to}|${page}|${cashierId}`, () =>
    sales.list(range, page, cashierId ? Number(cashierId) : undefined),
  );
  const staff = useResource(isAdmin ? "users" : null, () => users.list());
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  async function exportCsv(kind: "sales" | "items") {
    setExporting(true);
    try {
      await (kind === "sales" ? exports.sales(range) : exports.saleItems(range));
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setExporting(false);
    }
  }

  const rows = history.data?.list ?? [];
  const pagination = history.data?.pagination;

  return (
    <Page>
      <PageHeader
        title="Sales"
        description={
          isAdmin
            ? "Every sale, newest first. Open one to see or reprint the receipt."
            : "The sales you rang up. Open one to see or reprint the receipt."
        }
      >
        {isAdmin ? (
          <select
            aria-label="Cashier"
            value={cashierId}
            onChange={(event) => {
              setCashierId(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-[10px] border border-line-strong bg-surface px-2.5 text-sm font-medium shadow-card"
          >
            <option value="">All cashiers</option>
            {(staff.data ?? []).map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName || user.username}
              </option>
            ))}
          </select>
        ) : null}
        <DateRangePicker
          value={range}
          onChange={(next) => {
            setRange(next);
            setPage(1);
          }}
        />
        {isAdmin ? (
          <>
            <Button
              onClick={() => exportCsv("sales")}
              busy={exporting}
              title="One row per sale, for Excel or Google Sheets"
            >
              <DownloadIcon className="size-[18px]" />
              Sales CSV
            </Button>
            <Button onClick={() => exportCsv("items")} busy={exporting} title="One row per item sold">
              Items CSV
            </Button>
          </>
        ) : null}
      </PageHeader>

      <ErrorNote>{history.error}</ErrorNote>

      <Table
        head={
          <>
            <th>Receipt</th>
            <th>Time</th>
            <th>Cashier</th>
            <th className="hidden md:table-cell">Customer</th>
            <th className="text-right">Items</th>
            <th>Payment</th>
            <th className="text-right">Total</th>
          </>
        }
      >
        {rows.map((sale) => (
          <tr key={sale.saleId} onClick={() => setOpenSaleId(sale.saleId)} className="cursor-pointer hover:bg-page/70">
            <td>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setOpenSaleId(sale.saleId);
                }}
                className="font-semibold text-brand-strong hover:underline"
              >
                #{sale.saleId}
              </button>
            </td>
            <td className="text-muted">{formatDateTime(sale.saleDate)}</td>
            <td>{sale.cashierName ?? "–"}</td>
            <td className="hidden md:table-cell">
              {sale.customerName ?? (
                <Text as="span" tone="muted">
                  –
                </Text>
              )}
            </td>
            <td className="text-right">{sale.itemCount}</td>
            <td>
              <span className="flex flex-wrap gap-1">
                <Badge>{paymentLabel[sale.paymentMethod]}</Badge>
                <SaleStatusBadge status={sale.status} />
              </span>
            </td>
            <td className="text-right font-semibold">
              <span className={sale.status === "VOIDED" ? "text-muted line-through" : undefined}>
                {formatMoney(sale.totalAmount)}
              </span>
              {sale.refundedAmount > 0 && sale.status !== "VOIDED" ? (
                <Text as="span" tone="stop" size="xs" weight="medium" className="block">
                  −{formatMoney(sale.refundedAmount)} back
                </Text>
              ) : null}
            </td>
          </tr>
        ))}
        {history.data && rows.length === 0 ? <EmptyRow colSpan={7}>No sales in this period.</EmptyRow> : null}
        {!history.data && history.loading ? (
          <EmptyRow colSpan={7}>
            <Spinner />
          </EmptyRow>
        ) : null}
      </Table>

      {pagination ? (
        <div className="flex items-center justify-between">
          <Text tone="muted" size="sm" className="mt-4">
            {pagination.totalElements} {pagination.totalElements === 1 ? "sale" : "sales"}
          </Text>
          <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} />
        </div>
      ) : null}

      <SaleDialog saleId={openSaleId} onClose={() => setOpenSaleId(null)} onChanged={history.reload} />
    </Page>
  );
}

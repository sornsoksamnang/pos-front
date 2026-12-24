"use client";

import { ProductThumb } from "@/components/product-thumb";
import { useState } from "react";
import { DateRangePicker } from "@/components/date-range";
import { DownloadIcon } from "@/components/icons";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  Card,
  EmptyRow,
  ErrorNote,
  Notice,
  Page,
  PageHeader,
  StatCard,
  Table,
  Text,
  TextLink,
} from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { exports, reports, type DateRange } from "@/lib/endpoints";
import { daysAgo, formatMoney, paymentLabel, payMethods, roundMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { PaymentMethod, SalesSummary } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { DailyRevenueChart } from "@/components/daily-revenue-chart";

const TOP_OPTIONS = [5, 10, 20, 50];
const THRESHOLD_OPTIONS = [0, 2, 5, 10, 20];

export function Reports() {
  const [range, setRange] = useState<DateRange>(() => ({
    from: daysAgo(6),
    to: daysAgo(0),
  }));
  const [topLimit, setTopLimit] = useState(10);
  const [threshold, setThreshold] = useState(5);
  const key = `${range.from}|${range.to}`;

  const summary = useResource(key, () => reports.summary(range));
  const daily = useResource(key, () => reports.daily(range));
  const top = useResource(`${key}|${topLimit}`, () => reports.topProducts(range, topLimit));
  const staff = useResource(key, () => reports.staff(range));
  const lowStock = useResource(`low-${threshold}`, () => reports.lowStock(threshold));

  const s = summary.data;

  return (
    <Page>
      <PageHeader title="Reports" description="Takings, profit and stock for the days you pick.">
        <DateRangePicker value={range} onChange={setRange} />
        <ExportButton label="Sales CSV" run={() => exports.sales(range)} />
        <ExportButton label="Items CSV" run={() => exports.saleItems(range)} />
      </PageHeader>

      <ErrorNote>{summary.error || daily.error || top.error || staff.error || lowStock.error}</ErrorNote>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Revenue"
          value={s ? formatMoney(s.revenue) : null}
          note={s && s.discounts > 0 ? `after ${formatMoney(s.discounts)} in discounts` : undefined}
          highlight
        />
        <StatCard
          label="Sales"
          value={s ? String(s.numberOfSales) : null}
          note={s ? `${s.unitsSold} units sold` : undefined}
        />
        <StatCard label="Average sale" value={s ? formatMoney(s.averageSale) : null} />
        <StatCard
          label="Gross profit"
          value={s ? formatMoney(s.grossProfit) : null}
          note={s ? profitNote(s) : undefined}
          warn={Boolean(s && s.unitsWithoutCost > 0)}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Revenue by day">
          <div className="px-5 pb-5">
            {daily.data ? (
              daily.data.length > 0 && range.from !== range.to ? (
                <DailyRevenueChart rows={daily.data} from={range.from} to={range.to} />
              ) : daily.data.length === 0 ? (
                <Text tone="muted" className="py-10 text-center">
                  No sales in this period.
                </Text>
              ) : (
                <Text tone="muted" className="py-10 text-center">
                  Pick more than one day to see the trend.
                </Text>
              )
            ) : null}
          </div>
        </Card>

        <div className="space-y-6">
          <Card title="Where the money went">{s ? <ProfitBreakdown summary={s} /> : null}</Card>
          <Card title="How customers paid">
            <div className="px-5 pb-5">{s ? <PaymentSplit summary={s} /> : null}</div>
          </Card>
        </div>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 font-semibold">{t("Sales by staff")}</h2>
        <Table
          head={
            <>
              <th>Name</th>
              <th>Branch</th>
              <th className="text-right">Sales</th>
              <th className="text-right">Total</th>
            </>
          }
        >
          {(staff.data ?? []).map((row) => (
            <tr key={`${row.branchName}-${row.cashierName}`}>
              <td className="font-medium">{row.cashierName ?? "Unknown"}</td>
              <td className="text-muted">{row.branchName}</td>
              <td className="text-right">{row.numberOfSales}</td>
              <td className="text-right font-semibold">{formatMoney(row.salesTotal)}</td>
            </tr>
          ))}
          {staff.data?.length === 0 ? <EmptyRow colSpan={4}>No sales in this period.</EmptyRow> : null}
        </Table>
        <Text tone="muted" size="sm" className="mt-2">
          Before refunds. Voided sales are left out.
        </Text>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-semibold">Best sellers</h2>
            <InlineSelect
              label="Show top"
              value={topLimit}
              options={TOP_OPTIONS.map((n) => ({
                value: n,
                label: `Top ${n}`,
              }))}
              onChange={setTopLimit}
            />
          </div>
          <Table
            head={
              <>
                <th className="w-10">#</th>
                <th>Product</th>
                <th className="text-right">Units</th>
                <th className="text-right">Sales</th>
              </>
            }
          >
            {(top.data ?? []).map((row, index) => (
              <tr key={row.productId}>
                <td className="text-muted">{index + 1}</td>
                <td className="font-medium">
                  <span className="flex items-center gap-3">
                    <ProductThumb
                      product={{
                        name: row.productName,
                        imagePath: row.imagePath,
                      }}
                      size="sm"
                    />
                    {row.productName}
                  </span>
                </td>
                <td className="text-right">{row.unitsSold}</td>
                <td className="text-right font-semibold">{formatMoney(row.salesAmount)}</td>
              </tr>
            ))}
            {top.data?.length === 0 ? <EmptyRow colSpan={4}>Nothing sold in this period.</EmptyRow> : null}
          </Table>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-semibold">Running low</h2>
            <InlineSelect
              label="Stock level"
              value={threshold}
              options={THRESHOLD_OPTIONS.map((n) => ({
                value: n,
                label: n === 0 ? "Sold out only" : `${n} or fewer left`,
              }))}
              onChange={setThreshold}
            />
          </div>
          <Table
            head={
              <>
                <th>Product</th>
                <th className="text-right">Price</th>
                <th className="text-right">Left</th>
              </>
            }
          >
            {(lowStock.data ?? []).map((row) => (
              <tr key={row.productId}>
                <td className="font-medium">
                  <span className="flex items-center gap-3">
                    <ProductThumb
                      product={{
                        name: row.productName,
                        imagePath: row.imagePath,
                      }}
                      size="sm"
                    />
                    {row.productName}
                  </span>
                </td>
                <td className="text-right text-muted">{formatMoney(row.salePrice)}</td>
                <td className="text-right">
                  <Badge tone={row.availableUnit === 0 ? "stop" : "warn"}>
                    {row.availableUnit === 0 ? "Sold out" : row.availableUnit}
                  </Badge>
                </td>
              </tr>
            ))}
            {lowStock.data?.length === 0 ? (
              <EmptyRow colSpan={3}>
                {threshold === 0 ? "Nothing is sold out." : `Every product has more than ${threshold} in stock.`}
              </EmptyRow>
            ) : null}
          </Table>
          {lowStock.data?.length ? (
            <TextLink href="/inventory" className="mt-3 inline-block text-sm">
              Receive stock in Inventory
            </TextLink>
          ) : null}
        </section>
      </div>
    </Page>
  );
}

function profitNote(s: SalesSummary) {
  if (s.unitsWithoutCost > 0) {
    return `${s.unitsWithoutCost} units sold had no recorded cost, so this is too high.`;
  }
  return s.revenue > 0 ? `${Math.round((s.grossProfit / s.revenue) * 100)}% margin` : undefined;
}

/** Subtotal down to gross profit, so the owner can see what discounts and stock cost them. */
function ProfitBreakdown({ summary: s }: { summary: SalesSummary }) {
  // The server sends VAT net of refunds; what was charged on the sales is whatever makes the lines add up.
  const vatCharged = roundMoney(s.revenue - s.subtotal + s.discounts + s.refunds);
  const rows: {
    label: string;
    value: number;
    sign?: "−" | "+";
    strong?: boolean;
    hide?: boolean;
  }[] = [
    { label: "Sales at full price", value: s.subtotal },
    { label: "Discounts given", value: s.discounts, sign: "−" },
    {
      label: "VAT charged",
      value: vatCharged,
      sign: "+",
      hide: vatCharged <= 0,
    },
    {
      label: `Refunds (${s.numberOfRefunds})`,
      value: s.refunds,
      sign: "−",
      hide: s.numberOfRefunds === 0,
    },
    { label: "Revenue", value: s.revenue, strong: true },
    { label: "VAT to pay", value: s.taxes, sign: "−", hide: s.taxes <= 0 },
    { label: "Cost of goods sold", value: s.costOfGoods, sign: "−" },
    { label: "Gross profit", value: s.grossProfit, strong: true },
    { label: "Expenses", value: s.expenses, sign: "−", hide: s.expenses <= 0 },
    { label: "Net profit", value: s.netProfit, strong: true, hide: s.expenses <= 0 },
  ];

  return (
    <dl className="px-5 pb-5 text-sm">
      {rows
        .filter((row) => !row.hide)
        .map((row) => (
          <div
            key={row.label}
            className={
              row.strong
                ? "flex justify-between border-t border-line py-2 font-semibold"
                : "flex justify-between py-1.5"
            }
          >
            <dt className={row.strong ? undefined : "text-muted"}>{t(row.label)}</dt>
            <dd>
              {row.sign && row.value > 0 ? row.sign : ""}
              {formatMoney(row.value)}
            </dd>
          </div>
        ))}
      {s.unitsWithoutCost > 0 ? (
        <Notice tone="warn" className="mt-2">
          {s.unitsWithoutCost} units were never received with a cost, so their cost counts as $0.
        </Notice>
      ) : null}
    </dl>
  );
}

function PaymentSplit({ summary }: { summary: SalesSummary }) {
  // Split sales are counted under the ways they were paid, so only methods with money show up here.
  const methods = (Object.keys(paymentLabel) as PaymentMethod[]).filter(
    (m) => payMethods.some((p) => p === m) || summary.revenueByPaymentMethod[m],
  );
  // Refunds can take a method below zero; shares are of the money that came in, so none passes 100%.
  const total = methods.reduce((sum, m) => sum + Math.max(0, summary.revenueByPaymentMethod[m] ?? 0), 0);

  if (total === 0)
    return (
      <Text tone="muted" className="py-6 text-center">
        No payments in this period.
      </Text>
    );

  return (
    <ul className="space-y-4">
      {methods.map((method) => {
        const amount = summary.revenueByPaymentMethod[method] ?? 0;
        const share = Math.max(0, amount) / total;
        return (
          <li key={method}>
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="font-medium">{t(paymentLabel[method])}</span>
              <span>
                {formatMoney(amount)}{" "}
                <Text as="span" tone="muted">
                  ({Math.round(share * 100)}%)
                </Text>
              </span>
            </div>
            <div className="h-2 rounded-full bg-page">
              <div className="h-2 rounded-full bg-brand" style={{ width: `${share * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function InlineSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: { value: number; label: string }[];
  onChange: (value: number) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="h-9 rounded-[10px] border border-line-strong bg-surface px-2.5 text-sm font-medium shadow-card"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** Downloads a CSV of the chosen days for a spreadsheet or the accountant. */
function ExportButton({ label, run }: { label: string; run: () => Promise<void> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      busy={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await run();
        } catch (error) {
          toast(errorMessage(error), "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      <DownloadIcon className="size-[18px]" />
      {label}
    </Button>
  );
}

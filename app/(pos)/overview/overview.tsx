"use client";

import { ProductThumb } from "@/components/product-thumb";
import Link from "next/link";
import { DailyRevenueChart } from "@/components/daily-revenue-chart";
import { ChevronIcon, RegisterIcon } from "@/components/icons";
import { useCurrentUser } from "@/components/session-provider";
import { Badge, Card, ErrorNote, Loading, Page, StatCard, Text, TextLink } from "@/components/ui";
import { reports, sales } from "@/lib/endpoints";
import { daysAgo, formatMoney, formatTime, paymentLabel } from "@/lib/format";
import type { SaleRow } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function Overview() {
  const { user, isAdmin } = useCurrentUser();
  const today = { from: daysAgo(0), to: daysAgo(0) };
  const week = { from: daysAgo(6), to: daysAgo(0) };

  // Cashiers only see their own sales, so their totals come from the sales list.
  const todaysSales = useResource(`today-${today.from}`, () => sales.list(today, 1, undefined, 100));
  const summary = useResource(isAdmin ? `summary-${today.from}` : null, () => reports.summary(today));
  const daily = useResource(isAdmin ? `week-${week.from}` : null, () => reports.daily(week));
  const lowStock = useResource(isAdmin ? "low-stock" : null, () => reports.lowStock(5));

  const rows = todaysSales.data?.list ?? [];
  const ownTotal = rows.reduce((sum, row) => sum + row.totalAmount, 0);
  const s = summary.data;

  const dateLabel = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <Page>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Text tone="muted">{dateLabel}</Text>
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
            {greeting()}, {user.fullName?.split(" ")[0] || user.username}
          </h1>
        </div>
        <Link
          href="/register"
          className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-brand px-5 font-semibold text-white shadow-card hover:bg-brand-strong"
        >
          <RegisterIcon />
          Start a sale
        </Link>
      </div>

      <ErrorNote>{todaysSales.error || summary.error}</ErrorNote>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {isAdmin ? (
          <>
            <StatCard label="Revenue today" value={s ? formatMoney(s.revenue) : null} highlight />
            <StatCard
              label="Sales today"
              value={s ? String(s.numberOfSales) : null}
              note={s ? `${s.unitsSold} units` : undefined}
            />
            <StatCard label="Average sale" value={s ? formatMoney(s.averageSale) : null} />
            <StatCard
              label="Gross profit"
              value={s ? formatMoney(s.grossProfit) : null}
              note={s && s.revenue > 0 ? `${Math.round((s.grossProfit / s.revenue) * 100)}% margin` : undefined}
            />
          </>
        ) : (
          <>
            <StatCard label="Your sales today" value={todaysSales.data ? String(rows.length) : null} highlight />
            <StatCard label="You took in" value={todaysSales.data ? formatMoney(ownTotal) : null} />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {isAdmin ? (
          <Card title="Last 7 days" action={<MoreLink href="/reports">Reports</MoreLink>}>
            <div className="px-5 pb-5">
              {daily.data ? <DailyRevenueChart rows={daily.data} from={week.from} to={week.to} compact /> : <Loading />}
            </div>
          </Card>
        ) : null}

        <Card
          title="Latest sales"
          action={<MoreLink href="/sales">All sales</MoreLink>}
          className={isAdmin ? "" : "xl:col-span-2"}
        >
          <RecentSales rows={rows.slice(0, 6)} loading={!todaysSales.data} />
        </Card>
      </div>

      {isAdmin ? (
        <Card title="Running low" action={<MoreLink href="/inventory">Inventory</MoreLink>} className="mt-6">
          {lowStock.data ? (
            lowStock.data.length === 0 ? (
              <Text tone="muted" className="px-5 pb-5">
                Everything has more than 5 in stock.
              </Text>
            ) : (
              <ul className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-3">
                {lowStock.data.slice(0, 9).map((item) => (
                  <li
                    key={item.productId}
                    className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 last:border-b-0"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <ProductThumb
                        product={{
                          name: item.productName,
                          imagePath: item.imagePath,
                        }}
                        size="sm"
                      />
                      <span className="truncate font-medium">{item.productName}</span>
                    </span>
                    <Badge tone={item.availableUnit === 0 ? "stop" : "warn"}>
                      {item.availableUnit === 0 ? "Sold out" : `${item.availableUnit} left`}
                    </Badge>
                  </li>
                ))}
              </ul>
            )
          ) : (
            <Loading />
          )}
        </Card>
      ) : null}
    </Page>
  );
}

function RecentSales({ rows, loading }: { rows: SaleRow[]; loading: boolean }) {
  if (loading) return <Loading />;
  if (rows.length === 0) {
    return (
      <Text tone="muted" className="px-5 pb-5">
        No sales yet today. <TextLink href="/register">Ring up the first one</TextLink>.
      </Text>
    );
  }
  return (
    <ul className="divide-y divide-line border-t border-line">
      {rows.map((sale) => (
        <li key={sale.saleId} className="flex items-center gap-3 px-5 py-3">
          <Text as="span" tone="muted" size="sm" className="w-12">
            {formatTime(sale.saleDate)}
          </Text>
          <span className="min-w-0 flex-1 truncate">
            <span className="font-medium">#{sale.saleId}</span>{" "}
            <Text as="span" tone="muted">
              {sale.itemCount} {sale.itemCount === 1 ? "item" : "items"}
              {sale.cashierName ? `, ${sale.cashierName}` : ""}
            </Text>
          </span>
          <Badge>{paymentLabel[sale.paymentMethod]}</Badge>
          <span className="w-24 text-right font-semibold">{formatMoney(sale.totalAmount)}</span>
        </li>
      ))}
    </ul>
  );
}

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-0.5 text-sm font-semibold text-brand-strong hover:underline">
      {children}
      <ChevronIcon className="size-4" />
    </Link>
  );
}

"use client";

import { ProductThumb } from "@/components/product-thumb";
import { formatDateTime, formatMoney, formatRiel, paymentLabel, roundMoney } from "@/lib/format";
import type { Receipt, SaleStatus } from "@/lib/types";
import { useStoreSettings } from "./store-settings";
import { Badge, Text } from "./ui";

export const statusLabel: Record<SaleStatus, string> = {
  COMPLETED: "Completed",
  PARTLY_REFUNDED: "Part refunded",
  REFUNDED: "Refunded",
  VOIDED: "Voided",
};

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  if (status === "COMPLETED") return null;
  return <Badge tone={status === "PARTLY_REFUNDED" ? "warn" : "stop"}>{statusLabel[status]}</Badge>;
}

export function ReceiptSlip({ receipt }: { receipt: Receipt }) {
  const { settings } = useStoreSettings();
  const date = new Date(receipt.saleDate);
  const discount = receipt.discountAmount ?? 0;
  const storeName = settings?.storeName || process.env.NEXT_PUBLIC_STORE_NAME || "POS";
  const rate = receipt.exchangeRate;
  const paidKhr = receipt.amountPaidKhr ?? 0;
  // amountPaid holds dollars and riel together; split the dollars back out for the slip.
  const paidDollars =
    paidKhr > 0 && rate && receipt.amountPaid != null
      ? Math.max(0, roundMoney(receipt.amountPaid - paidKhr / rate))
      : 0;
  const paid =
    paidKhr > 0
      ? `${paidDollars > 0 ? `${formatMoney(paidDollars)} + ` : ""}${formatRiel(paidKhr)}`
      : formatMoney(receipt.amountPaid ?? receipt.totalAmount);

  return (
    <article className="printable mx-auto w-full max-w-[320px] bg-surface px-5 py-6 text-[13px] leading-snug text-ink shadow-[0_1px_0_var(--color-line),0_8px_24px_-12px_rgb(21_32_43/0.35)]">
      <header className="text-center">
        <p className="text-base font-bold">{storeName}</p>
        {settings?.address ? <Text tone="muted">{settings.address}</Text> : null}
        {settings?.phone ? <Text tone="muted">Tel {settings.phone}</Text> : null}
        <Text tone="muted" className="mt-2">
          Receipt #{receipt.saleId}
          <br />
          {date.toLocaleDateString("en-GB")}{" "}
          {date.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          })}
          {receipt.cashierName ? (
            <>
              <br />
              Served by {receipt.cashierName}
            </>
          ) : null}
          {receipt.customerName ? (
            <>
              <br />
              Customer: {receipt.customerName}
              {receipt.customerPhone ? ` (${receipt.customerPhone})` : ""}
            </>
          ) : null}
        </Text>
        {receipt.status === "VOIDED" ? (
          <Text tone="stop" weight="bold" className="mt-3 rounded border-2 border-stop px-2 py-1 tracking-wide">
            VOID
          </Text>
        ) : null}
      </header>

      <hr className="my-4 border-dashed border-line-strong" />

      <ul className="space-y-2">
        {receipt.items.map((line) => (
          <li key={line.productId} className="flex gap-2.5">
            {/* Photos help on screen; thermal paper gets the text only. */}
            <span className="no-print">
              <ProductThumb
                product={{
                  name: line.productName,
                  imagePath: line.imagePath,
                }}
                size="sm"
              />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-3">
                <span>{line.productName}</span>
                <span>{formatMoney(line.amount)}</span>
              </div>
              <div className="text-muted">
                {line.unit} × {formatMoney(line.unitPrice)}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <hr className="my-4 border-dashed border-line-strong" />

      <dl className="space-y-1 [&>div]:flex [&>div]:justify-between [&>div]:gap-3">
        <div>
          <dt>Subtotal</dt>
          <dd>{formatMoney(receipt.subtotal)}</dd>
        </div>
        {discount > 0 ? (
          <div>
            <dt>Discount</dt>
            <dd>−{formatMoney(discount)}</dd>
          </div>
        ) : null}
        {receipt.taxAmount > 0 ? (
          <div>
            <dt>VAT {receipt.taxRate}%</dt>
            <dd>{formatMoney(receipt.taxAmount)}</dd>
          </div>
        ) : null}
        <div className="pt-1 text-base font-bold">
          <dt>Total</dt>
          <dd>{formatMoney(receipt.totalAmount)}</dd>
        </div>
        {receipt.totalKhr != null ? (
          <div className="font-semibold">
            <dt>In riel</dt>
            <dd>{formatRiel(receipt.totalKhr)}</dd>
          </div>
        ) : null}
        <div className="text-muted">
          <dt>Paid by {paymentLabel[receipt.paymentMethod].toLowerCase()}</dt>
          <dd className="text-right">{paid}</dd>
        </div>
        {receipt.changeAmount ? (
          <div className="text-muted">
            <dt>Change</dt>
            <dd className="text-right">
              {formatMoney(receipt.changeAmount)}
              {receipt.changeKhr ? ` / ${formatRiel(receipt.changeKhr)}` : null}
            </dd>
          </div>
        ) : null}
        {rate ? (
          <div className="text-muted">
            <dt>Rate</dt>
            <dd>$1 = {formatRiel(rate)}</dd>
          </div>
        ) : null}
      </dl>

      {receipt.refunds.length > 0 ? (
        <>
          <hr className="my-4 border-dashed border-line-strong" />
          <ul className="space-y-2">
            {receipt.refunds.map((refund) => (
              <li key={refund.id}>
                <div className="flex justify-between gap-3 font-semibold">
                  <span>
                    {refund.kind === "VOID" ? "Voided" : "Refund"} {formatDateTime(refund.refundDate)}
                  </span>
                  <span>−{formatMoney(refund.amount)}</span>
                </div>
                {refund.kind === "REFUND" ? (
                  <Text tone="muted">
                    {refund.items.map((item) => `${item.units} × ${item.productName}`).join(", ")}
                  </Text>
                ) : null}
                <Text tone="muted">
                  {refund.reason}
                  {refund.userName ? ` (${refund.userName})` : null}
                </Text>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <Text tone="muted" className="mt-5 text-center whitespace-pre-line">
        {settings?.receiptFooter || "Thank you for shopping with us."}
      </Text>
    </article>
  );
}

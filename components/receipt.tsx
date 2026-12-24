"use client";

import { ProductThumb } from "@/components/product-thumb";
import { formatDateTime, formatMoney, formatRiel, paymentLabel, roundMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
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
        {settings?.phone ? (
          <Text tone="muted">
            {t("Tel")} {settings.phone}
          </Text>
        ) : null}
        <Text tone="muted" className="mt-2">
          {receipt.offline ? t("Sold offline: the number comes later") : `${t("Receipt")} #${receipt.saleId}`}
          {receipt.branchName ? `, ${receipt.branchName}` : ""}
          <br />
          {date.toLocaleDateString("en-GB")}{" "}
          {date.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          })}
          {receipt.cashierName ? (
            <>
              <br />
              {t("Served by")} {receipt.cashierName}
            </>
          ) : null}
          {receipt.customerName ? (
            <>
              <br />
              {t("Customer")}: {receipt.customerName}
              {receipt.customerPhone ? ` (${receipt.customerPhone})` : ""}
            </>
          ) : null}
        </Text>
        {receipt.status === "VOIDED" ? (
          <Text tone="stop" weight="bold" className="mt-3 rounded border-2 border-stop px-2 py-1 tracking-wide">
            {t("VOID")}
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
              <Text as="div" tone="muted">
                {line.unit} × {formatMoney(line.unitPrice)}
              </Text>
              {line.promotionAmount > 0 ? (
                <Text as="div" tone="muted">
                  {line.promotionName || t("Promotion")} −{formatMoney(line.promotionAmount)}
                </Text>
              ) : null}
              {line.discountAmount > 0 ? (
                <Text as="div" tone="muted">
                  {t("Discount")} −{formatMoney(line.discountAmount)}
                </Text>
              ) : null}
              {line.serials.map((serial) => (
                <Text as="div" tone="muted" className="break-all" key={serial}>
                  IMEI {serial}
                </Text>
              ))}
              {line.warrantyUntil ? (
                <Text as="div" tone="muted">
                  {t("Warranty until")} {new Date(`${line.warrantyUntil}T00:00:00`).toLocaleDateString("en-GB")}
                </Text>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      <hr className="my-4 border-dashed border-line-strong" />

      <dl className="space-y-1 [&>div]:flex [&>div]:justify-between [&>div]:gap-3">
        <div>
          <dt>{t("Subtotal")}</dt>
          <dd>{formatMoney(receipt.subtotal)}</dd>
        </div>
        {discount > 0 ? (
          <div>
            <dt>{t("Discount")}</dt>
            <dd>−{formatMoney(discount)}</dd>
          </div>
        ) : null}
        {receipt.pointsDiscount > 0 ? (
          <div>
            <dt>
              {receipt.pointsRedeemed} {t("Points")}
            </dt>
            <dd>−{formatMoney(receipt.pointsDiscount)}</dd>
          </div>
        ) : null}
        {receipt.discountApprovedBy ? (
          <Text as="div" tone="muted" className="no-print">
            <dt>Discount approved by</dt>
            <dd>{receipt.discountApprovedBy}</dd>
          </Text>
        ) : null}
        {receipt.taxAmount > 0 ? (
          <div>
            <dt>
              {t("VAT")} {receipt.taxRate}%
            </dt>
            <dd>{formatMoney(receipt.taxAmount)}</dd>
          </div>
        ) : null}
        <div className="pt-1 text-base font-bold">
          <dt>{t("Total")}</dt>
          <dd>{formatMoney(receipt.totalAmount)}</dd>
        </div>
        {receipt.totalKhr != null ? (
          <div className="font-semibold">
            <dt>{t("In riel")}</dt>
            <dd>{formatRiel(receipt.totalKhr)}</dd>
          </div>
        ) : null}
        {receipt.payments.length > 1 ? (
          receipt.payments.map((part) => (
            <Text as="div" tone="muted" key={part.method}>
              <dt>{t(paymentLabel[part.method])}</dt>
              <dd>{formatMoney(part.amount)}</dd>
            </Text>
          ))
        ) : (
          <Text as="div" tone="muted">
            <dt>
              {t("Paid by")} {t(paymentLabel[receipt.paymentMethod])}
            </dt>
            <dd className="text-right">{paid}</dd>
          </Text>
        )}
        {receipt.changeAmount ? (
          <Text as="div" tone="muted">
            <dt>{t("Change")}</dt>
            <dd className="text-right">
              {formatMoney(receipt.changeAmount)}
              {receipt.changeKhr ? ` / ${formatRiel(receipt.changeKhr)}` : null}
            </dd>
          </Text>
        ) : null}
        {rate ? (
          <Text as="div" tone="muted">
            <dt>{t("Rate")}</dt>
            <dd>$1 = {formatRiel(rate)}</dd>
          </Text>
        ) : null}
        {receipt.pointsEarned > 0 ? (
          <Text as="div" tone="muted">
            <dt>{t("Points earned")}</dt>
            <dd>{receipt.pointsEarned}</dd>
          </Text>
        ) : null}
        {receipt.customerPoints ? (
          <Text as="div" tone="muted">
            <dt>{t("Points balance")}</dt>
            <dd>{receipt.customerPoints}</dd>
          </Text>
        ) : null}
        {receipt.exchangeOfSaleId ? (
          <Text as="div" tone="muted">
            <dt>{t("Exchange")}</dt>
            <dd>#{receipt.exchangeOfSaleId}</dd>
          </Text>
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
                    {t(refund.kind === "VOID" ? "Voided" : refund.method === "CREDIT" ? "Exchange" : "Refund")}{" "}
                    {formatDateTime(refund.refundDate)}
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
        {settings?.receiptFooter || t("Thank you for shopping with us.")}
      </Text>
    </article>
  );
}

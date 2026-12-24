"use client";

import { useState } from "react";
import { PersonIcon } from "@/components/icons";
import { ProductThumb } from "@/components/product-thumb";
import { SerialsField } from "@/components/serials-field";
import { Button, Choice, cx, ErrorNote, Input, QuantityStepper, Text, TextButton } from "@/components/ui";
import { products } from "@/lib/endpoints";
import { formatMoney, formatRiel, paymentLabel, payMethods, toIsoDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useResource } from "@/lib/use-resource";
import {
  cashSuggestions,
  lineDiscount,
  lineTotal,
  rielSuggestions,
  unitPrice,
  type CartLine,
  type DiscountMode,
} from "./cart";
import { CustomerPicker } from "./customer-picker";
import type { Ticket } from "./use-ticket";

interface TicketPanelProps {
  ticket: Ticket;
  canBackdate: boolean;
  charging: boolean;
  error: string;
  onCharge: () => void;
  /** QR sales show a Bakong KHQR for the total and finish once it's paid. */
  khqr: boolean;
  /** Puts the sale aside; not offered in an exchange. */
  onHold?: () => void;
}

export function TicketPanel({ ticket, canBackdate, charging, error, onCharge, khqr, onHold }: TicketPanelProps) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center justify-between pb-3">
        <h2 className="text-lg font-bold">
          {t("Current sale")}
          {ticket.itemCount > 0 ? (
            <Text as="span" tone="muted" size="sm" weight="medium" className="ml-2">
              {ticket.itemCount} {ticket.itemCount === 1 ? "item" : "items"}
            </Text>
          ) : null}
        </h2>
        {ticket.lines.length > 0 ? (
          <span className="flex">
            {onHold ? (
              <Button size="sm" variant="ghost" onClick={onHold}>
                Hold sale
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={ticket.clear}>
              Clear
            </Button>
          </span>
        ) : null}
      </div>

      <CustomerRow ticket={ticket} />

      <div className="-mx-1 min-h-32 flex-1 px-1">
        {ticket.lines.length === 0 ? (
          <div className="grid h-full min-h-32 place-items-center rounded-xl border border-dashed border-line-strong px-4 text-center text-muted">
            {t("Tap a product to add it here.")}
          </div>
        ) : (
          <ul className="space-y-2">
            {ticket.lines.map((line) => (
              <LineRow key={line.product.id} line={line} ticket={ticket} />
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-4 border-t border-line pt-4">
        <DiscountControl
          mode={ticket.discountMode}
          value={ticket.discountInput}
          onModeChange={ticket.setDiscountMode}
          onValueChange={ticket.setDiscountInput}
          disabled={ticket.lines.length === 0}
        />
        {ticket.pointsOn ? (
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-ink-soft">
              {t("Use points")}
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                max={ticket.customer?.points}
                step={1}
                placeholder={`0 of ${ticket.customer?.points}`}
                value={ticket.pointsInput}
                onChange={(event) => ticket.setPointsInput(event.target.value)}
                className="flex-1"
              />
            </label>
            {ticket.pointsProblem ? (
              <Text tone="stop" size="sm" className="mt-1">
                That&apos;s more points than the customer has or the sale needs.
              </Text>
            ) : null}
          </div>
        ) : null}

        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between">
            <Text as="dt" tone="muted">
              Subtotal
            </Text>
            <dd>{formatMoney(ticket.subtotal)}</dd>
          </div>
          {ticket.discount > 0 ? (
            <div className={cx("flex justify-between", ticket.discountTooLarge ? "text-stop" : "text-brand-strong")}>
              <dt>{t("Discount")}</dt>
              <dd>−{formatMoney(ticket.discount)}</dd>
            </div>
          ) : null}
          {ticket.pointsDiscount > 0 ? (
            <Text as="div" tone="go" className="flex justify-between">
              <dt>{t("Points")}</dt>
              <dd>−{formatMoney(ticket.pointsDiscount)}</dd>
            </Text>
          ) : null}
          {ticket.taxRate > 0 ? (
            <div className="flex justify-between">
              <Text as="dt" tone="muted">
                {t("VAT")} {ticket.taxRate}%
              </Text>
              <dd>{formatMoney(ticket.tax)}</dd>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="text-base font-semibold">{t("Total")}</dt>
            <dd className="text-right">
              <span className="block text-3xl font-bold tracking-tight">{formatMoney(ticket.total)}</span>
              {ticket.totalKhr != null && ticket.lines.length > 0 ? (
                <Text as="span" tone="muted" size="sm" weight="semibold" className="block">
                  {formatRiel(ticket.totalKhr)}
                </Text>
              ) : null}
            </dd>
          </div>
          {ticket.credit > 0 ? (
            <Text as="div" tone="go" className="flex justify-between">
              <dt>{t("Exchange")}</dt>
              <dd>−{formatMoney(ticket.credit)}</dd>
            </Text>
          ) : null}
          {ticket.creditBack > 0 && ticket.lines.length > 0 ? (
            <Text as="div" tone="warn" weight="semibold" className="flex justify-between">
              <dt>Give back in cash</dt>
              <dd>{formatMoney(ticket.creditBack)}</dd>
            </Text>
          ) : null}
        </dl>
        {ticket.discountTooLarge ? (
          <Text tone="stop" size="sm">
            A discount is bigger than the price.
          </Text>
        ) : null}

        <fieldset disabled={ticket.coveredByCredit} className={ticket.coveredByCredit ? "hidden" : undefined}>
          <legend className="mb-1.5 text-sm font-medium text-ink-soft">{t("Payment")}</legend>
          <Choice
            label="Payment"
            options={payMethods.map((method) => ({ value: method, label: paymentLabel[method] }))}
            value={ticket.payment}
            onChange={ticket.setPayment}
          />
          <SplitPayment ticket={ticket} />
        </fieldset>

        {ticket.payment === "CASH" && !ticket.coveredByCredit ? <CashInput ticket={ticket} /> : null}
        {ticket.qrAmount > 0 && khqr ? (
          <Text tone="muted" size="sm">
            The customer scans a KHQR for {formatMoney(ticket.qrAmount)}; the sale finishes once Bakong confirms it.
          </Text>
        ) : null}
        {canBackdate ? <SaleTime ticket={ticket} /> : null}

        {ticket.missingSerials ? (
          <Text tone="warn" size="sm">
            Scan the IMEI of each phone before charging.
          </Text>
        ) : null}
        <ErrorNote>{error}</ErrorNote>

        {/* Stays in reach at the bottom while the rest of the ticket scrolls. */}
        <div className="sticky bottom-0 -mx-1 bg-surface px-1 pt-1 pb-0.5">
          <Button
            variant="primary"
            onClick={onCharge}
            disabled={!ticket.canCharge}
            busy={charging}
            className="h-14 w-full text-lg"
          >
            {ticket.lines.length === 0
              ? t("Charge")
              : ticket.qrAmount > 0 && khqr
                ? `Show KHQR for ${formatMoney(ticket.qrAmount)}`
                : `${t("Charge")} ${formatMoney(ticket.total - ticket.credit)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}

function LineRow({ line, ticket }: { line: CartLine; ticket: Ticket }) {
  const { product } = line;
  const [discounting, setDiscounting] = useState(false);
  const inStock = useResource(product.tracksSerial ? `serials-${product.id}` : null, () =>
    products.serials(product.id),
  );
  const price = unitPrice(product);

  return (
    <li className="space-y-2.5 rounded-xl border border-line p-2.5">
      <div className="flex items-center gap-3">
        <ProductThumb product={product} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</p>
          <button
            type="button"
            onClick={() => setDiscounting(true)}
            title="Discount this item"
            className="text-sm text-muted hover:text-brand-strong hover:underline"
          >
            {formatMoney(price)}
            {product.promoPrice != null ? (
              <span className="ml-1 line-through">{formatMoney(product.salePrice)}</span>
            ) : null}
          </button>
        </div>

        <QuantityStepper
          name={product.name}
          value={line.quantity}
          max={product.branchUnit}
          maxHint="No more in stock"
          size="sm"
          onChange={(quantity) => ticket.setQuantity(product.id, quantity)}
        />

        <span className="w-20 text-right text-sm font-semibold">{formatMoney(lineTotal(line))}</span>
      </div>
      {discounting || lineDiscount(line) > 0 ? (
        <label className="flex items-center gap-2 text-sm font-medium text-ink-soft">
          {t("Line discount")} ($)
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={line.discount}
            onChange={(event) => ticket.updateLine(product.id, { discount: event.target.value })}
            className="flex-1"
          />
        </label>
      ) : null}
      {product.tracksSerial ? (
        <SerialsField
          required
          value={line.serials}
          max={line.quantity}
          suggestions={inStock.data?.map((unit) => unit.serial)}
          onChange={(serials) => ticket.updateLine(product.id, { serials })}
        />
      ) : null}
    </li>
  );
}

/** Part by card or QR, the rest by the chosen method. */
function SplitPayment({ ticket }: { ticket: Ticket }) {
  if (!ticket.splitMethod) {
    return (
      <TextButton
        className="mt-2"

        disabled={ticket.lines.length === 0}
        onClick={() => ticket.setSplitMethod(ticket.payment === "CARD" ? "QR" : "CARD")}
      >
        {t("Split payment")}
      </TextButton>
    );
  }
  return (
    <div className="mt-3 space-y-1.5 text-sm">
      <div className="flex items-center gap-2">
        <label htmlFor="split-amount" className="font-medium text-ink-soft">
          {t("Pay a part by")}
        </label>
        <select
          aria-label="Method for this part"
          value={ticket.splitMethod}
          onChange={(event) => ticket.setSplitMethod(event.target.value as "CARD" | "QR")}
          className="h-10 rounded-[10px] border border-line-strong bg-surface px-2 font-semibold"
        >
          <option value="CARD">{t("Card")}</option>
          <option value="QR">QR</option>
        </select>
        <Input
          id="split-amount"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          placeholder="0.00"
          value={ticket.splitInput}
          onChange={(event) => ticket.setSplitInput(event.target.value)}
          className="min-w-0 flex-1"
        />
        <Button size="sm" variant="ghost" onClick={() => ticket.setSplitMethod(null)}>
          Remove
        </Button>
      </div>
      {ticket.splitProblem ? (
        <Text tone="warn">Enter less than the total: the rest is paid by {t(paymentLabel[ticket.payment])}.</Text>
      ) : (
        <Text weight="semibold">
          {t("Left to pay")} ({t(paymentLabel[ticket.payment])}): {formatMoney(ticket.due)}
        </Text>
      )}
    </div>
  );
}

function CashInput({ ticket }: { ticket: Ticket }) {
  const takesRiel = ticket.exchangeRate != null;
  const owed = -ticket.change;
  return (
    <div>
      <div className={cx("grid gap-2", takesRiel && "grid-cols-2")}>
        <MoneyBox
          id="received"
          label="Cash received ($)"
          step="0.01"
          placeholder="0.00"
          value={ticket.received}
          onChange={ticket.setReceived}
        />
        {takesRiel ? (
          <MoneyBox
            id="received-khr"
            label="Riel (៛)"
            step="100"
            placeholder="0"
            value={ticket.receivedKhr}
            onChange={ticket.setReceivedKhr}
          />
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {cashSuggestions(ticket.due).map((amount) => (
          <Suggestion
            key={amount}
            onClick={() => {
              ticket.setReceived(amount.toFixed(2));
              ticket.setReceivedKhr("");
            }}
          >
            {amount === ticket.due ? t("Exact $") : formatMoney(amount)}
          </Suggestion>
        ))}
        {rielSuggestions(ticket.dueKhr).map((amount) => (
          <Suggestion
            key={`khr-${amount}`}
            onClick={() => {
              ticket.setReceivedKhr(String(amount));
              ticket.setReceived("");
            }}
          >
            {amount === ticket.dueKhr ? t("Exact ៛") : formatRiel(amount)}
          </Suggestion>
        ))}
      </div>
      {(ticket.received !== "" || ticket.receivedKhr !== "") && ticket.lines.length > 0 ? (
        <p
          className={cx(
            "mt-3 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium",
            ticket.cashShort ? "bg-stop-soft text-stop" : "bg-brand-soft text-brand-strong",
          )}
        >
          <span>{t(ticket.cashShort ? "Still owed" : "Change to give")}</span>
          <span className="text-right">
            <span className="block text-lg font-bold">{formatMoney(ticket.cashShort ? owed : ticket.change)}</span>
            {!ticket.cashShort && ticket.changeKhr ? (
              <span className="block">or {formatRiel(ticket.changeKhr)}</span>
            ) : null}
          </span>
        </p>
      ) : null}
    </div>
  );
}

function MoneyBox({
  id,
  label,
  step,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  step: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-soft">
        {t(label)}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-12 w-full min-w-0 rounded-xl border border-line-strong px-3.5 text-lg font-semibold shadow-card focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none"
      />
    </div>
  );
}

function Suggestion({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-line-strong bg-surface px-3 py-1 text-sm font-semibold hover:border-brand hover:text-brand-strong"
    >
      {children}
    </button>
  );
}

function CustomerRow({ ticket }: { ticket: Ticket }) {
  const [picking, setPicking] = useState(false);
  const customer = ticket.customer;
  return (
    <div className="mb-3">
      {customer ? (
        <div className="flex items-center gap-2.5 rounded-xl bg-page px-3 py-2">
          <PersonIcon className="size-[18px] text-muted" />
          <span className="min-w-0 flex-1 truncate text-sm">
            <span className="font-semibold">{customer.name}</span>
            {customer.phone ? (
              <Text as="span" tone="muted">
                {" "}
                {customer.phone}
              </Text>
            ) : null}
            {customer.points > 0 ? <Text as="span" tone="go">{` ${customer.points} pts`}</Text> : null}
          </span>
          <Button size="sm" variant="ghost" onClick={() => ticket.setCustomer(null)}>
            Remove
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="flex w-full items-center gap-2.5 rounded-xl border border-dashed border-line-strong px-3 py-2 text-sm font-semibold text-muted hover:border-brand hover:text-brand-strong"
        >
          <PersonIcon className="size-[18px]" />
          {t("Add customer")}
        </button>
      )}
      <CustomerPicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(picked) => {
          ticket.setCustomer(picked);
          setPicking(false);
        }}
      />
    </div>
  );
}

/** Admins can record a sale that happened earlier, e.g. one written on paper while the till was down. */
function SaleTime({ ticket }: { ticket: Ticket }) {
  const now = new Date();
  const max = `${toIsoDate(now)}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  if (!ticket.saleTime) {
    return (
      <TextButton
        tone="muted"

        onClick={() => ticket.setSaleTime(max)}
      >
        {t("Record for an earlier time")}
      </TextButton>
    );
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor="sale-time" className="text-sm font-medium text-ink-soft">
          Sale time
        </label>
        <TextButton
          tone="muted"

          onClick={() => ticket.setSaleTime("")}
        >
          Use now
        </TextButton>
      </div>
      <input
        id="sale-time"
        type="datetime-local"
        value={ticket.saleTime}
        max={max}
        onChange={(event) => ticket.setSaleTime(event.target.value)}
        className="h-11 w-full rounded-xl border border-line-strong px-3 shadow-card focus:border-brand focus:outline-none"
      />
      {ticket.saleTimeInFuture ? (
        <Text tone="stop" size="sm" className="mt-1">
          The sale time can&apos;t be in the future.
        </Text>
      ) : null}
    </div>
  );
}

function DiscountControl({
  mode,
  value,
  onModeChange,
  onValueChange,
  disabled,
}: {
  mode: DiscountMode;
  value: string;
  onModeChange: (mode: DiscountMode) => void;
  onValueChange: (value: string) => void;
  disabled: boolean;
}) {
  if (mode === "none") {
    return (
      <TextButton disabled={disabled} onClick={() => onModeChange("amount")}>
        {t("Add a discount")}
      </TextButton>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="discount" className="text-sm font-medium text-ink-soft">
        Discount
      </label>
      <div className="flex flex-1 items-center rounded-[10px] border border-line-strong shadow-card focus-within:border-brand">
        <input
          id="discount"
          type="number"
          inputMode="decimal"
          min="0"
          max={mode === "percent" ? 100 : undefined}
          step={mode === "percent" ? "1" : "0.01"}
          value={value}
          autoFocus
          onChange={(event) => onValueChange(event.target.value)}
          className="h-10 w-full min-w-0 rounded-[10px] px-3 focus:outline-none"
        />
        <select
          aria-label="Discount type"
          value={mode}
          onChange={(event) => onModeChange(event.target.value as DiscountMode)}
          className="h-10 rounded-r-[10px] border-l border-line bg-page px-2 text-sm font-semibold"
        >
          <option value="amount">$</option>
          <option value="percent">%</option>
        </select>
      </div>
      <Button size="sm" variant="ghost" onClick={() => onModeChange("none")}>
        Remove
      </Button>
    </div>
  );
}

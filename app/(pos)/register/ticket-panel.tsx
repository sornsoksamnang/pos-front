"use client";

import { useState } from "react";
import { PersonIcon } from "@/components/icons";
import { ProductThumb } from "@/components/product-thumb";
import { Button, cx, ErrorNote, QuantityStepper, Text } from "@/components/ui";
import { formatMoney, formatRiel, paymentLabel, toIsoDate } from "@/lib/format";
import type { PaymentMethod } from "@/lib/types";
import { cashSuggestions, lineTotal, rielSuggestions, type CartLine, type DiscountMode } from "./cart";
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
}

export function TicketPanel({ ticket, canBackdate, charging, error, onCharge, khqr }: TicketPanelProps) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center justify-between pb-3">
        <h2 className="text-lg font-bold">
          Current sale
          {ticket.itemCount > 0 ? (
            <Text as="span" tone="muted" size="sm" weight="medium" className="ml-2">
              {ticket.itemCount} {ticket.itemCount === 1 ? "item" : "items"}
            </Text>
          ) : null}
        </h2>
        {ticket.lines.length > 0 ? (
          <Button size="sm" variant="ghost" onClick={ticket.clear}>
            Clear
          </Button>
        ) : null}
      </div>

      <CustomerRow ticket={ticket} />

      <div className="-mx-1 min-h-32 flex-1 px-1">
        {ticket.lines.length === 0 ? (
          <div className="grid h-full min-h-32 place-items-center rounded-xl border border-dashed border-line-strong px-4 text-center text-muted">
            Tap a product to add it here.
          </div>
        ) : (
          <ul className="space-y-2">
            {ticket.lines.map((line) => (
              <LineRow key={line.product.id} line={line} onChange={(q) => ticket.setQuantity(line.product.id, q)} />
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

        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between">
            <Text as="dt" tone="muted">
              Subtotal
            </Text>
            <dd>{formatMoney(ticket.subtotal)}</dd>
          </div>
          {ticket.discount > 0 ? (
            <div className={cx("flex justify-between", ticket.discountTooLarge ? "text-stop" : "text-brand-strong")}>
              <dt>Discount</dt>
              <dd>−{formatMoney(ticket.discount)}</dd>
            </div>
          ) : null}
          {ticket.taxRate > 0 ? (
            <div className="flex justify-between">
              <Text as="dt" tone="muted">
                VAT {ticket.taxRate}%
              </Text>
              <dd>{formatMoney(ticket.tax)}</dd>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="text-base font-semibold">Total</dt>
            <dd className="text-right">
              <span className="block text-3xl font-bold tracking-tight">{formatMoney(ticket.total)}</span>
              {ticket.totalKhr != null && ticket.lines.length > 0 ? (
                <Text as="span" tone="muted" size="sm" weight="semibold" className="block">
                  {formatRiel(ticket.totalKhr)}
                </Text>
              ) : null}
            </dd>
          </div>
        </dl>
        {ticket.discountTooLarge ? (
          <Text tone="stop" size="sm">
            The discount is bigger than the subtotal.
          </Text>
        ) : null}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink-soft">Payment</legend>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-page p-1">
            {(Object.keys(paymentLabel) as PaymentMethod[]).map((method) => (
              <label
                key={method}
                className={cx(
                  "cursor-pointer rounded-[10px] py-2 text-center text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand",
                  ticket.payment === method ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink",
                )}
              >
                <input
                  type="radio"
                  name="payment"
                  value={method}
                  checked={ticket.payment === method}
                  onChange={() => ticket.setPayment(method)}
                  className="sr-only"
                />
                {paymentLabel[method]}
              </label>
            ))}
          </div>
        </fieldset>

        {ticket.payment === "CASH" ? <CashInput ticket={ticket} /> : null}
        {ticket.payment === "QR" && khqr ? (
          <Text tone="muted" size="sm">
            The customer scans a KHQR for the exact total; the sale finishes once Bakong confirms it.
          </Text>
        ) : null}
        {canBackdate ? <SaleTime ticket={ticket} /> : null}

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
              ? "Charge"
              : ticket.payment === "QR" && khqr
                ? `Show KHQR for ${formatMoney(ticket.total)}`
                : `Charge ${formatMoney(ticket.total)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}

function LineRow({ line, onChange }: { line: CartLine; onChange: (quantity: number) => void }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-line p-2.5">
      <ProductThumb product={line.product} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm leading-snug font-semibold">{line.product.name}</p>
        <Text tone="muted" size="sm">
          {formatMoney(line.product.salePrice)}
        </Text>
      </div>

      <QuantityStepper
        name={line.product.name}
        value={line.quantity}
        max={line.product.availableUnit}
        maxHint="No more in stock"
        size="sm"
        onChange={onChange}
      />

      <span className="w-20 text-right text-sm font-semibold">{formatMoney(lineTotal(line))}</span>
    </li>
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
        {cashSuggestions(ticket.total).map((amount) => (
          <Suggestion
            key={amount}
            onClick={() => {
              ticket.setReceived(amount.toFixed(2));
              ticket.setReceivedKhr("");
            }}
          >
            {amount === ticket.total ? "Exact $" : formatMoney(amount)}
          </Suggestion>
        ))}
        {rielSuggestions(ticket.totalKhr).map((amount) => (
          <Suggestion
            key={`khr-${amount}`}
            onClick={() => {
              ticket.setReceivedKhr(String(amount));
              ticket.setReceived("");
            }}
          >
            {amount === ticket.totalKhr ? "Exact ៛" : formatRiel(amount)}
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
          <span>{ticket.cashShort ? "Still owed" : "Change to give"}</span>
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
        {label}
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
          Add customer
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
      <button
        type="button"
        onClick={() => ticket.setSaleTime(max)}
        className="text-sm font-semibold text-muted hover:text-ink"
      >
        Record for an earlier time
      </button>
    );
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor="sale-time" className="text-sm font-medium text-ink-soft">
          Sale time
        </label>
        <button
          type="button"
          onClick={() => ticket.setSaleTime("")}
          className="text-sm font-semibold text-muted hover:text-ink"
        >
          Use now
        </button>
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
      <button
        type="button"
        disabled={disabled}
        onClick={() => onModeChange("amount")}
        className="text-sm font-semibold text-brand-strong hover:underline disabled:text-muted disabled:no-underline disabled:opacity-60"
      >
        Add a discount
      </button>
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

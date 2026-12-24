"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DiscountApprovalDialog, useDiscountLimit } from "@/components/admin-approval";
import { BarcodeIcon, CartIcon, DrawerIcon } from "@/components/icons";
import { KhqrPanel, useKhqrPayment } from "@/components/khqr";
import { ReceiptSlip } from "@/components/receipt";
import { useSession } from "@/components/session-provider";
import { OpenShiftForm } from "@/components/shift-forms";
import { useStoreSettings } from "@/components/store-settings";
import { useToast } from "@/components/toast";
import {
  Button,
  Card,
  Checkbox,
  cx,
  Dialog,
  ErrorNote,
  Notice,
  Pager,
  Spinner,
  Text,
  TextButton,
} from "@/components/ui";
import { ApiError, errorMessage, isUnreachable } from "@/lib/api";
import { catalog, findSerial, heldSales, khqr as khqrApi, products, sales, shifts } from "@/lib/endpoints";
import { endExchange, useExchange } from "@/lib/exchange";
import { formatMoney, formatRiel, formatTime, toIsoDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { newClientId, queueSale, savedByBarcode, saveForOffline, searchSaved } from "@/lib/offline";
import type { Approval, HeldSale, Khqr, NewSale, Product, Receipt } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { useResource } from "@/lib/use-resource";
import { lineDiscount, lineTotal, unitPrice } from "./cart";
import { HeldSalesDialog, HoldDialog } from "./held-sales";
import { canSell, ProductCard } from "./product-card";
import { TicketPanel } from "./ticket-panel";
import { useTicket, type Ticket } from "./use-ticket";

const PAGE_SIZE = 24;

export function Register() {
  const { isAdmin } = useSession();
  const shift = useResource("shift-current", () => shifts.current());
  const [withoutShift, setWithoutShift] = useState(false);

  if (shift.loading && !shift.data) {
    return (
      <main className="grid place-items-center p-16">
        <Spinner />
      </main>
    );
  }

  // Every sale goes into the drawer of an open shift, so the cash can be counted at the end.
  if (!shift.data && !withoutShift && !shift.error) {
    return (
      <main className="mx-auto max-w-md p-4 pt-10 sm:p-6 sm:pt-16">
        <Card title="Open your shift to start selling">
          <div className="space-y-4 px-5 pb-5">
            <OpenShiftForm onOpened={() => shift.reload()} />
            {isAdmin ? (
              <TextButton
                tone="muted"
                className="w-full text-center"

                onClick={() => setWithoutShift(true)}
              >
                Sell without a shift (sales won&apos;t be in any drawer count)
              </TextButton>
            ) : null}
          </div>
        </Card>
      </main>
    );
  }

  return <Till shiftOpenedAt={shift.data?.openedAt ?? null} />;
}

/** The slip for a sale made without a connection, worked out here instead of by the server. */
function offlineReceipt(ticket: Ticket, sale: NewSale, saleDate: string, cashierName: string): Receipt {
  return {
    offline: true,
    saleId: 0,
    saleDate,
    cashierName,
    items: ticket.lines.map((line) => ({
      productId: line.product.id,
      productName: line.product.name,
      unit: line.quantity,
      unitPrice: line.product.salePrice ?? 0,
      amount: lineTotal(line),
      imagePath: line.product.imagePath,
      discountAmount: lineDiscount(line),
      promotionAmount: ((line.product.salePrice ?? 0) - unitPrice(line.product)) * line.quantity,
      promotionName: line.product.promoName,
      serials: line.serials,
      warrantyUntil: null,
    })),
    payments: [{ method: "CASH", amount: ticket.total }],
    pointsEarned: 0,
    pointsRedeemed: 0,
    pointsDiscount: 0,
    customerPoints: null,
    branchName: null,
    exchangeOfSaleId: null,
    subtotal: ticket.subtotal,
    discountAmount: ticket.discount,
    discountApprovedBy: null,
    totalAmount: ticket.total,
    paymentMethod: "CASH",
    amountPaid: ticket.total + ticket.change,
    changeAmount: ticket.change,
    status: "COMPLETED",
    taxRate: ticket.taxRate,
    taxAmount: ticket.tax,
    exchangeRate: ticket.exchangeRate,
    totalKhr: ticket.totalKhr,
    amountPaidKhr: sale.amountPaidKhr ?? null,
    changeKhr: ticket.changeKhr,
    customerId: ticket.customer?.id ?? null,
    customerName: ticket.customer?.name ?? null,
    customerPhone: ticket.customer?.phone ?? null,
    refundedAmount: 0,
    refunds: [],
  };
}

function Till({ shiftOpenedAt }: { shiftOpenedAt: string | null }) {
  const { isAdmin, user } = useSession();
  const { settings } = useStoreSettings();
  const toast = useToast();
  const searchRef = useRef<HTMLInputElement>(null);
  const exchange = useExchange();
  const ticket = useTicket(settings, exchange?.credit ?? 0);
  const [holding, setHolding] = useState(false);
  const [showHeld, setShowHeld] = useState(false);
  // One id for as long as the sale stays the same: charging again after "no answer" can't sell it twice.
  const attempt = useRef({ request: "", id: "" });
  const [scanning, setScanning] = useState(false);

  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState<string | null>(null);
  const [inStockOnly, setInStockOnly] = useState(true);
  const [page, setPage] = useState(1);
  const debouncedQuery = useDebounced(query.trim());
  // The API matches every word against brand, model, colour and name, so a brand chip is just another word.
  const searchText = [brand, debouncedQuery].filter(Boolean).join(" ");

  const catalogue = useResource(`${searchText}|${inStockOnly}|${page}`, () =>
    products.search({ q: searchText, inStock: inStockOnly, page, limit: PAGE_SIZE }).catch((error: unknown) => {
      if (isUnreachable(error)) return searchSaved(searchText, inStockOnly, page, PAGE_SIZE);
      throw error;
    }),
  );

  // Keep a copy to sell from if the connection drops.
  useEffect(() => {
    const save = () => void saveForOffline().catch(() => {});
    save();
    const timer = window.setInterval(save, 10 * 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const brands = useResource("brands", () => catalog.brands());
  const khqrStatus = useResource("khqr-status", () => khqrApi.status());
  const khqrEnabled = khqrStatus.data?.enabled ?? false;
  // The sale waiting on a KHQR: fixed when the QR is shown, so the amount paid is the amount sold.
  const [khqrSale, setKhqrSale] = useState<{ sale: NewSale; amount: number } | null>(null);
  // A KHQR the customer paid whose sale didn't save (the dialog was closed, stock ran out...): used next time.
  const [unusedKhqr, setUnusedKhqr] = useState<Khqr | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [charging, setCharging] = useState(false);
  const needsAdmin = useDiscountLimit();
  const [askingAdmin, setAskingAdmin] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  // "/" jumps to the search box from anywhere on the register, like most till software.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || target.closest("input, textarea, select, dialog")) return;
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function add(product: Product, serial?: string) {
    if (!ticket.add(product, serial)) {
      toast(`Only ${product.branchUnit} of ${product.name} in stock.`, "error");
      return;
    }
    setCheckoutError("");
  }

  async function handleSearchKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    const typed = query.trim();
    // Scanners type the code and press Enter faster than the search can run, so look the code up directly.
    if (/^\S{4,}$/.test(typed)) {
      setScanning(true);
      try {
        const product = await products.byBarcode(typed);
        if (!canSell(product)) {
          toast(`${product.name} is ${product.active ? "out of stock" : "discontinued"}.`, "error");
        } else {
          add(product);
        }
        setQuery("");
        return;
      } catch (error) {
        const saved = isUnreachable(error) ? savedByBarcode(typed) : undefined;
        if (saved && canSell(saved)) {
          add(saved);
          setQuery("");
          return;
        }
        if (!isUnreachable(error) && !(error instanceof ApiError && error.status === 404)) {
          toast(errorMessage(error), "error");
          return;
        }
        // Not a barcode: it may be the IMEI of a phone in stock.
        const unit = await findSerial(typed).catch(() => null);
        if (unit) {
          if (unit.status === "IN_STOCK") add(await products.get(unit.productId), unit.serial);
          else toast(`IMEI ${unit.serial} (${unit.productName}) is not in stock.`, "error");
          setQuery("");
          return;
        }
      } finally {
        setScanning(false);
      }
    }
    // With a single match (e.g. a typed model name), Enter puts it straight on the ticket.
    const list = catalogue.data?.list ?? [];
    if (list.length === 1 && canSell(list[0])) {
      add(list[0]);
      setQuery("");
    }
  }

  function pickBrand(name: string | null) {
    setBrand(name);
    setPage(1);
  }

  function finish(result: Receipt) {
    setSheetOpen(false);
    setKhqrSale(null);
    setUnusedKhqr(null);
    setReceipt(result);
    ticket.clear();
    endExchange();
    catalogue.reload();
  }

  /** An ordinary sale, or the second half of an exchange. */
  function submit(sale: NewSale) {
    return exchange
      ? sales.exchange(exchange.saleId, { items: exchange.items, reason: exchange.reason }, sale)
      : sales.create(sale);
  }

  async function resume(held: HeldSale) {
    if (ticket.lines.length > 0) throw new Error("Finish or hold the current sale first.");
    const { cart } = await heldSales.resume(held.id);
    if (!cart) return;
    const saved = JSON.parse(cart) as Parameters<Ticket["restore"]>[0];
    const latest = await Promise.all(saved.lines.map((line) => products.get(line.productId).catch(() => null)));
    const short = ticket.restore(
      saved,
      latest.filter((p) => p !== null),
    );
    if (short.length > 0) toast(`Not enough in stock any more: ${short.join(", ")}.`, "error");
    setShowHeld(false);
  }

  /** No connection: a plain cash sale is kept on this device and sent later. Says why not otherwise. */
  function sellOffline(sale: NewSale): string {
    if (exchange || sale.paymentMethod !== "CASH" || sale.otherPayments || sale.redeemPoints || sale.saleDate) {
      return "No connection. Only a plain cash sale can be made offline: no card, QR, points or exchange.";
    }
    if (sale.discountApproval) return "No connection. A discount that needs an admin can't be approved offline.";
    const now = new Date();
    const saleDate = `${toIsoDate(now)}T${now.toTimeString().slice(0, 8)}`;
    try {
      queueSale({
        id: sale.clientId!,
        username: user!.username,
        sale: { ...sale, offline: true, saleDate },
        total: ticket.total,
        items: ticket.lines.map((line) => `${line.quantity} × ${line.product.name}`).join(", "),
      });
    } catch {
      return "This device's storage is full, so the sale can't be kept. Write it down instead.";
    }
    finish(offlineReceipt(ticket, sale, saleDate, user!.fullName || user!.username));
    return "";
  }

  async function charge(approval?: Approval) {
    setCheckoutError("");
    if (!approval && needsAdmin(ticket.beforeDiscounts, ticket.givenByHand)) {
      setAskingAdmin(true);
      return;
    }
    const plain = ticket.toRequest();
    const request = JSON.stringify(plain);
    if (attempt.current.request !== request) attempt.current = { request, id: newClientId() };
    const sale: NewSale = {
      ...plain,
      clientId: attempt.current.id,
      ...(approval ? { discountApproval: approval } : {}),
    };
    const qrAmount = ticket.qrAmount;
    const usePaid = qrAmount > 0 && unusedKhqr !== null && unusedKhqr.amount === qrAmount;
    if (qrAmount > 0 && khqrEnabled && !usePaid) {
      setSheetOpen(false);
      setKhqrSale({ sale, amount: qrAmount });
      return;
    }
    setCharging(true);
    try {
      finish(await submit(usePaid ? withKhqr(sale, unusedKhqr) : sale));
    } catch (error) {
      if (isUnreachable(error)) {
        setCheckoutError(sellOffline(sale));
        return;
      }
      setCheckoutError(errorMessage(error));
      if (error instanceof ApiError && error.status === 409) {
        // A price changed since it was put on the ticket: show the new one.
        const latest = await Promise.all(ticket.lines.map((l) => products.get(l.product.id).catch(() => null)));
        ticket.refresh(latest.filter((p) => p !== null));
      }
    } finally {
      setCharging(false);
    }
  }

  const panel = (
    <TicketPanel
      ticket={ticket}
      canBackdate={isAdmin}
      charging={charging}
      error={
        checkoutError ||
        (unusedKhqr
          ? `The customer already paid ${formatMoney(unusedKhqr.amount)} by KHQR (payment #${unusedKhqr.id}). Charge the same amount by QR to finish the sale without paying again.`
          : "")
      }
      onHold={exchange ? undefined : () => setHolding(true)}
      onCharge={() => charge()}
      khqr={khqrEnabled}
    />
  );
  const pagination = catalogue.data?.pagination;
  const brandList = brands.data?.list ?? [];

  return (
    <div
      className={cx(
        "mx-auto grid max-w-[1400px] gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_400px] lg:p-8",
        ticket.lines.length > 0 && "pb-28 lg:pb-8",
      )}
    >
      <section className="min-w-0">
        {exchange ? (
          <Notice tone="warn" className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <span>
              Exchange for sale #{exchange.saleId}: {formatMoney(exchange.credit)} towards what the customer takes. The
              returned goods go back into stock when you charge.
            </span>
            <Button size="sm" onClick={endExchange}>
              Cancel exchange
            </Button>
          </Notice>
        ) : null}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="relative min-w-60 flex-1">
            <span className="sr-only">{t("Search or scan a barcode")}</span>
            <BarcodeIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              autoFocus
              onKeyDown={handleSearchKey}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder={t("Search or scan a barcode")}
              aria-busy={scanning || undefined}
              className="h-12 w-full rounded-xl border border-line bg-surface pr-12 pl-12 text-base shadow-card focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none"
            />
            <kbd className="pointer-events-none absolute top-1/2 right-3.5 hidden -translate-y-1/2 rounded-md border border-line bg-page px-1.5 text-xs text-muted sm:block">
              /
            </kbd>
          </label>

          <Checkbox
            className="h-12 px-1"
            checked={inStockOnly}
            onChange={(event) => {
              setInStockOnly(event.target.checked);
              setPage(1);
            }}
          >
            {t("In stock only")}
          </Checkbox>

          <Button variant="ghost" onClick={() => setShowHeld(true)}>
            Held sales
          </Button>

          {shiftOpenedAt ? (
            <Link
              href="/shifts"
              className="flex h-12 items-center gap-2 rounded-xl px-2 text-sm font-medium text-muted hover:text-ink"
            >
              <DrawerIcon className="size-[18px] text-brand" />
              {t("Shift since")} {formatTime(shiftOpenedAt)}
            </Link>
          ) : null}
        </div>

        {brandList.length > 0 ? (
          <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            <BrandChip active={brand === null} onClick={() => pickBrand(null)}>
              {t("All brands")}
            </BrandChip>
            {brandList.map((b) => (
              <BrandChip key={b.id} active={brand === b.name} onClick={() => pickBrand(b.name)}>
                {b.name}
              </BrandChip>
            ))}
          </div>
        ) : null}

        <ErrorNote>{catalogue.error}</ErrorNote>

        {catalogue.data && catalogue.data.list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
            <p className="font-semibold">No products match “{searchText || "anything"}”.</p>
            <Text tone="muted" className="mt-1">
              {inStockOnly
                ? "Untick “In stock only” to include sold-out items."
                : "Check the spelling or pick another brand."}
            </Text>
          </div>
        ) : (
          <ul
            className={cx(
              "grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-4",
              catalogue.loading && catalogue.data && "opacity-60",
            )}
          >
            {(catalogue.data?.list ?? []).map((product) => (
              <li key={product.id}>
                <ProductCard product={product} inCart={ticket.quantityOf(product.id)} onAdd={() => add(product)} />
              </li>
            ))}
            {!catalogue.data && catalogue.loading
              ? Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className="h-64 animate-pulse rounded-2xl bg-surface" />
                ))
              : null}
          </ul>
        )}

        {pagination ? (
          <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} />
        ) : null}
      </section>

      {/* Desktop: the ticket sits beside the products. */}
      <aside className="no-print hidden lg:block">
        <div className="sticky top-24 h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-5 pb-4 shadow-card">
          {panel}
        </div>
      </aside>

      {/* Phones and tablets: a sale bar above the tabs opens the ticket as a sheet. */}
      {ticket.lines.length > 0 ? (
        <div className="no-print fixed inset-x-0 bottom-[68px] z-20 p-3 lg:hidden">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex w-full items-center gap-3 rounded-2xl bg-brand px-4 py-3.5 text-white shadow-raised"
          >
            <span className="relative">
              <CartIcon className="size-6" />
              <span className="absolute -top-2 -right-2 grid min-w-5 place-items-center rounded-full bg-white px-1 text-xs font-bold text-brand-strong">
                {ticket.itemCount}
              </span>
            </span>
            <span className="flex-1 text-left font-semibold">{t("Review sale")}</span>
            <span className="text-lg font-bold">{formatMoney(ticket.total)}</span>
          </button>
        </div>
      ) : null}

      <Dialog open={sheetOpen} onClose={() => setSheetOpen(false)} title="Checkout" variant="sheet">
        {panel}
      </Dialog>

      <DiscountApprovalDialog
        open={askingAdmin}
        discount={ticket.givenByHand}
        onClose={() => setAskingAdmin(false)}
        onApproved={(approval) => {
          setAskingAdmin(false);
          void charge(approval);
        }}
      />

      <Dialog open={khqrSale !== null} onClose={() => setKhqrSale(null)} title="Scan to pay" width="max-w-sm">
        {khqrSale ? (
          <RegisterKhqr
            sale={khqrSale.sale}
            submit={submit}
            amount={khqrSale.amount}
            onPaid={setUnusedKhqr}
            onDone={finish}
            onCancel={() => setKhqrSale(null)}
          />
        ) : null}
      </Dialog>

      <HoldDialog
        open={holding}
        ticket={ticket}
        onClose={() => setHolding(false)}
        onHeld={() => {
          setHolding(false);
          setSheetOpen(false);
          ticket.clear();
        }}
      />
      <HeldSalesDialog open={showHeld} onClose={() => setShowHeld(false)} onResume={resume} />

      <Dialog open={receipt !== null} onClose={() => setReceipt(null)} title="Sale complete" width="max-w-sm">
        {receipt ? (
          <div className="space-y-5">
            {receipt.changeAmount ? (
              <Notice tone="go">
                {t("Give")} <strong>{formatMoney(receipt.changeAmount)}</strong>
                {receipt.changeKhr ? (
                  <>
                    {" "}
                    {t("or")} <strong>{formatRiel(receipt.changeKhr)}</strong>
                  </>
                ) : null}{" "}
                {t("in change.")}
              </Notice>
            ) : null}
            <div className="rounded-xl bg-page py-4">
              <ReceiptSlip receipt={receipt} />
            </div>
            <div className="no-print flex gap-2">
              <Button onClick={() => window.print()} className="flex-1">
                Print receipt
              </Button>
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  setReceipt(null);
                  searchRef.current?.focus();
                }}
              >
                New sale
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

function BrandChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "h-9 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors",
        active ? "border-ink bg-ink text-white" : "border-line bg-surface text-ink-soft hover:border-line-strong",
      )}
    >
      {children}
    </button>
  );
}

/** Puts the payment on the part of the sale that is paid by QR. */
function withKhqr(sale: NewSale, payment: Khqr): NewSale {
  if (sale.paymentMethod === "QR") return { ...sale, amountPaid: payment.amount, khqrPaymentId: payment.id };
  return {
    ...sale,
    otherPayments: sale.otherPayments?.map((p) => (p.method === "QR" ? { ...p, khqrPaymentId: payment.id } : p)),
  };
}

/**
 * The customer scans a KHQR for the total. Once Bakong confirms it the sale is rung up with that payment.
 * If ringing up fails after payment (say, stock ran out), the payment is kept and the cashier can try again.
 */
function RegisterKhqr({
  sale,
  submit,
  amount,
  onPaid,
  onDone,
  onCancel,
}: {
  sale: NewSale;
  submit: (sale: NewSale) => Promise<Receipt>;
  amount: number;
  onPaid: (payment: Khqr) => void;
  onDone: (receipt: Receipt) => void;
  onCancel: () => void;
}) {
  const [paid, setPaid] = useState<Khqr | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const khqr = useKhqrPayment({
    create: () => khqrApi.create(amount),
    check: (payment) => khqrApi.get(payment.id),
    onPaid: (payment) => {
      setPaid(payment);
      onPaid(payment);
      void ringUp(payment);
    },
  });
  const { start } = khqr;

  useEffect(() => {
    start();
  }, [start]);

  async function ringUp(payment: Khqr) {
    setSaving(true);
    setSaveError("");
    try {
      onDone(await submit(withKhqr(sale, payment)));
    } catch (error) {
      setSaveError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <KhqrPanel khqr={khqr} onCancel={paid ? undefined : onCancel} />
      {paid ? (
        <div className="space-y-2">
          <Notice tone="go" className="text-center font-semibold">
            Paid {formatMoney(paid.amount)}
            {saving ? ". Saving the sale…" : saveError ? ", but the sale wasn't saved." : "."}
          </Notice>
          {saveError ? (
            <>
              <ErrorNote>{saveError}</ErrorNote>
              <Button variant="primary" className="w-full" busy={saving} onClick={() => ringUp(paid)}>
                Try saving the sale again
              </Button>
              <Text tone="muted" size="sm">
                The money has arrived. If the ticket can&apos;t be sold as it is, note KHQR payment #{paid.id} and
                refund the customer.
              </Text>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

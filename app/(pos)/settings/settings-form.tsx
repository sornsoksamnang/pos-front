"use client";

import { useState } from "react";
import { useStoreSettings } from "@/components/store-settings";
import { useToast } from "@/components/toast";
import { Button, Card, ErrorNote, Field, Page, PageHeader, Spinner } from "@/components/ui";
import { settings as settingsApi } from "@/lib/endpoints";
import { formatDateTime, formatMoney, formatRiel, toRiel } from "@/lib/format";
import type { StoreSettings } from "@/lib/types";
import { useAction } from "@/lib/use-submit";

export function SettingsForm() {
  const { settings } = useStoreSettings();
  if (!settings) {
    return (
      <main className="grid place-items-center p-16 text-muted">
        <Spinner />
      </main>
    );
  }
  // Keyed on the saved time so the form starts again from what the server stored.
  return <Form key={settings.updatedAt ?? "new"} saved={settings} />;
}

function Form({ saved }: { saved: StoreSettings }) {
  const { reload } = useStoreSettings();
  const toast = useToast();
  const [form, setForm] = useState({
    storeName: saved.storeName,
    address: saved.address ?? "",
    phone: saved.phone ?? "",
    receiptFooter: saved.receiptFooter ?? "",
    taxRate: String(saved.taxRate),
    exchangeRate: String(saved.exchangeRate),
    maxCashierDiscount: String(saved.maxCashierDiscount),
    pointsPerDollar: String(saved.pointsPerDollar),
    pointValue: String(saved.pointValue),
  });
  const { busy, error, act } = useAction();

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const taxRate = Number(form.taxRate);
  const rate = Number(form.exchangeRate);
  const exampleTax = Number.isFinite(taxRate) ? Math.round(taxRate * 100) / 100 : 0;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    await act(async () => {
      await settingsApi.update({
        storeName: form.storeName,
        address: form.address,
        phone: form.phone,
        receiptFooter: form.receiptFooter,
        taxRate,
        exchangeRate: rate,
        maxCashierDiscount: Number(form.maxCashierDiscount),
        pointsPerDollar: Number(form.pointsPerDollar),
        pointValue: Number(form.pointValue),
      });
      toast("Settings saved. New sales use them straight away.");
      reload();
    });
  }

  return (
    <Page width="form">
      <PageHeader
        title="Store settings"
        description={saved.updatedAt ? `Last changed ${formatDateTime(saved.updatedAt)}.` : "Printed on every receipt."}
      />

      <form onSubmit={save} className="space-y-5">
        <Card title="On the receipt">
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
            <Field label="Store name" required maxLength={120} value={form.storeName} onChange={set("storeName")} />
            <Field label="Phone" maxLength={40} value={form.phone} onChange={set("phone")} inputMode="tel" />
            <Field
              label="Address"
              className="sm:col-span-2"
              maxLength={255}
              value={form.address}
              onChange={set("address")}
            />
            <Field
              label="Message at the bottom"
              className="sm:col-span-2"
              maxLength={255}
              placeholder="Thank you for shopping with us."
              hint="Returns policy, Wi-Fi password, social media… Leave empty for the default thank-you line."
              value={form.receiptFooter}
              onChange={set("receiptFooter")}
            />
          </div>
        </Card>

        <Card title="Tax and currency">
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
            <Field
              label="VAT (%)"
              type="number"
              min={0}
              max={30}
              step="0.01"
              required
              value={form.taxRate}
              onChange={set("taxRate")}
              hint={
                exampleTax > 0
                  ? `Added after the discount: a ${formatMoney(100)} sale comes to ${formatMoney(100 + exampleTax)}.`
                  : "0 means no tax line on receipts."
              }
            />
            <Field
              label="Riel for 1 US dollar"
              type="number"
              min={1}
              step="1"
              required
              value={form.exchangeRate}
              onChange={set("exchangeRate")}
              hint={
                rate > 0
                  ? `${formatMoney(10)} shows as ${formatRiel(toRiel(10, rate))}. Riel is rounded to the nearest 100.`
                  : undefined
              }
            />
          </div>
        </Card>

        <Card title="Discounts">
          <div className="px-5 pb-5">
            <Field
              label="Biggest discount a cashier can give (%)"
              type="number"
              min={0}
              max={100}
              step="0.01"
              required
              value={form.maxCashierDiscount}
              onChange={set("maxCashierDiscount")}
              hint="Above this, an admin types their password at the register. 100 means no limit."
            />
          </div>
        </Card>

        <Card title="Points">
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
            <Field
              label="Points for each dollar spent"
              type="number"
              min={0}
              max={1000}
              step="0.01"
              required
              value={form.pointsPerDollar}
              onChange={set("pointsPerDollar")}
              hint="0 turns points off."
            />
            <Field
              label="One point is worth ($)"
              type="number"
              min={0.0001}
              max={100}
              step="0.0001"
              required
              value={form.pointValue}
              onChange={set("pointValue")}
              hint={
                Number(form.pointsPerDollar) > 0
                  ? `Spending ${formatMoney(100)} earns ${formatMoney(100 * Number(form.pointsPerDollar) * Number(form.pointValue))} off a later sale.`
                  : undefined
              }
            />
          </div>
        </Card>

        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <div className="flex justify-end">
          <Button type="submit" variant="primary" busy={busy}>
            Save settings
          </Button>
        </div>
      </form>
    </Page>
  );
}

"use client";

import { useState } from "react";
import { DateRangePicker } from "@/components/date-range";
import { useToast } from "@/components/toast";
import { Button, Checkbox, Dialog, EmptyRow, ErrorNote, Field, Page, PageHeader, Table, Text } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { expenses, type DateRange } from "@/lib/endpoints";
import { daysAgo, formatDay, formatMoney } from "@/lib/format";
import { useResource } from "@/lib/use-resource";
import { useSubmit } from "@/lib/use-submit";

export function Expenses() {
  const [range, setRange] = useState<DateRange>(() => ({ from: daysAgo(29), to: daysAgo(0) }));
  const [adding, setAdding] = useState(false);
  const list = useResource(`${range.from}|${range.to}`, () => expenses.list(range));
  const toast = useToast();
  const total = (list.data ?? []).reduce((sum, e) => sum + e.amount, 0);

  async function remove(id: number, what: string) {
    if (!window.confirm(`Delete the expense "${what}"?`)) return;
    try {
      await expenses.remove(id);
      list.reload();
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  }

  return (
    <Page>
      <PageHeader
        title="Expenses"
        description={`Rent, power, wages… ${formatMoney(total)} in these days, taken off profit in Reports.`}
      >
        <DateRangePicker value={range} onChange={setRange} />
        <Button variant="primary" onClick={() => setAdding(true)}>
          Add expense
        </Button>
      </PageHeader>
      <ErrorNote>{list.error}</ErrorNote>
      <Table
        head={
          <>
            <th>Date</th>
            <th>Category</th>
            <th>Note</th>
            <th className="hidden md:table-cell">Name</th>
            <th className="text-right">Amount</th>
            <th className="sr-only">Actions</th>
          </>
        }
      >
        {list.data?.map((e) => (
          <tr key={e.id}>
            <td>{formatDay(e.spentOn)}</td>
            <td className="font-medium">{e.category}</td>
            <td className="text-muted">
              {[e.note, e.fromDrawer ? "paid from the drawer" : null].filter(Boolean).join(", ")}
            </td>
            <td className="hidden text-muted md:table-cell">{e.userName}</td>
            <td className="text-right font-semibold">{formatMoney(e.amount)}</td>
            <td className="text-right">
              {e.fromDrawer ? null : (
                <Button size="sm" variant="ghost" onClick={() => remove(e.id, e.category)}>
                  Remove
                </Button>
              )}
            </td>
          </tr>
        ))}
        {list.data?.length === 0 ? <EmptyRow colSpan={6}>No expenses in this period.</EmptyRow> : null}
      </Table>
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add expense">
        <ExpenseForm
          onDone={() => {
            setAdding(false);
            list.reload();
          }}
        />
      </Dialog>
    </Page>
  );
}

function ExpenseForm({ onDone }: { onDone: () => void }) {
  const { busy, error, run } = useSubmit();
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        run(
          () =>
            expenses.add({
              spentOn: String(form.get("date")),
              category: String(form.get("category")),
              amount: Number(form.get("amount")),
              note: String(form.get("note")) || undefined,
              fromDrawer: form.get("drawer") === "on",
            }),
          "Expense added.",
          onDone,
        );
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount" name="amount" type="number" min={0.01} step={0.01} required autoFocus />
        <Field label="Date" name="date" type="date" max={daysAgo(0)} defaultValue={daysAgo(0)} required />
      </div>
      <Field
        label="Category"
        name="category"
        required
        maxLength={60}
        list="expense-categories"
        placeholder="e.g. Rent"
      />
      <datalist id="expense-categories">
        {["Rent", "Electricity", "Water", "Internet", "Wages", "Transport", "Repairs", "Marketing"].map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <Field label="Note" name="note" maxLength={255} />
      <Checkbox name="drawer">Paid with cash from my open drawer</Checkbox>
      <Text tone="muted" size="sm">
        Stock you buy to sell isn&apos;t an expense here: its cost is already in the profit report.
      </Text>
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" variant="primary" className="w-full" busy={busy}>
        Add expense
      </Button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { useSession } from "@/components/session-provider";
import { CloseShiftForm, MoveCashForm, OpenShiftForm } from "@/components/shift-forms";
import { useToast } from "@/components/toast";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Dialog,
  EmptyRow,
  ErrorNote,
  Page,
  PageHeader,
  Pager,
  Spinner,
  Stat,
  Table,
  Text,
} from "@/components/ui";
import { shifts } from "@/lib/endpoints";
import { formatDateTime, formatMoney, formatRiel, formatTime } from "@/lib/format";
import type { Shift } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

export function Shifts() {
  const { isAdmin } = useSession();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [closing, setClosing] = useState<Shift | null>(null);
  const [moving, setMoving] = useState<"IN" | "OUT" | null>(null);
  const [cashOf, setCashOf] = useState<Shift | null>(null);
  const current = useResource("shift-current", () => shifts.current());
  const history = useResource(`shifts-${page}`, () => shifts.list(page));

  function reloadAll() {
    current.reload();
    history.reload();
  }

  function closed(shift: Shift) {
    setClosing(null);
    reloadAll();
    const d = shift.difference ?? 0;
    toast(
      d === 0
        ? "Shift closed. The drawer matches."
        : d > 0
          ? `Shift closed, ${formatMoney(d)} over.`
          : `Shift closed, ${formatMoney(-d)} short.`,
      d < 0 ? "error" : undefined,
    );
  }

  const rows = history.data?.list ?? [];
  const pagination = history.data?.pagination;
  const open = current.data;

  return (
    <Page>
      <PageHeader
        title="Shifts"
        description="Open the drawer with a count, close it with a count, and see if the cash adds up."
      />

      <div className="mb-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card title={open ? "Your shift is open" : "Start your shift"}>
          <div className="px-5 pb-5">
            {current.loading && !current.data ? (
              <Spinner />
            ) : open ? (
              <div className="space-y-4">
                <Text tone="muted">
                  Since {formatTime(open.openedAt)} with {formatMoney(open.openingCash)} in the drawer.
                </Text>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => setClosing(open)}>
                    Count and close
                  </Button>
                  <Button onClick={() => setMoving("IN")}>Cash in</Button>
                  <Button onClick={() => setMoving("OUT")}>Cash out</Button>
                  <ButtonLink href="/register" variant="ghost">
                    Go to the register
                  </ButtonLink>
                </div>
              </div>
            ) : (
              <OpenShiftForm
                onOpened={(shift) => {
                  toast(`Shift open with ${formatMoney(shift.openingCash)}.`);
                  reloadAll();
                }}
              />
            )}
          </div>
        </Card>

        {open ? (
          <Card title="So far">
            <dl className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-3">
              <Stat label="Sales" value={String(open.numberOfSales)} note={formatMoney(open.salesTotal)} />
              <Stat label="Cash taken" value={formatMoney(open.cashSales)} />
              <Stat label="Cash refunded" value={formatMoney(open.cashRefunds)} />
              <Stat label="Put in" value={formatMoney(open.cashIn)} />
              <Stat label="Taken out" value={formatMoney(open.cashOut)} />
              <Stat label="Should be in the drawer" value={formatMoney(open.expectedCash)} highlight />
            </dl>
          </Card>
        ) : (
          <Card title="How it works">
            <ol className="list-decimal space-y-1.5 px-5 pb-5 pl-10 text-muted">
              <li>Count the float and open your shift.</li>
              <li>
                Every sale you ring up is added to your drawer; card and QR sales are listed but don&apos;t count as
                cash.
              </li>
              <li>At the end, count dollars and riel. The app shows whether the drawer is over or short.</li>
            </ol>
          </Card>
        )}
      </div>

      <h2 className="mb-3 text-lg font-semibold">{isAdmin ? "All shifts" : "Your shifts"}</h2>
      <ErrorNote>{history.error}</ErrorNote>
      <Table
        head={
          <>
            {isAdmin ? <th>Cashier</th> : null}
            <th>Opened</th>
            <th className="hidden md:table-cell">Closed</th>
            <th className="text-right">Sales</th>
            <th className="text-right">Expected</th>
            <th className="text-right">Counted</th>
            <th>Result</th>
          </>
        }
      >
        {rows.map((shift) => (
          <tr key={shift.id}>
            {isAdmin ? <td className="font-semibold">{shift.cashierName}</td> : null}
            <td className="text-muted">{formatDateTime(shift.openedAt)}</td>
            <td className="hidden text-muted md:table-cell">{shift.closedAt ? formatDateTime(shift.closedAt) : "–"}</td>
            <td className="text-right tabular-nums">
              {shift.numberOfSales}
              <Text as="span" tone="muted" size="xs" className="block">
                {formatMoney(shift.salesTotal)}
              </Text>
            </td>
            <td className="text-right tabular-nums">
              {formatMoney(shift.expectedCash)}
              {shift.cashIn > 0 || shift.cashOut > 0 ? (
                <button
                  type="button"
                  onClick={() => setCashOf(shift)}
                  className="ml-auto block text-xs font-semibold text-brand-strong hover:underline"
                >
                  Cash in / out
                </button>
              ) : null}
            </td>
            <td className="text-right tabular-nums">
              {shift.countedCash != null ? formatMoney(shift.countedCash) : "–"}
              {shift.countedKhr ? (
                <Text as="span" tone="muted" size="xs" className="block">
                  {formatMoney(shift.countedUsd)} + {formatRiel(shift.countedKhr)}
                </Text>
              ) : null}
            </td>
            <td>
              <ShiftResult shift={shift} />
              {shift.note ? (
                <Text tone="muted" size="xs" className="mt-1 max-w-56">
                  {shift.note}
                </Text>
              ) : null}
              {isAdmin && !shift.closedAt && shift.id !== open?.id ? (
                <Button size="sm" variant="ghost" className="mt-1" onClick={() => setClosing(shift)}>
                  Close for them
                </Button>
              ) : null}
            </td>
          </tr>
        ))}
        {history.data && rows.length === 0 ? <EmptyRow colSpan={isAdmin ? 7 : 6}>No shifts yet.</EmptyRow> : null}
      </Table>
      {pagination ? <Pager page={pagination.pageNumber} totalPages={pagination.totalPages} onChange={setPage} /> : null}

      <Dialog
        open={moving !== null}
        onClose={() => setMoving(null)}
        title={moving === "IN" ? "Put cash in the drawer" : "Take cash out of the drawer"}
      >
        {moving ? (
          <MoveCashForm
            type={moving}
            onCancel={() => setMoving(null)}
            onMoved={(shift) => {
              setMoving(null);
              reloadAll();
              toast(`Saved. The drawer should hold ${formatMoney(shift.expectedCash)}.`);
            }}
          />
        ) : null}
      </Dialog>

      <Dialog open={cashOf !== null} onClose={() => setCashOf(null)} title="Cash in and out">
        {cashOf ? <CashList shiftId={cashOf.id} /> : null}
      </Dialog>

      <Dialog
        open={closing !== null}
        onClose={() => setClosing(null)}
        title={closing && closing.id !== open?.id ? `Close ${closing.cashierName}'s shift` : "Close your shift"}
      >
        {closing ? <CloseShiftForm shift={closing} onClosed={closed} onCancel={() => setClosing(null)} /> : null}
      </Dialog>
    </Page>
  );
}

function CashList({ shiftId }: { shiftId: number }) {
  const list = useResource(`shift-cash-${shiftId}`, () => shifts.cash(shiftId));
  if (!list.data) return list.error ? <ErrorNote>{list.error}</ErrorNote> : <Spinner />;
  return (
    <ul className="divide-y divide-line text-sm">
      {list.data.map((c) => (
        <li key={c.id} className="flex justify-between gap-4 py-2.5">
          <span>
            <span className="font-semibold">{c.reason}</span>
            <Text tone="muted">
              {formatDateTime(c.createdAt)}
              {c.userName ? `, ${c.userName}` : ""}
            </Text>
          </span>
          <Text tone={c.type === "IN" ? "go" : "stop"} weight="bold">
            {c.type === "IN" ? "+" : "−"}
            {formatMoney(c.amount)}
          </Text>
        </li>
      ))}
    </ul>
  );
}

function ShiftResult({ shift }: { shift: Shift }) {
  if (!shift.closedAt) return <Badge tone="go">Open</Badge>;
  const d = shift.difference ?? 0;
  if (d === 0) return <Badge tone="go">Matches</Badge>;
  return d > 0 ? <Badge tone="warn">{formatMoney(d)} over</Badge> : <Badge tone="stop">{formatMoney(-d)} short</Badge>;
}

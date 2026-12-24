"use client";

import { useEffect, useState } from "react";
import { errorMessage } from "@/lib/api";
import { shop } from "@/lib/endpoints";
import { formatDateTime, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { removeQueued, sendQueued, useQueuedSales } from "@/lib/offline";
import { useReachable } from "@/lib/reachable";
import { useCurrentUser } from "./session-provider";
import { useToast } from "./toast";
import { Button, Dialog, ErrorNote, Text } from "./ui";

/** Registers the service worker, so the register opens without a connection. Only in a real build. */
function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const files = performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((name) => name.startsWith(`${location.origin}/_next/static/`));
        registration.active?.postMessage({ keep: ["/register", ...files] });
      })
      .catch(() => {});
  }, []);
}

/** Says when there's no connection, and sends the sales made meanwhile once it's back. */
export function OfflineBar() {
  useServiceWorker();
  const { user } = useCurrentUser();
  const toast = useToast();
  const reachable = useReachable();
  const queue = useQueuedSales();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const waiting = queue.some((entry) => entry.username === user.username && !entry.error);

  useEffect(() => {
    if (reachable && !waiting) return;
    async function retry() {
      try {
        await shop.info();
        const sent = await sendQueued(user.username);
        if (sent > 0) toast(`${sent} offline ${sent === 1 ? "sale" : "sales"} sent.`);
      } catch {
        // Still no connection: the timer tries again.
      }
    }
    void retry();
    const timer = window.setInterval(retry, 15_000);
    return () => window.clearInterval(timer);
  }, [reachable, waiting, user.username, toast]);

  async function again(id: string) {
    setBusy(id);
    try {
      if ((await sendQueued(user.username, id)) > 0) toast("Sale sent.");
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setBusy("");
    }
  }

  if (reachable && queue.length === 0) return null;
  const refused = queue.filter((entry) => entry.error).length;

  return (
    <div className="no-print border-b border-line bg-warn-soft text-sm text-warn" role="status">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-2 sm:px-6">
        <span className="font-semibold">
          {reachable ? "" : `${t("No connection. Cash sales still work and are sent later.")} `}
          {queue.length > 0 ? `${t("Offline sales waiting")}: ${queue.length}. ` : ""}
          {refused > 0 ? `${t("Need attention")}: ${refused}.` : ""}
        </span>
        {queue.length > 0 ? (
          <Button size="sm" onClick={() => setOpen(true)}>
            Show
          </Button>
        ) : null}
      </div>
      <Dialog open={open && queue.length > 0} onClose={() => setOpen(false)} title="Offline sales">
        <ul className="divide-y divide-line text-ink">
          {queue.map((entry) => (
            <li key={entry.id} className="space-y-2 py-3">
              <div className="flex justify-between gap-3 font-semibold">
                <span>{entry.sale.saleDate ? formatDateTime(entry.sale.saleDate) : ""}</span>
                <span>{formatMoney(entry.total)}</span>
              </div>
              <Text tone="muted">{entry.items}</Text>
              {entry.username !== user.username ? (
                <Text tone="muted">Sold by {entry.username}. It&apos;s sent when they sign in on this device.</Text>
              ) : entry.error ? (
                <>
                  <ErrorNote>{entry.error}</ErrorNote>
                  <div className="flex gap-2">
                    <Button size="sm" busy={busy === entry.id} onClick={() => again(entry.id)}>
                      Try again
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove this ${formatMoney(entry.total)} sale? It was never saved on the server, so it won't be in any report.`,
                          )
                        ) {
                          removeQueued(entry.id);
                        }
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </>
              ) : (
                <Text tone="muted">Waiting for a connection.</Text>
              )}
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  );
}

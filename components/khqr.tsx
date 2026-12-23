"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type { Khqr } from "@/lib/types";
import { Button, cx, ErrorNote, Spinner, Text } from "./ui";

/** How often the page asks the server; the server itself asks Bakong far less often (pos.bakong.check-every). */
const POLL_MS = 5_000;
/** After the QR runs out, a payment made at the last second can still arrive; the server waits this long too. */
const GRACE_SECONDS = 150;

/**
 * Shows a KHQR and waits for Bakong to confirm it.
 * `create` makes (or fetches) the QR, `check` asks the server whether it has been paid.
 */
export function useKhqrPayment({
  create,
  check,
  onPaid,
}: {
  create: () => Promise<Khqr>;
  check: (payment: Khqr) => Promise<Khqr>;
  onPaid: (payment: Khqr) => void;
}) {
  // The QR with the moment it arrived: the countdown runs from the server's secondsLeft, not the browser's clock.
  const [shown, setShown] = useState<{ payment: Khqr; at: number } | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const latest = useRef({ create, check, onPaid });
  const current = useRef<Khqr | null>(null);
  const reported = useRef<number | null>(null);

  useEffect(() => {
    latest.current = { create, check, onPaid };
  });

  const show = useCallback((payment: Khqr) => {
    const at = Date.now();
    current.current = payment;
    setNow(at);
    setShown({ payment, at });
    if (payment.status === "PAID" && reported.current !== payment.id) {
      reported.current = payment.id;
      latest.current.onPaid(payment);
    }
  }, []);

  const start = useCallback(async () => {
    setStarting(true);
    setError("");
    try {
      show(await latest.current.create());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setStarting(false);
    }
  }, [show]);

  const payment = shown?.payment ?? null;
  const elapsed = shown ? Math.max(0, Math.floor((now - shown.at) / 1000)) : 0;
  const secondsLeft = payment ? Math.max(0, payment.secondsLeft - elapsed) : 0;
  const overdue = payment ? Math.max(0, elapsed - payment.secondsLeft) : 0;
  // Stop asking once the server would have given up on the QR too.
  const waiting = payment?.status === "PENDING" && overdue < GRACE_SECONDS;
  const paymentId = payment?.id;

  useEffect(() => {
    if (!waiting) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1_000);
    let busy = false;
    const poll = window.setInterval(async () => {
      const asked = current.current;
      if (busy || document.hidden || !asked) return;
      busy = true;
      try {
        const next = await latest.current.check(asked);
        setError("");
        // Only a changed answer replaces the QR on screen, so the countdown isn't restarted by every poll.
        if (current.current?.id === next.id && next.status !== current.current.status) show(next);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        busy = false;
      }
    }, POLL_MS);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(poll);
    };
  }, [waiting, paymentId, show]);

  const expired =
    payment !== null && (payment.status === "EXPIRED" || (payment.status === "PENDING" && secondsLeft === 0));

  return {
    payment,
    error,
    starting,
    secondsLeft,
    /** The QR can't be paid any more: offer a new one. */
    expired,
    /** Still asking the server, after the QR ran out, in case a last-second payment arrives. */
    lastChecks: expired && waiting,
    start,
    reset: () => {
      current.current = null;
      setShown(null);
      setError("");
    },
  };
}

export type KhqrPayment = ReturnType<typeof useKhqrPayment>;

/** The QR text drawn as an SVG image; nothing is fetched from elsewhere. */
function useQrImage(text: string) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    QRCode.toString(text, {
      type: "svg",
      margin: 0,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((svg) => !cancelled && setSrc(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`))
      .catch(() => !cancelled && setSrc(null));
    return () => {
      cancelled = true;
    };
  }, [text]);
  return src;
}

function countdown(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** A KHQR card in the familiar red-topped layout: scan with any Bakong member bank's app. */
export function KhqrCard({
  payment,
  secondsLeft,
  expired,
  hideCountdown,
}: {
  payment: Khqr;
  secondsLeft: number;
  expired: boolean;
  /** For when the page shows its own countdown next to the card. */
  hideCountdown?: boolean;
}) {
  const src = useQrImage(payment.qr);
  const paid = payment.status === "PAID";

  return (
    <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-2xl bg-white text-[#1b2230] shadow-raised ring-1 ring-black/5">
      <div className="relative flex h-12 items-center justify-center bg-[#e1232e]">
        <span className="text-lg font-extrabold tracking-[0.2em] text-white">KHQR</span>
        {/* The notch the KHQR card layout has in its header's corner. */}
        <span
          aria-hidden
          className="absolute right-0 bottom-0 size-5 translate-x-1/2 translate-y-1/2 rotate-45 bg-white"
        />
      </div>
      <div className="px-6 pt-4 pb-3">
        <p className="truncate text-sm font-medium text-[#667085]">{payment.merchantName}</p>
        <p className="text-2xl font-bold tabular-nums">
          {formatMoney(payment.amount)} <span className="text-sm font-semibold text-[#667085]">{payment.currency}</span>
        </p>
      </div>
      <div aria-hidden className="border-t border-dashed border-[#d0d5dd]" />
      <div className="relative p-6">
        <div className={cx("aspect-square transition", (expired || paid) && "opacity-15 blur-[2px]")}>
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- a generated data: URL, not a remote image
            <img src={src} alt={`KHQR code to pay ${formatMoney(payment.amount)}`} className="size-full" />
          ) : (
            <div className="grid size-full place-items-center">
              <Spinner />
            </div>
          )}
        </div>
        {paid ? (
          <div className="absolute inset-0 grid place-items-center">
            <span className="grid size-20 place-items-center rounded-full bg-[#0a9467] text-4xl text-white shadow-raised">
              ✓
            </span>
          </div>
        ) : expired ? (
          <p className="absolute inset-0 grid place-items-center px-8 text-center font-semibold">This QR has run out</p>
        ) : null}
      </div>
      {hideCountdown ? (
        <div className="pb-4" />
      ) : (
        <p className="pb-4 text-center text-sm text-[#667085]" aria-live="polite">
          {paid ? "Paid" : expired ? "Expired" : <>Valid for {countdown(secondsLeft)}</>}
        </p>
      )}
    </div>
  );
}

/** The card plus what to do with it: scan instructions, a new QR when it runs out, and check errors. */
export function KhqrPanel({ khqr, onCancel }: { khqr: KhqrPayment; onCancel?: () => void }) {
  const { payment } = khqr;
  if (!payment) {
    return (
      <div className="space-y-3">
        {khqr.error ? <ErrorNote>{khqr.error}</ErrorNote> : null}
        <div className="grid place-items-center py-10">
          <Spinner className="size-6" />
        </div>
      </div>
    );
  }
  const paid = payment.status === "PAID";
  return (
    <div className="space-y-4">
      <KhqrCard payment={payment} secondsLeft={khqr.secondsLeft} expired={khqr.expired} />
      {paid ? null : khqr.expired ? (
        <div className="space-y-2 text-center">
          {khqr.lastChecks ? (
            <Text tone="muted" size="sm" className="flex items-center justify-center gap-2">
              <Spinner /> Checking for a payment made just in time…
            </Text>
          ) : null}
          <Button variant="primary" className="w-full" busy={khqr.starting} onClick={khqr.start}>
            Get a new QR
          </Button>
        </div>
      ) : (
        <Text tone="muted" size="sm" className="flex items-center justify-center gap-2 text-center">
          <Spinner /> Scan with ABA, ACLEDA, Wing or any Bakong bank app. This updates by itself once paid.
        </Text>
      )}
      {khqr.error ? <ErrorNote>{khqr.error}</ErrorNote> : null}
      {onCancel && !paid ? (
        <Button variant="ghost" className="w-full" onClick={onCancel}>
          Cancel
        </Button>
      ) : null}
    </div>
  );
}

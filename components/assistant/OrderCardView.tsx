"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Loader2, Smartphone, Wallet, Wifi, XCircle } from "lucide-react";
import type { OrderCard } from "@/lib/assistant/orderCard";

export type CardState = {
  status: "idle" | "done" | "cancelled" | "error";
  note?: string;
};

type PaystackPop = {
  setup: (options: Record<string, unknown>) => { openIframe: () => void };
};

const NETWORK_STYLE: Record<OrderCard["network"], string> = {
  MTN: "bg-[#feb400] text-slate-900",
  Telecel: "bg-[#df0000] text-white",
  AirtelTigo: "bg-[#0066b3] text-white",
};

function cedis(n: number) {
  return `GH₵${n.toFixed(2)}`;
}

function loadPaystack(): Promise<PaystackPop> {
  const existing = (window as unknown as { PaystackPop?: PaystackPop }).PaystackPop;
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v1/inline.js";
    script.async = true;
    script.onload = () => {
      const pop = (window as unknown as { PaystackPop?: PaystackPop }).PaystackPop;
      if (pop) resolve(pop);
      else reject(new Error("Payment system failed to load."));
    };
    script.onerror = () => reject(new Error("Payment system failed to load. Check your internet."));
    document.body.appendChild(script);
  });
}

/** Same checks the /buy and dashboard pages run before charging. */
async function preflight(card: OrderCard): Promise<string | null> {
  if (card.network === "MTN") {
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: card.phone }),
      });
      const data = await res.json();
      if (!data.verified) return "This phone number could not be verified for MTN data. Check the number and try again.";
    } catch (err) {
      // Same as the checkout pages: don't block the order if the check itself is down.
      console.error("Phone number verification failed:", err);
    }
  }
  try {
    const res = await fetch("/api/orders-status");
    if (res.ok && (await res.json()).ordersClosed) return "Orders are closed right now. Please check back later.";
  } catch (err) {
    console.error("Error checking orders status:", err);
  }
  return null;
}

export default function OrderCardView({
  card,
  state,
  onChange,
  onNavigate,
}: {
  card: OrderCard;
  state: CardState;
  onChange: (s: CardState) => void;
  onNavigate: () => void;
}) {
  const [working, setWorking] = useState(false);
  const finished = state.status === "done" || state.status === "cancelled";

  async function confirm() {
    if (working || finished) return;
    setWorking(true);
    try {
      const problem = await preflight(card);
      if (problem) {
        onChange({ status: "error", note: problem });
        return;
      }

      if (card.payment === "wallet") {
        const res = await fetch("/api/buyData", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ network: card.network, bundleId: card.bundleId, phoneNumber: card.phone }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          onChange({ status: "error", note: data.error || data.message || "The order didn't go through. Please try again." });
          return;
        }
        const balance = typeof data.walletBalance === "number" ? ` Wallet balance: ${cedis(data.walletBalance)}.` : "";
        onChange({ status: "done", note: `Order placed! ${card.label} is on its way to ${card.phone}.${balance}` });
        return;
      }

      // Guests: the same Paystack checkout and metadata as the /buy page.
      const key = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
      if (!key) {
        onChange({ status: "error", note: "Payment isn't set up right now. Please use /buy or WhatsApp support." });
        return;
      }
      const pop = await loadPaystack();
      await new Promise<void>((resolve) => {
        const handler = pop.setup({
          key,
          email: `${card.phone}@nexabundles.com`,
          currency: "GHS",
          amount: Math.round(card.total * 100),
          ref: "BUY-" + Date.now().toString(),
          metadata: {
            phoneNumber: card.phone,
            network: card.network,
            bundleId: card.bundleId,
            bundleName: card.bundleName.replaceAll("GB", ""),
            price: card.price,
            purchaseType: "standard",
            userId: "",
            agentId: null,
          },
          onClose: () => resolve(),
          callback: () => {
            onChange({
              status: "done",
              note: `Payment received! ${card.label} will be delivered to ${card.phone} shortly.`,
            });
            resolve();
          },
        });
        handler.openIframe();
      });
    } catch (err) {
      onChange({ status: "error", note: err instanceof Error ? err.message : "Something went wrong. Please try again." });
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="w-full max-w-[85%] overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className={`flex items-center gap-2 px-3.5 py-2 text-xs font-bold ${NETWORK_STYLE[card.network]}`}>
        <Wifi className="h-4 w-4" />
        Confirm your order
      </div>

      <dl className="space-y-1.5 px-3.5 py-3 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="text-slate-500">Bundle</dt>
          <dd className="font-semibold text-slate-900">{card.label} · Non-expiry</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="flex items-center gap-1 text-slate-500">
            <Smartphone className="h-3.5 w-3.5" /> Send to
          </dt>
          <dd className="font-semibold tabular-nums text-slate-900">{card.phone}</dd>
        </div>
        {card.payment === "paystack" ? (
          <>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Price</dt>
              <dd className="tabular-nums text-slate-900">{cedis(card.price)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Processing fee (2%)</dt>
              <dd className="tabular-nums text-slate-900">{cedis(card.total - card.price)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-slate-100 pt-1.5">
              <dt className="font-semibold text-slate-700">Total · MoMo or card</dt>
              <dd className="font-bold tabular-nums text-slate-900">{cedis(card.total)}</dd>
            </div>
          </>
        ) : (
          <div className="flex justify-between gap-3 border-t border-slate-100 pt-1.5">
            <dt className="flex items-center gap-1 font-semibold text-slate-700">
              <Wallet className="h-3.5 w-3.5" /> Pay from wallet
            </dt>
            <dd className="font-bold tabular-nums text-slate-900">{cedis(card.price)}</dd>
          </div>
        )}
      </dl>

      {state.note && (
        <div
          className={`mx-3.5 mb-3 flex gap-1.5 rounded-lg px-2.5 py-2 text-xs ${
            state.status === "done"
              ? "bg-emerald-50 text-emerald-800"
              : state.status === "cancelled"
                ? "bg-slate-100 text-slate-600"
                : "bg-red-50 text-red-700"
          }`}
        >
          {state.status === "done" ? (
            <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0" />
          ) : (
            <XCircle className="mt-px h-3.5 w-3.5 shrink-0" />
          )}
          <span>
            {state.note}
            {state.status === "done" && card.payment === "wallet" && (
              <>
                {" "}
                <Link href="/dashboard/orders" onClick={onNavigate} className="font-semibold underline">
                  Track it
                </Link>
              </>
            )}
            {state.status === "error" && /balance/i.test(state.note) && (
              <>
                {" "}
                <Link href="/dashboard/wallet" onClick={onNavigate} className="font-semibold underline">
                  Top up
                </Link>
              </>
            )}
          </span>
        </div>
      )}

      {!finished && (
        <div className="flex gap-2 px-3.5 pb-3.5">
          <button
            type="button"
            onClick={() => onChange({ status: "cancelled", note: "Order cancelled. Nothing was charged." })}
            disabled={working}
            className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={working}
            className="flex flex-2 items-center justify-center gap-1.5 rounded-xl bg-[#1e3a8a] py-2 text-xs font-bold text-white transition hover:bg-[#172554] disabled:opacity-60"
          >
            {working && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {working
              ? "Processing…"
              : card.payment === "wallet"
                ? `Confirm · ${cedis(card.price)}`
                : `Confirm & pay ${cedis(card.total)}`}
          </button>
        </div>
      )}
    </div>
  );
}

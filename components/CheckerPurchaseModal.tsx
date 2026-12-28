"use client";

import React from "react";
import { X, GraduationCap, Loader2, Copy, Check, AlertTriangle, Clock, Minus, Plus } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { PublicChecker } from "@/components/CheckerGrid";

interface Voucher {
  serial: string;
  pin: string;
}

interface CheckerPurchaseModalProps {
  checker: PublicChecker | null;
  onClose: () => void;
  /** "wallet" for logged-in dashboard users, "paystack" for guests on /buy. */
  mode: "wallet" | "paystack";
  walletBalance?: number;
  /** Wallet mode: called with the new balance after a purchase or refund. */
  onWalletChange?: (walletBalance: number, transaction?: unknown) => void;
  /** Paystack mode on an agent's store: the sale is credited to this agent. */
  agentId?: string;
}

type Step =
  | { name: "form" }
  | { name: "processing" }
  | { name: "waiting"; reference: string } // Paystack paid, waiting for the webhook
  | { name: "done"; vouchers: Voucher[] }
  | { name: "pending"; message: string; reference?: string }
  | { name: "error"; message: string };

const MAX_QTY = 20;
const PAYSTACK_FEE_RATE = 0.02; // Same 2% added on /buy for data bundles
const POLL_INTERVAL = 3000;
const POLL_ATTEMPTS = 40; // ~2 minutes

const round2 = (n: number) => Math.round(n * 100) / 100;

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
      aria-label={`Copy ${label}`}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

export default function CheckerPurchaseModal({
  checker,
  onClose,
  mode,
  walletBalance = 0,
  onWalletChange,
  agentId,
}: CheckerPurchaseModalProps) {
  const [phone, setPhone] = React.useState("");
  const [quantity, setQuantity] = React.useState(1);
  const [step, setStep] = React.useState<Step>({ name: "form" });
  const [formError, setFormError] = React.useState<string | null>(null);
  const pollTimer = React.useRef<number | null>(null);

  // Stop polling when the modal closes/unmounts
  React.useEffect(() => {
    return () => {
      if (pollTimer.current) window.clearTimeout(pollTimer.current);
    };
  }, [checker]);

  if (!checker) return null;

  const subtotal = round2(checker.price * quantity);
  const fee = mode === "paystack" ? round2(subtotal * PAYSTACK_FEE_RATE) : 0;
  const total = round2(subtotal + fee);
  const busy = step.name === "processing" || step.name === "waiting";

  const handleClose = () => {
    if (step.name === "processing") return; // Don't lose a wallet purchase mid-flight
    if (pollTimer.current) window.clearTimeout(pollTimer.current);
    onClose();
  };

  const validate = () => {
    if (!/^[0-9]{10,12}$/.test(phone.trim())) {
      setFormError("Enter a valid phone number (10 digits, e.g. 0241234567).");
      return false;
    }
    if (mode === "wallet" && walletBalance < total) {
      setFormError("Insufficient wallet balance. Please top up your wallet.");
      return false;
    }
    setFormError(null);
    return true;
  };

  // ---- Wallet (dashboard) ----
  const buyWithWallet = async () => {
    setStep({ name: "processing" });
    try {
      const res = await fetch("/api/buyChecker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkerId: checker._id, quantity, phoneNumber: phone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (typeof data.walletBalance === "number") onWalletChange?.(data.walletBalance, data.transaction);

      if (res.status === 201) {
        setStep({ name: "done", vouchers: data.vouchers || [] });
      } else if (res.status === 202) {
        setStep({ name: "pending", message: data.message, reference: data.reference });
      } else {
        setStep({ name: "error", message: data.error || data.message || "Purchase failed. Please try again." });
      }
    } catch {
      setStep({
        name: "pending",
        message: "We lost connection while buying. Check your orders before trying again so you aren't charged twice.",
      });
    }
  };

  // ---- Paystack (guest /buy) ----
  const pollOrder = (reference: string, attempt = 0) => {
    pollTimer.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/checkers/order/${reference}`, { cache: "no-store" });
        const data = await res.json();
        if (data.status === "delivered") {
          setStep({ name: "done", vouchers: data.vouchers || [] });
          return;
        }
        if (data.status === "failed" || data.status === "refunded") {
          setStep({
            name: "error",
            message: `Your payment was received but we couldn't get your checker. Please contact support with reference ${reference} for a refund or resend.`,
          });
          return;
        }
      } catch {
        // Network blip: keep trying
      }
      if (attempt + 1 >= POLL_ATTEMPTS) {
        setStep({
          name: "pending",
          message: "Your payment went through but the checker is taking longer than usual. Save this reference and contact support if it doesn't arrive.",
          reference,
        });
        return;
      }
      pollOrder(reference, attempt + 1);
    }, POLL_INTERVAL);
  };

  const buyWithPaystack = () => {
    const paystackKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
    const PaystackPop = (window as unknown as { PaystackPop?: { setup: (o: unknown) => { openIframe: () => void } } })
      .PaystackPop;
    if (!paystackKey) return setFormError("Payment is not configured. Please try again later.");
    if (!PaystackPop) return setFormError("Payment system is still loading, please try again in a moment.");

    const reference = `CHK-${crypto.randomUUID()}`;
    setStep({ name: "processing" });

    const handler = PaystackPop.setup({
      key: paystackKey,
      email: `${phone.trim()}@nexabundles.com`,
      currency: "GHS",
      amount: Math.round(total * 100),
      ref: reference,
      metadata: {
        purchaseType: agentId ? "agent_store_checker" : "checker",
        checkerId: checker._id,
        quantity,
        phoneNumber: phone.trim(),
        userId: "",
        ...(agentId ? { agentId } : {}),
      },
      onClose: () => setStep({ name: "form" }),
      callback: () => {
        setStep({ name: "waiting", reference });
        pollOrder(reference);
      },
    });
    handler.openIframe();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (mode === "wallet") buyWithWallet();
    else buyWithPaystack();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 p-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-700 flex items-center justify-center">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 leading-tight">{checker.name}</h3>
              <p className="text-xs font-semibold text-slate-500">{formatCurrency(checker.price)} each</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={step.name === "processing"}
            className="p-2 rounded-full text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {/* Form */}
          {(step.name === "form" || step.name === "processing") && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="checker-phone" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Phone number
                </label>
                <input
                  id="checker-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="e.g. 0241234567"
                  value={phone}
                  disabled={busy}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white focus:ring-1 focus:ring-slate-400"
                />
                <p className="mt-1 text-[11px] text-slate-400">For your order record. Your PIN will show on screen.</p>
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1.5">Quantity</span>
                <div className="inline-flex items-center rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={busy || quantity <= 1}
                    className="p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer rounded-l-xl"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-black tabular-nums" aria-live="polite">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(MAX_QTY, q + 1))}
                    disabled={busy || quantity >= MAX_QTY}
                    className="p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer rounded-r-xl"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3.5 space-y-1 text-sm tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>
                    {quantity} × {formatCurrency(checker.price)}
                  </span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                {fee > 0 && (
                  <div className="flex justify-between text-slate-500 text-xs">
                    <span>Payment fee (2%)</span>
                    <span>{formatCurrency(fee)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-slate-900 pt-1 border-t border-slate-200">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
                {mode === "wallet" && (
                  <div className="flex justify-between text-xs text-slate-500 pt-1">
                    <span>Wallet balance</span>
                    <span>{formatCurrency(walletBalance)}</span>
                  </div>
                )}
              </div>

              {formError && (
                <p className="text-xs font-semibold text-red-600" role="alert">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-black text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99]"
              >
                {step.name === "processing" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> {mode === "wallet" ? "Buying..." : "Opening payment..."}
                  </>
                ) : mode === "wallet" ? (
                  `Pay ${formatCurrency(total)} from wallet`
                ) : (
                  `Pay ${formatCurrency(total)} with MoMo`
                )}
              </button>
            </form>
          )}

          {/* Waiting for webhook */}
          {step.name === "waiting" && (
            <div className="py-8 text-center" role="status" aria-live="polite">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-emerald-700 mb-3" />
              <p className="text-sm font-bold text-slate-900">Payment received</p>
              <p className="text-xs text-slate-500 mt-1">Getting your checker PIN… don&apos;t close this window.</p>
            </div>
          )}

          {/* Delivered */}
          {step.name === "done" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <Check className="h-5 w-5" />
                <p className="text-sm font-black">Here {step.vouchers.length === 1 ? "is your checker" : "are your checkers"}</p>
              </div>
              <p className="text-xs text-slate-500">Copy or screenshot these now. You&apos;ll need them to check results.</p>
              <ul className="space-y-2 max-h-72 overflow-y-auto">
                {step.vouchers.map((v, i) => (
                  <li key={`${v.serial}-${i}`} className="rounded-xl border border-slate-200 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 w-12">Serial</span>
                      <span className="flex-1 font-mono font-bold text-slate-900 break-all">{v.serial}</span>
                      <CopyButton value={v.serial} label="serial" />
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 w-12">PIN</span>
                      <span className="flex-1 font-mono font-bold text-slate-900 break-all">{v.pin}</span>
                      <CopyButton value={v.pin} label="PIN" />
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          )}

          {/* Pending / unknown */}
          {step.name === "pending" && (
            <div className="py-4 text-center space-y-3">
              <Clock className="mx-auto h-8 w-8 text-amber-500" />
              <p className="text-sm text-slate-700">{step.message}</p>
              {step.reference && (
                <p className="text-xs text-slate-500">
                  Reference: <span className="font-mono font-bold text-slate-800 break-all">{step.reference}</span>
                </p>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          )}

          {/* Error */}
          {step.name === "error" && (
            <div className="py-4 text-center space-y-3">
              <AlertTriangle className="mx-auto h-8 w-8 text-red-500" />
              <p className="text-sm text-slate-700">{step.message}</p>
              {/* After a Paystack payment, going "back" could lead to paying twice */}
              <button
                type="button"
                onClick={mode === "paystack" ? handleClose : () => setStep({ name: "form" })}
                className="w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {mode === "paystack" ? "Close" : "Back"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

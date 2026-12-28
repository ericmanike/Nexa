"use client";

import React from "react";
import { GraduationCap, AlertTriangle, RefreshCw, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface CheckerSale {
  _id: string;
  checkerType: string;
  checkerName: string;
  price: number;
  quantity: number;
  agentProfit?: number;
  phoneNumber: string;
  transaction_id: string;
  status: "pending" | "processing" | "delivered" | "failed" | "refunded";
  createdAt: string;
}

interface Summary {
  sales: number;
  vouchers: number;
  revenue: number;
  profit: number;
}

const STATUS_STYLES: Record<CheckerSale["status"], string> = {
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  processing: "bg-sky-50 text-sky-700 border-sky-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  refunded: "bg-purple-50 text-purple-700 border-purple-200",
};

// Hide the middle digits of the customer's number
const maskPhone = (phone: string) =>
  phone.length >= 7 ? `${phone.slice(0, 3)}****${phone.slice(-3)}` : phone;

/** Results checker sales made through the signed-in agent's store. */
export default function AgentCheckerSales() {
  const [orders, setOrders] = React.useState<CheckerSale[]>([]);
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/agent/checker-sales?page=${page}`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then((data: { orders: CheckerSale[]; hasMore: boolean; summary: Summary }) => {
        if (cancelled) return;
        setOrders((prev) => (page === 1 ? data.orders : [...prev, ...data.orders]));
        setHasMore(data.hasMore);
        setSummary(data.summary);
        setError(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to load checker sales", err);
        setError(true);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  const refresh = () => {
    setLoading(true);
    setError(false);
    setPage(1);
    setReloadKey((k) => k + 1);
  };

  const loadMore = () => {
    setLoading(true);
    setPage((p) => p + 1);
  };

  const firstLoad = loading && orders.length === 0;

  return (
    <div className="bg-white rounded-[10px] p-6 shadow-sm space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-black text-slate-900 text-lg tracking-tight flex items-center gap-2">
            <GraduationCap size={18} className="text-emerald-700" /> Checker Sales
          </h3>
          <p className="text-xs font-semibold text-slate-500 leading-relaxed mt-0.5">
            WASSCE and BECE checkers sold on your store. Profit is added once the PIN is delivered.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          aria-label="Refresh checker sales"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Summary (delivered only) */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Sold", value: summary ? `${summary.vouchers}` : "—" },
          { label: "Sales", value: summary ? formatCurrency(summary.revenue) : "—" },
          { label: "Profit", value: summary ? formatCurrency(summary.profit) : "—", accent: true },
        ].map((s) => (
          <div key={s.label} className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-center">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{s.label}</p>
            <p className={`text-base sm:text-lg font-black mt-0.5 tabular-nums ${s.accent ? "text-emerald-600" : "text-slate-900"}`}>
              {s.value}
            </p>
          </div>
        ))}
      </div>

      {error && orders.length === 0 ? (
        <div className="rounded-2xl border border-red-100 bg-red-50/60 px-6 py-8 text-center">
          <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-red-500" />
          <p className="text-sm font-bold text-slate-900">Couldn&apos;t load checker sales</p>
          <button
            type="button"
            onClick={refresh}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Try again
          </button>
        </div>
      ) : firstLoad ? (
        <div className="space-y-2" role="status" aria-live="polite">
          <span className="sr-only">Loading checker sales…</span>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 px-6 py-10 text-center">
          <GraduationCap className="mx-auto mb-2 h-7 w-7 text-slate-300" />
          <p className="text-sm font-bold text-slate-900">No checker sales yet</p>
          <p className="text-xs text-slate-500 mt-1">Set your checker prices and share your store link to start selling.</p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-slate-100">
            {orders.map((o) => (
              <li key={o._id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-black uppercase">
                      {o.checkerType}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900">× {o.quantity}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">
                    {maskPhone(o.phoneNumber)} • {new Date(o.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-black text-slate-900 tabular-nums">{formatCurrency(o.price)}</p>
                  <div className="flex items-center justify-end gap-1.5 mt-1">
                    {o.status === "delivered" && (o.agentProfit ?? 0) > 0 && (
                      <span className="text-[10px] font-bold text-emerald-600 tabular-nums">
                        +{formatCurrency(o.agentProfit ?? 0)}
                      </span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-black uppercase tracking-wider ${STATUS_STYLES[o.status]}`}
                    >
                      {o.status}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {hasMore && (
            <button
              type="button"
              onClick={loadMore}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Load more"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

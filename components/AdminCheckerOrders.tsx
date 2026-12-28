"use client";

import React from "react";
import { Search, RefreshCw, Eye, EyeOff, Loader2, Copy, Check, GraduationCap } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatCurrency } from "@/lib/utils";
import { toast } from "react-toastify";

type Status = "pending" | "processing" | "delivered" | "failed" | "refunded";

interface CheckerOrderRow {
  _id: string;
  checkerType: string;
  checkerName: string;
  price: number;
  quantity: number;
  agentProfit?: number;
  phoneNumber: string;
  transaction_id: string;
  apiReference?: string;
  status: Status;
  failureReason?: string;
  user?: { _id: string; name: string } | null;
  agent?: { _id: string; name: string } | null;
  createdAt: string;
}

interface Voucher {
  serial: string;
  pin: string;
}

const STATUSES: Status[] = ["delivered", "processing", "pending", "failed", "refunded"];

const STATUS_STYLES: Record<Status, string> = {
  delivered: "bg-green-100 text-green-700",
  processing: "bg-sky-100 text-sky-700",
  pending: "bg-amber-100 text-amber-700",
  failed: "bg-red-100 text-red-700",
  refunded: "bg-purple-100 text-purple-700",
};

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
      className="p-1 rounded text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100"
      aria-label="Copy"
    >
      {copied ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
    </button>
  );
}

/** Admin list of all results checker orders, with search, status filter and PIN lookup. */
export default function AdminCheckerOrders() {
  const [query, setQuery] = React.useState({ page: 1, status: "", q: "", key: 0 });
  const [search, setSearch] = React.useState("");
  const [orders, setOrders] = React.useState<CheckerOrderRow[]>([]);
  const [counts, setCounts] = React.useState<Partial<Record<Status, number>>>({});
  const [total, setTotal] = React.useState(0);
  const [hasMore, setHasMore] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [openPins, setOpenPins] = React.useState<Record<string, Voucher[]>>({});
  const [pinLoadingId, setPinLoadingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(query.page) });
    if (query.status) params.set("status", query.status);
    if (query.q) params.set("q", query.q);

    fetch(`/api/admin/checkers/orders?${params}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || "Failed to load checker orders");
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setOrders((prev) => (query.page === 1 ? data.orders : [...prev, ...data.orders]));
        setCounts(data.counts || {});
        setTotal(data.total);
        setHasMore(data.hasMore);
        setError(null);
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [query]);

  // Any change of filter starts again from page 1
  const runQuery = (next: Partial<typeof query>) => {
    setLoading(true);
    setQuery((prev) => ({ ...prev, page: 1, ...next, key: prev.key + 1 }));
  };

  const loadMore = () => {
    setLoading(true);
    setQuery((prev) => ({ ...prev, page: prev.page + 1 }));
  };

  const togglePins = async (order: CheckerOrderRow) => {
    if (openPins[order._id]) {
      setOpenPins((prev) => {
        const next = { ...prev };
        delete next[order._id];
        return next;
      });
      return;
    }
    setPinLoadingId(order._id);
    try {
      const res = await fetch(`/api/admin/checkers/orders/${order._id}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error || "Failed to load PINs");
        return;
      }
      setOpenPins((prev) => ({ ...prev, [order._id]: data.vouchers || [] }));
    } catch {
      toast.error("Failed to load PINs");
    } finally {
      setPinLoadingId(null);
    }
  };

  const allCount = Object.values(counts).reduce((a, b) => a + (b || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pt-2">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Checker Orders</h2>
          <p className="text-sm text-zinc-500 mt-0.5">Every checker sold on the site, agent stores and wallets</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runQuery({ q: search.trim() });
          }}
          className="flex gap-2 w-full sm:w-auto"
        >
          <div className="relative flex-1 sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (e.target.value === "" && query.q) runQuery({ q: "" });
              }}
              placeholder="Phone or reference"
              aria-label="Search checker orders"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-300 text-sm outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-400"
            />
          </div>
          <button
            type="button"
            onClick={() => runQuery({})}
            disabled={loading}
            className="p-2.5 rounded-xl border border-zinc-300 text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
            aria-label="Refresh orders"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </form>
      </div>

      {/* Status filter */}
      <div className="flex flex-wrap gap-2">
        {[{ value: "", label: "All", count: allCount }, ...STATUSES.map((s) => ({ value: s, label: s, count: counts[s] || 0 }))].map(
          (f) => (
            <button
              key={f.value || "all"}
              type="button"
              onClick={() => runQuery({ status: f.value })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                query.status === f.value ? "bg-slate-700 text-white" : "bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
              }`}
            >
              {f.label} <span className="opacity-60">{f.count}</span>
            </button>
          )
        )}
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <Card className="border-zinc-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-800 whitespace-nowrap">
              <tr>
                <th className="px-6 py-4 font-medium border-b">Date</th>
                <th className="px-6 py-4 font-medium border-b">Checker</th>
                <th className="px-6 py-4 font-medium border-b">Phone</th>
                <th className="px-6 py-4 font-medium border-b">Sold via</th>
                <th className="px-6 py-4 font-medium border-b">Amount</th>
                <th className="px-6 py-4 font-medium border-b">Status</th>
                <th className="px-6 py-4 font-medium border-b text-right">PINs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 whitespace-nowrap">
              {loading && orders.length === 0
                ? Array.from({ length: 3 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={7} className="px-6 py-4">
                        <div className="h-5 rounded bg-zinc-100 animate-pulse" />
                      </td>
                    </tr>
                  ))
                : orders.map((o) => {
                    const pins = openPins[o._id];
                    return (
                      <React.Fragment key={o._id}>
                        <tr className="hover:bg-zinc-50 transition-colors align-top">
                          <td className="px-6 py-4 text-zinc-600">
                            {new Date(o.createdAt).toLocaleString()}
                            <div className="flex items-center gap-1 text-[11px] font-mono text-zinc-400 mt-0.5">
                              <span title={o.transaction_id}>{o.transaction_id.slice(0, 16)}…</span>
                              <CopyButton value={o.transaction_id} />
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded text-xs font-bold uppercase text-white ${
                                o.checkerType === "WASSCE" ? "bg-emerald-700" : "bg-sky-600"
                              }`}
                            >
                              {o.checkerType}
                            </span>
                            <span className="ml-2 font-medium text-zinc-900">× {o.quantity}</span>
                          </td>
                          <td className="px-6 py-4 text-zinc-900 tabular-nums">{o.phoneNumber}</td>
                          <td className="px-6 py-4 text-zinc-600">
                            {o.agent ? (
                              <>
                                Store: <span className="font-medium text-zinc-900">{o.agent.name}</span>
                                {o.agentProfit ? (
                                  <div className="text-[11px] text-zinc-400">profit {formatCurrency(o.agentProfit)}</div>
                                ) : null}
                              </>
                            ) : o.user ? (
                              <>
                                Wallet: <span className="font-medium text-zinc-900">{o.user.name}</span>
                              </>
                            ) : (
                              "Guest (/buy)"
                            )}
                          </td>
                          <td className="px-6 py-4 text-zinc-900 font-medium tabular-nums">{formatCurrency(o.price)}</td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${STATUS_STYLES[o.status]}`}>
                              {o.status}
                            </span>
                            {o.failureReason && (
                              <p className="text-[11px] text-red-600 mt-1 max-w-56 whitespace-normal">{o.failureReason}</p>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            {o.status === "delivered" ? (
                              <button
                                type="button"
                                onClick={() => togglePins(o)}
                                disabled={pinLoadingId === o._id}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
                              >
                                {pinLoadingId === o._id ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : pins ? (
                                  <EyeOff size={14} />
                                ) : (
                                  <Eye size={14} />
                                )}
                                {pins ? "Hide" : "View"}
                              </button>
                            ) : (
                              <span className="text-xs text-zinc-400">—</span>
                            )}
                          </td>
                        </tr>
                        {pins && (
                          <tr className="bg-zinc-50/70">
                            <td colSpan={7} className="px-6 py-3">
                              {pins.length === 0 ? (
                                <p className="text-xs text-zinc-500">No PINs stored on this order.</p>
                              ) : (
                                <ul className="flex flex-wrap gap-2">
                                  {pins.map((v, i) => (
                                    <li
                                      key={`${v.serial}-${i}`}
                                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-mono space-y-0.5"
                                    >
                                      <div className="flex items-center gap-1">
                                        <span className="text-zinc-400 w-12">Serial</span>
                                        <span className="font-bold text-zinc-900">{v.serial}</span>
                                        <CopyButton value={v.serial} />
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <span className="text-zinc-400 w-12">PIN</span>
                                        <span className="font-bold text-zinc-900">{v.pin}</span>
                                        <CopyButton value={v.pin} />
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
              {!loading && orders.length === 0 && !error && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-zinc-500">
                    <GraduationCap size={32} className="mx-auto mb-2 opacity-30 text-zinc-400" />
                    <p>{query.q || query.status ? "No orders match this filter" : "No checker orders yet"}</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {orders.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-6 py-3 border-t border-zinc-100 text-xs text-zinc-500">
            <span>
              Showing {orders.length} of {total}
            </span>
            {hasMore && (
              <button
                type="button"
                onClick={loadMore}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                {loading && <Loader2 size={13} className="animate-spin" />} Load more
              </button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

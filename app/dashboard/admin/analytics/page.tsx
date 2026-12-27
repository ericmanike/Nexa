"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { RefreshCw, TrendingUp, CalendarDays, CalendarRange, Calendar } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import Loader from "../../loading";


type Period = "daily" | "weekly" | "monthly";

interface Row {
  key: string;
  revenue: number;
  orders: number;
  delivered: number;
  failed: number;
}

interface Stat {
  revenue: number;
  orders: number;
  delivered: number;
}

interface AnalyticsData {
  period: Period;
  rows: Row[];
  networks: { network: string; revenue: number; orders: number }[];
  summary: { today: Stat; week: Stat; month: Stat };
}

const PERIODS: { value: Period; label: string; range: string }[] = [
  { value: "daily", label: "Daily", range: "Last 30 days" },
  { value: "weekly", label: "Weekly", range: "Last 12 weeks" },
  { value: "monthly", label: "Monthly", range: "Last 12 months" },
];

function formatLabel(key: string, period: Period, long = false) {
  if (period === "monthly") {
    const [y, m] = key.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", {
      month: long ? "long" : "short",
      year: long ? "numeric" : "2-digit",
      timeZone: "UTC",
    });
  }
  const d = new Date(`${key}T00:00:00Z`);
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", timeZone: "UTC" };
  if (long) {
    if (period === "daily") return d.toLocaleDateString("en-GB", { weekday: "short", ...opts, year: "numeric" });
    const end = new Date(d.getTime() + 6 * 86400000);
    return `Week of ${d.toLocaleDateString("en-GB", opts)} – ${end.toLocaleDateString("en-GB", { ...opts, year: "numeric" })}`;
  }
  return d.toLocaleDateString("en-GB", opts);
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function StatTile({ icon: Icon, label, stat }: { icon: typeof Calendar; label: string; stat: Stat }) {
  return (
    <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-sm">
      <div className="flex items-center gap-2 text-zinc-500 text-xs font-medium uppercase tracking-wider">
        <Icon size={14} /> {label}
      </div>
      <div className="mt-3 text-2xl font-bold text-zinc-900 tabular-nums">{formatCurrency(stat.revenue)}</div>
      <div className="mt-1 text-xs text-zinc-500 tabular-nums">
        {stat.delivered.toLocaleString()} delivered · {stat.orders.toLocaleString()} total orders
      </div>
    </div>
  );
}

function RevenueChart({ rows, period }: { rows: Row[]; period: Period }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...rows.map((r) => r.revenue), 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  // Show at most ~8 x-axis labels
  const labelEvery = Math.ceil(rows.length / 8);
  const active = hover !== null ? rows[hover] : null;

  return (
    <div className="relative">
      <div className="flex gap-3">
        {/* Y axis */}
        <div className="relative h-64 w-16 shrink-0 text-[11px] text-zinc-400 tabular-nums">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
              {t >= 1000 ? `${(t / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })}k` : t.toLocaleString()}
            </span>
          ))}
        </div>

        {/* Plot */}
        <div className="relative flex-1 min-w-0">
          <div className="relative h-64">
            {ticks.map((t) => (
              <div key={t} className="absolute inset-x-0 border-t border-zinc-100" style={{ bottom: `${(t / max) * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex items-end gap-0.5" onMouseLeave={() => setHover(null)}>
              {rows.map((r, i) => (
                <div
                  key={r.key}
                  className="relative flex-1 h-full flex items-end cursor-default"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  tabIndex={0}
                  aria-label={`${formatLabel(r.key, period, true)}: ${formatCurrency(r.revenue)}, ${r.orders} orders`}
                >
                  {hover === i && <div className="absolute inset-0 bg-zinc-100/70 rounded" />}
                  <div
                    className={clsx(
                      "relative w-full max-w-10 mx-auto rounded-t-sm transition-colors",
                      hover === null || hover === i ? "bg-slate-700" : "bg-slate-300"
                    )}
                    style={{ height: `${(r.revenue / max) * 100}%`, minHeight: r.revenue > 0 ? 2 : 0 }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* X axis */}
          <div className="flex gap-0.5 mt-2 text-[11px] text-zinc-400">
            {rows.map((r, i) => (
              <div key={r.key} className="flex-1 text-center whitespace-nowrap overflow-visible">
                {i % labelEvery === 0 || i === rows.length - 1 ? formatLabel(r.key, period) : ""}
              </div>
            ))}
          </div>

          {/* Tooltip */}
          {active && hover !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl border border-zinc-200 bg-white px-3 py-2 shadow-lg text-xs whitespace-nowrap"
              style={{ left: `${Math.min(Math.max(((hover + 0.5) / rows.length) * 100, 15), 85)}%` }}
            >
              <div className="font-semibold text-zinc-900">{formatLabel(active.key, period, true)}</div>
              <div className="mt-1 text-zinc-700 tabular-nums">Revenue: <b>{formatCurrency(active.revenue)}</b></div>
              <div className="text-zinc-500 tabular-nums">
                {active.delivered} delivered · {active.failed} failed · {active.orders} total
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [period, setPeriod] = useState<Period>("daily");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/analytics?period=${period}`)
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || "Failed to load analytics");
        return res.json();
      })
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [period, reloadKey]);

  const reload = (next: Period = period) => {
    setLoading(true);
    setError(null);
    setPeriod(next);
    setReloadKey((k) => k + 1);
  };

  const rows = data?.period === period ? data.rows : [];
  const totals = rows.reduce(
    (acc, r) => ({
      revenue: acc.revenue + r.revenue,
      orders: acc.orders + r.orders,
      delivered: acc.delivered + r.delivered,
      failed: acc.failed + r.failed,
    }),
    { revenue: 0, orders: 0, delivered: 0, failed: 0 }
  );
  const networkTotal = data?.networks.reduce((s, n) => s + n.revenue, 0) || 0;
  const periodMeta = PERIODS.find((p) => p.value === period)!;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-400">
      <div className="pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-zinc-900">Sales Analytics</h2>
          <p className="text-sm text-zinc-500 mt-0.5">Revenue from delivered orders, by day, week and month (GMT)</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-zinc-100 p-1">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => reload(p.value)}
                className={clsx(
                  "px-4 py-1.5 rounded-lg text-sm font-medium transition-colors",
                  period === p.value ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => reload()}
            className="p-2 rounded-xl bg-zinc-100 text-zinc-600 hover:bg-zinc-200 transition-colors"
            aria-label="Refresh"
          >
            <RefreshCw size={16} className={clsx(loading && "animate-spin")} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatTile icon={CalendarDays} label="Today" stat={data.summary.today} />
          <StatTile icon={CalendarRange} label="This week" stat={data.summary.week} />
          <StatTile icon={Calendar} label="This month" stat={data.summary.month} />
        </div>
      )}

      <div className="bg-white border border-zinc-200 rounded-2xl shadow-sm">
        <div className="p-4 md:p-6 border-b border-zinc-100 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 flex items-center gap-2">
              <TrendingUp size={16} className="text-slate-600" /> {periodMeta.label} revenue
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">{periodMeta.range}</p>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold text-zinc-900 tabular-nums">{formatCurrency(totals.revenue)}</div>
            <div className="text-xs text-zinc-500 tabular-nums">
              {totals.delivered.toLocaleString()} delivered of {totals.orders.toLocaleString()} orders
            </div>
          </div>
        </div>
        <div className="p-4 md:p-6">
          {loading && !rows.length ? (
            <div className="flex items-center justify-center h-64">
              <Loader compact />
            </div>
          ) : (
            <RevenueChart rows={rows} period={period} />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Records table */}
        <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4 md:p-6 border-b border-zinc-100">
            <h3 className="text-base font-semibold text-zinc-900">{periodMeta.label} sales records</h3>
          </div>
          <div className="overflow-x-auto max-h-120 overflow-y-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-zinc-50 text-zinc-500 font-medium whitespace-nowrap sticky top-0">
                <tr>
                  <th className="px-6 py-3 border-b">{period === "daily" ? "Date" : period === "weekly" ? "Week" : "Month"}</th>
                  <th className="px-6 py-3 border-b text-right">Orders</th>
                  <th className="px-6 py-3 border-b text-right">Delivered</th>
                  <th className="px-6 py-3 border-b text-right">Failed</th>
                  <th className="px-6 py-3 border-b text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 whitespace-nowrap tabular-nums">
                {[...rows].reverse().map((r) => (
                  <tr key={r.key} className="hover:bg-zinc-50 transition-colors">
                    <td className="px-6 py-3 text-zinc-700">{formatLabel(r.key, period, true)}</td>
                    <td className="px-6 py-3 text-right text-zinc-700">{r.orders.toLocaleString()}</td>
                    <td className="px-6 py-3 text-right text-zinc-700">{r.delivered.toLocaleString()}</td>
                    <td className="px-6 py-3 text-right text-zinc-500">{r.failed.toLocaleString()}</td>
                    <td className="px-6 py-3 text-right font-semibold text-zinc-900">{formatCurrency(r.revenue)}</td>
                  </tr>
                ))}
              </tbody>
              {rows.length > 0 && (
                <tfoot className="bg-zinc-50 font-semibold text-zinc-900 tabular-nums">
                  <tr>
                    <td className="px-6 py-3 border-t">Total</td>
                    <td className="px-6 py-3 border-t text-right">{totals.orders.toLocaleString()}</td>
                    <td className="px-6 py-3 border-t text-right">{totals.delivered.toLocaleString()}</td>
                    <td className="px-6 py-3 border-t text-right">{totals.failed.toLocaleString()}</td>
                    <td className="px-6 py-3 border-t text-right">{formatCurrency(totals.revenue)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Network breakdown */}
        <div className="bg-white border border-zinc-200 rounded-2xl shadow-sm">
          <div className="p-4 md:p-6 border-b border-zinc-100">
            <h3 className="text-base font-semibold text-zinc-900">By network</h3>
            <p className="text-xs text-zinc-500 mt-0.5">Delivered revenue, {periodMeta.range.toLowerCase()}</p>
          </div>
          <div className="p-4 md:p-6 space-y-4">
            {!data?.networks.length ? (
              <p className="text-sm text-zinc-400">No delivered sales in this range.</p>
            ) : (
              data.networks.map((n) => (
                <div key={n.network}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-zinc-800">{n.network}</span>
                    <span className="text-zinc-900 font-semibold tabular-nums">{formatCurrency(n.revenue)}</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-700"
                      style={{ width: `${networkTotal ? (n.revenue / networkTotal) * 100 : 0}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-zinc-500 tabular-nums">
                    {n.orders.toLocaleString()} orders · {networkTotal ? ((n.revenue / networkTotal) * 100).toFixed(1) : 0}%
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { GraduationCap, AlertTriangle, RefreshCw, PackageOpen } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export interface PublicChecker {
  _id: string;
  type: "WASSCE" | "BECE";
  name: string;
  price: number;
}

interface CheckerGridProps {
  /** Called when a buyer taps Buy. Leave out to show the cards as "Coming soon". */
  onBuy?: (checker: PublicChecker) => void;
  className?: string;
  /** Show these instead of fetching (e.g. an agent store's own prices). */
  checkers?: PublicChecker[];
}

/** Fetches active results checkers from /api/checkers and shows them as cards. */
export default function CheckerGrid({
  onBuy,
  className = "grid grid-cols-2 md:grid-cols-3 gap-3",
  checkers: providedCheckers,
}: CheckerGridProps) {
  const [fetchedCheckers, setCheckers] = React.useState<PublicChecker[]>([]);
  const [fetchLoading, setLoading] = React.useState(true);
  const [fetchError, setError] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);

  const isProvided = providedCheckers !== undefined;
  const checkers = providedCheckers ?? fetchedCheckers;
  const loading = !isProvided && fetchLoading;
  const error = !isProvided && fetchError;

  React.useEffect(() => {
    if (isProvided) return;
    let cancelled = false;
    fetch("/api/checkers")
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then((data: PublicChecker[]) => !cancelled && setCheckers(data))
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to load checkers", err);
        setError(true);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reloadKey, isProvided]);

  const retry = () => {
    setLoading(true);
    setError(false);
    setReloadKey((k) => k + 1);
  };

  if (loading) {
    return (
      <div className={className} role="status" aria-live="polite">
        <span className="sr-only">Loading checkers…</span>
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="relative rounded-2xl p-5 pt-8 pb-6 flex flex-col justify-between items-center w-full min-h-55 bg-slate-200/70 animate-pulse"
            style={{ animationDelay: `${i * 120}ms` }}
          >
            <div className="absolute top-0 left-0 h-6 w-16 rounded-br-2xl rounded-tl-2xl bg-slate-300/80" />
            <div className="mt-2 mb-4 h-10 w-10 md:h-14 md:w-14 rounded-full bg-slate-300/80" />
            <div className="mb-5 h-4 w-3/4 rounded-md bg-slate-300/80" />
            <div className="h-10 w-full rounded-xl bg-white/70" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-100 bg-red-50/60 px-6 py-10 text-center">
        <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-red-500" />
        <p className="text-sm font-bold text-slate-900 mb-1">Couldn&apos;t load checkers</p>
        <p className="text-xs text-slate-500 mb-5">Check your connection and try again.</p>
        <button
          type="button"
          onClick={retry}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors cursor-pointer active:scale-[0.98]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    );
  }

  if (checkers.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center">
        <PackageOpen className="mx-auto mb-3 h-8 w-8 text-slate-400" />
        <p className="text-sm font-bold text-slate-900 mb-1">No checkers available</p>
        <p className="text-xs text-slate-500">Results checkers aren&apos;t on sale right now. Check back later.</p>
      </div>
    );
  }

  return (
    <div className={className}>
      {checkers.map((c) => (
        <div
          key={c._id}
          className="relative rounded-2xl p-5 pt-8 pb-6 flex flex-col justify-between items-center text-center w-full min-h-55 bg-emerald-700 shadow-sm"
        >
          <div className="absolute top-0 left-0 px-4 py-1.5 rounded-br-2xl rounded-tl-2xl bg-white/20 text-[10px] font-black tracking-wider uppercase text-white">
            {c.type}
          </div>
          <div className="flex justify-center items-center mt-2 mb-4">
            <div className="md:w-14 w-10 md:h-14 h-10 rounded-full flex items-center justify-center bg-white/10 border border-white/10 shadow-md">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
          </div>
          <div className="mb-5">
            <h4 className="text-base sm:text-lg font-black tracking-tight leading-tight text-white">
              {c.type} - {formatCurrency(c.price)}
            </h4>
            <p className="text-[11px] font-semibold text-emerald-100 mt-0.5">{c.name}</p>
          </div>
          {onBuy ? (
            <button
              type="button"
              onClick={() => onBuy(c)}
              className="w-full py-2.5 rounded-xl font-extrabold text-xs sm:text-sm bg-white text-emerald-800 hover:bg-slate-50 hover:shadow-md transition-all cursor-pointer active:scale-[0.97]"
            >
              Buy Now
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-2.5 rounded-xl font-extrabold text-xs sm:text-sm bg-white/90 text-emerald-800 opacity-80 cursor-not-allowed"
            >
              Coming soon
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

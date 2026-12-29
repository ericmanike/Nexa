"use client";

import React from "react";
import { Bell, X, ChevronLeft, ChevronRight } from "lucide-react";

export interface DashboardNotification {
  _id: string;
  title: string;
  message: string;
  createdAt: string;
}

interface NotificationModalProps {
  notifications: DashboardNotification[];
  /** Called once the user has dismissed the pop-up. */
  onClose: () => void;
}

/** Shows unread notifications one at a time; the user reads them and closes. */
export default function NotificationModal({ notifications, onClose }: NotificationModalProps) {
  const [index, setIndex] = React.useState(0);
  const closeRef = React.useRef<HTMLButtonElement>(null);

  const count = notifications.length;
  const isLast = index >= count - 1;

  React.useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (count === 0) return null;
  const notif = notifications[Math.min(index, count - 1)];

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-blue-50 text-[#1e3a8a] flex items-center justify-center">
              <Bell size={20} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                New notification{count > 1 ? `s · ${index + 1} of ${count}` : ""}
              </p>
              <p className="text-[11px] text-slate-400 font-medium">
                {new Date(notif.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close notifications"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 pt-4 pb-5">
          <h3 id="notif-modal-title" className="text-lg font-black text-slate-900 leading-snug">
            {notif.title}
          </h3>
          <p className="mt-2 max-h-[50vh] overflow-y-auto text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
            {notif.message}
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 px-5 py-4 bg-slate-50 border-t border-slate-100">
          {count > 1 && (
            <button
              type="button"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Previous notification"
            >
              <ChevronLeft size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? onClose() : setIndex((i) => i + 1))}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1e3a8a] hover:bg-[#1a3278] py-2.5 text-sm font-bold text-white transition-colors cursor-pointer active:scale-[0.99]"
          >
            {isLast ? (
              "Got it"
            ) : (
              <>
                Next <ChevronRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

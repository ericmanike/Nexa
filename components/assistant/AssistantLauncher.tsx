"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BotMessageSquare, X } from "lucide-react";

// The chat panel's code is only downloaded when someone opens it,
// so the assistant adds almost nothing to normal page loads.
const loadPanel = () => import("./AssistantPanel");
const AssistantPanel = dynamic(loadPanel, { ssr: false });

// Admin pages, agent storefronts and the lost page don't show the assistant.
const HIDDEN_ROUTES = ["/dashboard/admin", "/store", "/lost"];

export default function AssistantLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  if (HIDDEN_ROUTES.some((route) => pathname?.startsWith(route))) return null;

  const toggle = () => {
    setOpen((v) => !v);
    setHasOpened(true);
  };

  return (
    <>
      {/* Stay mounted after the first open so the conversation survives closing. */}
      {hasOpened && <AssistantPanel open={open} onClose={() => setOpen(false)} />}

      <button
        type="button"
        onClick={toggle}
        onMouseEnter={() => void loadPanel()}
        onFocus={() => void loadPanel()}
        onTouchStart={() => void loadPanel()}
        aria-label={open ? "Close assistant" : "Ask Yoder, the NexaBundles assistant"}
        aria-expanded={open}
        // The button pops in; the pill inside floats. (Hover/press use the CSS
        // "scale" property, so they don't clash with the float's transform.)
        className="group fixed right-6 bottom-6 z-50 rounded-full focus:outline-none motion-safe:animate-yoder-in"
      >
        <span
          className={`relative flex h-12.5 items-center justify-center gap-2 rounded-full bg-[#1e3a8a] text-white shadow-xl transition-all duration-300 group-hover:scale-105 group-hover:bg-[#172554] group-focus-visible:ring-4 group-focus-visible:ring-[#1e3a8a]/40 group-active:scale-95 md:h-15 ${
            open ? "w-12.5 md:w-15" : "px-4 md:px-5 motion-safe:animate-yoder-float"
          }`}
        >
          {open ? (
            <X className="h-6 w-6" />
          ) : (
            <>
              <BotMessageSquare className="h-6 w-6 shrink-0 origin-bottom motion-safe:animate-yoder-wiggle group-hover:animate-none md:h-7 md:w-7" />
              <span className="text-sm font-bold whitespace-nowrap md:text-base">Ask Yoder</span>
            </>
          )}
        </span>
      </button>
    </>
  );
}

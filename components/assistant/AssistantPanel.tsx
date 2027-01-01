"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUp,
  BotMessageSquare,
  ExternalLink,
  MessageCircle,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import { extractCards } from "@/lib/assistant/orderCard";
import OrderCardView, { type CardState } from "./OrderCardView";

type ChatMessage = {
  role: "user" | "assistant";
  content: string; // assistant text may contain order cards (see orderCard.ts)
  error?: boolean;
  cards?: Record<string, CardState>; // what happened to each order card
};

const CARD_OUTCOME: Record<CardState["status"], string> = {
  idle: "waiting for the customer to tap Confirm",
  error: "not completed",
  cancelled: "cancelled by the customer",
  done: "confirmed and paid by the customer",
};

/** What the model sees of an earlier reply: its text plus a note per order card. */
function toHistoryText(m: ChatMessage) {
  if (m.role === "user") return m.content;
  const { text, cards } = extractCards(m.content);
  const notes = cards.map(
    (c) => `[Order card shown: ${c.label} to ${c.phone}, ${CARD_OUTCOME[m.cards?.[c.id]?.status ?? "idle"]}.]`,
  );
  return [text.trim(), ...notes].filter(Boolean).join("\n");
}

const STORAGE_KEY = "nexa_assistant_chat";
const MAX_INPUT = 2000;

const SUGGESTIONS = [
  "How much is MTN 5GB?",
  "Buy MTN 2GB for me",
  "Where is my last order?",
  "How do I buy a WASSCE checker?",
];

function loadSaved(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((m) => m && typeof m.content === "string") : [];
  } catch {
    return [];
  }
}

// ---- Tiny formatter: **bold**, links, site paths and "- " lists ----

// Pieces of a line that get special treatment, in priority order:
// [label](link), **bold**, full URLs, and site paths like /dashboard/packages.
const TOKEN =
  /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|https?:\/\/[^\s)]+|(?<![\w/])\/(?:buy|auth|dashboard|store)[\w\-/<>]*)/g;
const MD_LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/;
const PATH_OR_URL = /^(https?:\/\/\S+|\/(?:buy|auth|dashboard|store)[\w\-/<>]*)[.,;:!?]*$/;

/** Tidies a line so every way of writing a page becomes a plain path. */
function normalizeLine(line: string) {
  return (
    line
      // `code` marks around paths
      .replace(/`([^`]+)`/g, "$1")
      // nexabundles.com/dashboard/... or https://www.nexabundles.com/buy → /dashboard/..., /buy
      .replace(/(?:https?:\/\/)?(?:www\.)?nexabundles\.com(?=\/(?:buy|auth|dashboard|store)\b)/gi, "")
  );
}

type LinkButton = { href: string; label: string; external: boolean; whatsapp: boolean };

// Friendly button labels for the site's pages.
const PAGE_LABELS: Record<string, string> = {
  "/buy": "Buy data now",
  "/auth/signUp": "Create account",
  "/auth/signIn": "Sign in",
  "/auth/forgot-password": "Reset password",
  "/dashboard": "Dashboard",
  "/dashboard/wallet": "Top up wallet",
  "/dashboard/packages": "Buy bundles",
  "/dashboard/orders": "My orders",
  "/dashboard/transactions": "Transactions",
  "/dashboard/afa": "AFA registration",
  "/dashboard/role-upgrade": "Become an agent",
  "/dashboard/store": "My store",
  "/dashboard/store/prices": "Set store prices",
  "/dashboard/withdraw": "Withdraw profit",
  "/dashboard/referrals": "Referrals",
  "/dashboard/profile": "Profile",
};

/** A label that is just a URL, domain or path (e.g. [https://…](https://…)) is no label at all. */
function usableLabel(label?: string) {
  const l = label?.trim();
  if (!l || /^(https?:\/\/|www\.|\/)/i.test(l) || /\.(com|me|gh|org|net)(\/|$)/i.test(l)) return undefined;
  return l;
}

function toLink(raw: string, modelLabel?: string): LinkButton | null {
  modelLabel = usableLabel(modelLabel);
  const href = raw.replace(/[.,;:!?]+$/, "");
  if (!/^(https?:\/\/|\/)/.test(href)) return null;
  // A placeholder like /store/<name> isn't a real page.
  if (href.includes("<")) return null;
  if (/^https?:\/\//.test(href)) {
    const isWaChat = /wa\.me\//.test(href);
    const isWaChannel = /whatsapp\.com\/channel/.test(href);
    const isStore = /nexabundles\.com\/store\//.test(href);
    const host = href.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
    return {
      href,
      label: isWaChat
        ? "Chat on WhatsApp"
        : isWaChannel
          ? "Join WhatsApp channel"
          : isStore
            ? "Open store"
            : /youtube\.com|youtu\.be/.test(host)
              ? "Watch tutorial"
              : host,
      external: true,
      whatsapp: isWaChat || isWaChannel,
    };
  }
  const last = href.split("/").filter(Boolean).pop() ?? "Open";
  const fallback = href.startsWith("/store/")
    ? "Open store"
    : modelLabel?.trim() || last.replace(/[-_]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  return { href, label: PAGE_LABELS[href] ?? fallback, external: false, whatsapp: false };
}

/** Renders one line. Links become their bold label here and a button below the reply. */
function renderInline(text: string, links: LinkButton[]): ReactNode[] {
  const addLink = (key: number, raw: string, rawLabel?: string, trailing = "") => {
    const modelLabel = usableLabel(rawLabel);
    const link = toLink(raw, modelLabel);
    if (!link) return <Fragment key={key}>{modelLabel ?? raw}</Fragment>;
    if (!links.some((l) => l.href === link.href)) links.push(link);
    return (
      <Fragment key={key}>
        <strong className="font-semibold text-[#1e3a8a]">{modelLabel?.trim() || link.label}</strong>
        {trailing}
      </Fragment>
    );
  };

  return normalizeLine(text)
    .split(TOKEN)
    .map((part, i) => {
      if (!part) return null;

      // [Buy bundles](/dashboard/packages)
      const md = part.match(MD_LINK);
      if (md) return addLink(i, md[2], md[1]);

      if (part.startsWith("**") && part.endsWith("**")) {
        const inner = part.slice(2, -2).trim();
        // **/dashboard/packages** or **[Buy bundles](/dashboard/packages)**
        const innerMd = inner.match(MD_LINK);
        if (innerMd) return addLink(i, innerMd[2], innerMd[1]);
        if (PATH_OR_URL.test(inner)) return addLink(i, inner);
        return <strong key={i}>{inner}</strong>;
      }

      if (/^https?:\/\//.test(part) || part.startsWith("/")) {
        const href = part.replace(/[.,;:!?]+$/, "");
        // A placeholder like /store/<name> isn't a real page.
        if (href.includes("<")) return <code key={i}>{part}</code>;
        return addLink(i, href, undefined, part.slice(href.length));
      }
      return <Fragment key={i}>{part}</Fragment>;
    });
}

function LinkButtons({ links, onNavigate }: { links: LinkButton[]; onNavigate: () => void }) {
  if (links.length === 0) return null;
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {links.slice(0, 4).map((l) => {
        const cls = `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm transition active:scale-95 ${
          l.whatsapp
            ? "bg-[#25D366] text-white hover:bg-[#20bd5a]"
            : "bg-[#1e3a8a] text-white hover:bg-[#172554]"
        }`;
        const icon = l.whatsapp ? (
          <MessageCircle className="h-3.5 w-3.5" />
        ) : l.external ? (
          <ExternalLink className="h-3.5 w-3.5" />
        ) : (
          <ArrowRight className="h-3.5 w-3.5" />
        );
        return l.external ? (
          <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className={cls}>
            {l.label}
            {icon}
          </a>
        ) : (
          <Link key={l.href} href={l.href} onClick={onNavigate} className={cls}>
            {l.label}
            {icon}
          </Link>
        );
      })}
    </div>
  );
}

function FormattedText({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  const links: LinkButton[] = [];
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`l${blocks.length}`} className="my-1 list-disc space-y-0.5 pl-5">
          {list.map((item, i) => (
            <li key={i}>{renderInline(item, links)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const line of text.split("\n")) {
    const bullet = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (bullet) {
      list.push(bullet[1]);
      continue;
    }
    flush();
    if (line.trim()) blocks.push(<p key={`p${blocks.length}`}>{renderInline(line, links)}</p>);
  }
  flush();
  return (
    <div>
      <div className="space-y-1.5">{blocks}</div>
      <LinkButtons links={links} onNavigate={onNavigate} />
    </div>
  );
}

function AssistantReply({
  message,
  onNavigate,
  onCardChange,
}: {
  message: ChatMessage;
  onNavigate: () => void;
  onCardChange: (cardId: string, state: CardState) => void;
}) {
  const { text, cards } = extractCards(message.content);
  return (
    <>
      {text.trim() && (
        <div
          className={`max-w-[85%] wrap-anywhere rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-sm ring-1 ${
            message.error ? "bg-red-50 text-red-700 ring-red-200" : "bg-white ring-slate-200"
          }`}
        >
          <FormattedText text={text.trim()} onNavigate={onNavigate} />
        </div>
      )}
      {cards.map((card) => (
        <OrderCardView
          key={card.id}
          card={card}
          state={message.cards?.[card.id] ?? { status: "idle" }}
          onChange={(s) => onCardChange(card.id, s)}
          onNavigate={onNavigate}
        />
      ))}
    </>
  );
}

// ---- Panel ----

export default function AssistantPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>(loadSaved);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Keep the chat for this browser tab, so it survives page changes.
  useEffect(() => {
    if (streaming) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // Storage can be blocked (private mode); the chat still works.
    }
  }, [messages, streaming]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    // On phones, don't pop the keyboard open until the customer taps the box.
    if (!window.matchMedia("(max-width: 639px)").matches) inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Phones: the chat is full screen. Keep it sized to the part of the screen
  // above the keyboard (iPhone Safari doesn't do this for fixed elements), and
  // stop the page behind it from scrolling.
  useEffect(() => {
    const panel = panelRef.current;
    const vv = window.visualViewport;
    const mobile = window.matchMedia("(max-width: 639px)");
    if (!open || !panel || !mobile.matches) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const fit = () => {
      if (!vv) return;
      panel.style.height = `${vv.height}px`;
      panel.style.top = `${vv.offsetTop}px`;
      panel.style.bottom = "auto";
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);

    return () => {
      document.body.style.overflow = prevOverflow;
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      panel.style.height = "";
      panel.style.top = "";
      panel.style.bottom = "";
    };
  }, [open]);

  const setCardState = (index: number, cardId: string, state: CardState) =>
    setMessages((prev) =>
      prev.map((m, i) => (i === index ? { ...m, cards: { ...m.cards, [cardId]: state } } : m)),
    );

  const updateLast = (fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((prev) => {
      const next = [...prev];
      next[next.length - 1] = fn(next[next.length - 1]);
      return next;
    });

  async function send(text: string) {
    const question = text.trim().slice(0, MAX_INPUT);
    if (!question || streaming) return;

    const history = [
      ...messages
        .filter((m) => !m.error)
        .map((m) => ({ role: m.role, content: toHistoryText(m).slice(0, MAX_INPUT) }))
        .filter((m) => m.content.trim()),
      { role: "user" as const, content: question },
    ];
    setMessages([...messages, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map(({ role, content }) => ({ role, content })),
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const msg = (await res.text().catch(() => "")) || "Something went wrong. Please try again.";
        updateLast(() => ({ role: "assistant", content: msg, error: true }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (chunk) updateLast((m) => ({ ...m, content: m.content + chunk }));
      }
      updateLast((m) =>
        m.content.trim()
          ? m
          : { role: "assistant", content: "Sorry, I didn't get an answer. Please try again.", error: true },
      );
    } catch {
      if (controller.signal.aborted) {
        updateLast((m) => (m.content.trim() ? m : { ...m, content: "Stopped.", error: true }));
      } else {
        updateLast(() => ({
          role: "assistant",
          content: "I couldn't connect. Check your internet and try again.",
          error: true,
        }));
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  }

  const clearChat = () => {
    abortRef.current?.abort();
    setMessages([]);
    inputRef.current?.focus();
  };

  // Close the full-screen chat on phones when a link is followed.
  const onNavigate = () => {
    if (window.matchMedia("(max-width: 639px)").matches) onClose();
  };

  const last = messages[messages.length - 1];
  const thinking = streaming && last?.role === "assistant" && !last.content;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="NexaBundles assistant"
      aria-hidden={!open}
      // Always rendered so it can animate both ways. Opening grows it up out of
      // the "Ask Yoder" button; `starting:` animates the very first open too.
      className={`fixed inset-0 z-60 flex origin-bottom flex-col overflow-hidden bg-white shadow-2xl transition-[opacity,translate,scale,visibility] ease-out motion-reduce:transition-none sm:inset-auto sm:right-6 sm:bottom-24 sm:h-[min(560px,calc(100vh-8rem))] sm:w-95 sm:origin-bottom-right sm:rounded-2xl sm:border sm:border-slate-200 ${
        open
          ? "visible translate-y-0 scale-100 opacity-100 duration-300 starting:translate-y-6 starting:scale-95 starting:opacity-0"
          : "pointer-events-none invisible translate-y-6 scale-95 opacity-0 duration-200"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between bg-[#1e3a8a] px-4 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
            <BotMessageSquare className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">Yoder</p>
            <p className="text-[11px] leading-tight text-blue-100">NexaBundles assistant</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearChat}
              className="rounded-full p-2 text-blue-100 transition hover:bg-white/10 hover:text-white"
              aria-label="Start a new chat"
              title="New chat"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-blue-100 transition hover:bg-white/10 hover:text-white"
            aria-label="Close assistant"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4 text-sm text-slate-800">
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="max-w-[85%] wrap-anywhere rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 shadow-sm ring-1 ring-slate-200">
              Hi! I&apos;m Yoder. Ask me about bundle prices, buying data, checkers, AFA or becoming an agent. I can also place a data order for you, or track one with your phone number.
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-[#1e3a8a]/20 bg-white px-3 py-1.5 text-xs font-medium text-[#1e3a8a] transition hover:bg-blue-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap wrap-anywhere rounded-2xl rounded-tr-sm bg-[#1e3a8a] px-3.5 py-2.5 text-white">
                {m.content}
              </div>
            </div>
          ) : m.content ? (
            <AssistantReply
              key={i}
              message={m}
              onNavigate={onNavigate}
              onCardChange={(cardId, state) => setCardState(i, cardId, state)}
            />
          ) : null,
        )}

        {thinking && (
          <div className="flex w-fit items-center gap-1 rounded-2xl rounded-tl-sm bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200" aria-label="Yoder is typing">
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-slate-200 bg-white p-3"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-[#1e3a8a]/40 focus-within:ring-2 focus-within:ring-[#1e3a8a]/10">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, MAX_INPUT))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder="Type your question…"
            aria-label="Your question"
            className="max-h-28 flex-1 resize-none bg-transparent py-1 text-base text-slate-900 sm:text-sm outline-none placeholder:text-slate-400"
          />
          {streaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-white transition hover:bg-slate-800"
              aria-label="Stop answering"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e3a8a] text-white transition hover:bg-[#172554] disabled:opacity-40"
              aria-label="Send"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="mt-1.5 text-center text-[10px] text-slate-400">
          Yoder can make mistakes. For order problems, use WhatsApp support.
        </p>
      </form>
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

type Slide = {
  eyebrow: string;
  title: string;
  text: string;
  cta: { label: string; href: string };
  image: string;
  bg: string;
  overlay: string;
  titleColor: string;
  textColor: string;
  eyebrowColor: string;
  ctaClass: string;
  dark?: boolean;
};

const SLIDES: Slide[] = [
  {
    eyebrow: "MTN , Telecel ...",
    title: "Affordable Data In Ghana",
    text: "Buy cheap, non-expiry data in seconds. Doesn't work for Turbonet SIM.",
    cta: { label: "Buy Now", href: "/buy" },
    image: "/hero/slide-1.jpg",
    bg: "bg-[#1e3a8a]",
    overlay:
      "bg-[#1e3a8a]/40 md:bg-transparent md:bg-gradient-to-r md:from-[#1e3a8a]/95 md:via-[#1e3a8a]/55 md:to-transparent",
    titleColor: "text-white",
    textColor: "text-slate-200",
    eyebrowColor: "text-[#fdc700]",
    ctaClass: "bg-[#fdc700] text-black hover:bg-[#e6b400]",
  },
  {
    eyebrow: "Fastest delivery",
    title: "Top up once, buy anytime",
    text: "Fund your wallet and send data to any number. Track every order from one dashboard.",
    cta: { label: "Get Started", href: "/auth/signUp" },
    image: "/hero/slide-2.jpg",
    bg: "bg-[#fdc700]",
    overlay:
      "bg-[#fdc700]/40 md:bg-transparent md:bg-gradient-to-r md:from-[#fdc700]/95 md:via-[#fdc700]/65 md:to-transparent",
    titleColor: "text-slate-950",
    textColor: "text-slate-900",
    eyebrowColor: "text-[#1e3a8a]",
    ctaClass: "bg-[#1e3a8a] text-white hover:bg-[#172554]",
    dark: true,
  },
  {
    eyebrow: "Earn extra cash",
    title: "Start your own data business",
    text: "Become an agent, get your own store and set your own prices.",
    cta: { label: "Become an Agent", href: "/auth/signUp" },
    image: "/hero/slide-3.jpg",
    bg: "bg-slate-900",
    overlay:
      "bg-slate-900/40 md:bg-transparent md:bg-gradient-to-r md:from-slate-900/95 md:via-slate-900/55 md:to-transparent",
    titleColor: "text-white",
    textColor: "text-slate-300",
    eyebrowColor: "text-[#fb923c]",
    ctaClass: "bg-[#fb923c] text-white hover:bg-[#f97316]",
  },
  {
    eyebrow: "WASSCE • BECE",
    title: "Results Checker Vouchers",
    text: "Get WASSCE and BECE results checker vouchers instantly and check your results in minutes.",
    cta: { label: "Buy Checker", href: "/buy" },
    image: "/hero/slide-4.svg",
    bg: "bg-[#065f46]",
    overlay:
      "bg-[#065f46]/40 md:bg-transparent md:bg-gradient-to-r md:from-[#065f46]/95 md:via-[#065f46]/55 md:to-transparent",
    titleColor: "text-white",
    textColor: "text-emerald-50",
    eyebrowColor: "text-[#fdc700]",
    ctaClass: "bg-[#fdc700] text-black hover:bg-[#e6b400]",
  },
];

const INTERVAL = 5000;

export default function HeroSlider() {
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [broken, setBroken] = React.useState<Set<number>>(() => new Set());
  const touchX = React.useRef<number | null>(null);
  const count = SLIDES.length;

  const go = React.useCallback(
    (i: number) => setIndex(((i % count) + count) % count),
    [count]
  );

  React.useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => go(index + 1), INTERVAL);
    return () => window.clearTimeout(id);
  }, [index, paused, go]);

  return (
    <section
      className="w-full"
      aria-roledescription="carousel"
      aria-label="Highlights"
    >
      <div
        className="relative overflow-hidden"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
          touchX.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(index + 1);
          if (e.key === "ArrowLeft") go(index - 1);
        }}
      >
        {/* Track */}
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {SLIDES.map((s, i) => {
            const active = i === index;
            return (
              <div
                key={s.title}
                className={`${s.bg} relative w-full shrink-0 min-h-[380px] md:min-h-[510px] lg:min-h-[560px] flex items-center`}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                aria-hidden={!active}
              >
                {/* Background image + colour overlay */}
                {!broken.has(i) && (
                  <Image
                    src={s.image}
                    alt=""
                    fill
                    sizes="100vw"
                    preload={i === 0}
                    className="object-cover object-[75%_20%] md:object-center"
                    onError={() => setBroken((prev) => new Set(prev).add(i))}
                  />
                )}
                <div className={`absolute inset-0 ${s.overlay}`} />

                <div className="relative mx-auto w-full max-w-6xl px-7 pt-12 pb-16 sm:px-10 md:px-20 md:py-16">
                  {/* Copy */}
                  <div
                    className={`max-w-2xl mx-auto md:mx-0 text-center md:text-left transition-all duration-700 motion-reduce:transition-none ${
                      active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
                    }`}
                  >
                    <span
                      className={`block text-[10px] sm:text-xs font-black uppercase tracking-[0.25em] mb-3 ${s.eyebrowColor}`}
                    >
                      {s.eyebrow}
                    </span>
                    <h1
                      className={`text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05] mb-4 ${s.titleColor}`}
                    >
                      {s.title}
                    </h1>
                    <p
                      className={`text-sm sm:text-base lg:text-lg font-semibold leading-relaxed mb-7 max-w-lg mx-auto md:mx-0 ${s.textColor}`}
                    >
                      {s.text}
                    </p>
                    <Link
                      href={s.cta.href}
                      tabIndex={active ? 0 : -1}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-xs font-black tracking-widest uppercase shadow-md transition-all active:scale-[0.98] group ${s.ctaClass}`}
                    >
                      {s.cta.label}
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" strokeWidth={2.75} />
                    </Link>
                  </div>

                </div>
              </div>
            );
          })}
        </div>

        {/* Arrows */}
        <button
          type="button"
          onClick={() => go(index - 1)}
          aria-label="Previous slide"
          className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md hover:bg-white transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onClick={() => go(index + 1)}
          aria-label="Next slide"
          className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md hover:bg-white transition-colors cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
        </button>

        {/* Dots */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2">
          {SLIDES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => go(i)}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                SLIDES[index].dark
                  ? i === index
                    ? "w-8 bg-slate-900"
                    : "w-2 bg-slate-900/30 hover:bg-slate-900/60"
                  : i === index
                    ? "w-8 bg-white"
                    : "w-2 bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

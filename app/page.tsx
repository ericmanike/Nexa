"use client";

import React from "react";
import Link from "next/link";
import {
  RadioTower,
  Menu,
  X,
  Bell,
  Sparkles,
  Wallet,
  ShoppingBag,
  CheckCircle2,
  RefreshCw,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { signOut } from "next-auth/react";
import HeroSlider from "@/components/HeroSlider";

export default function Home() {
  const [menuOpen, setMenuOpen] = React.useState(false);

  // Lock page scroll and allow Escape to close while the drawer is open
  React.useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);
  return (
    <div className="min-h-screen w-full bg-[#f8fafc] text-slate-800 font-sans antialiased flex flex-col">
      {/* 1. Global Brand Header with Glassmorphism */}
      <header className="sticky top-0 z-50 flex h-16 w-full items-center justify-between border-b border-slate-100 bg-white/85 backdrop-blur-md px-4 shadow-sm sm:px-6 md:px-10 lg:px-16">
        <Link href="/" className="inline-flex items-center gap-2 group">
          <div className="h-8 w-8 rounded-lg bg-[#1e3a8a] flex items-center justify-center shadow-md shadow-red-500/20 group-hover:scale-105 transition-transform">
            <RadioTower className="h-5 w-5 text-white" />
          </div>
          <span className="text-[17px] font-black tracking-widest flex items-baseline gap-1 group-hover:opacity-90 transition-opacity">
            <span className="text-[#1e3a8a]">Nexa</span>
            <span className="text-[#fb923c]">Bundles</span> 

          </span>
        </Link>


        {/* Header Right Actions - Desktop */}
        <div className="hidden md:flex items-center gap-4">
          <Link
            href="/auth/signIn"
            className="text-xs font-black text-slate-600 tracking-wider uppercase hover:text-slate-900 transition-colors px-3 py-1.5"
          >
            Login
          </Link>
          <Link
            href="/buy"
            className="rounded-xl bg-[#fdc700] hover:bg-[#a98700] px-5 py-2.5 text-xs font-black text-black tracking-wider uppercase shadow-md shadow-red-600/10 transition-all active:scale-[0.98]"
          >
            Buy Now
          </Link>
        </div>

        {/* Mobile Hamburger Toggle */}
        <div className="flex md:hidden items-center">
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            type="button"
            className="text-slate-600 hover:text-slate-950 p-2 rounded-lg transition-colors cursor-pointer"
            aria-label="Toggle Menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
          >
            {menuOpen ? (
              <X className="h-6 w-6" strokeWidth={2.5} />
            ) : (
              <Menu className="h-6 w-6" strokeWidth={2.5} />
            )}
          </button>
        </div>

      </header>

      {/* Mobile Drawer (slides in from the left) */}
      <div
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-[60] bg-slate-950/20 transition-opacity duration-300 md:hidden ${
          menuOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        id="mobile-menu"
        aria-label="Mobile menu"
        inert={!menuOpen}
        className={`fixed inset-y-0 left-0 z-[70] flex h-full w-72 max-w-[80%] flex-col bg-white/20 backdrop-blur-lg border-r border-white/30 shadow-2xl transition-transform duration-300 ease-out motion-reduce:transition-none md:hidden ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-900/10 px-5">
          <span
            className={`text-[16px] font-black tracking-widest flex items-baseline gap-1 transition-all duration-500 ease-out motion-reduce:transition-none ${
              menuOpen ? "opacity-100 translate-x-0 delay-75" : "opacity-0 -translate-x-4"
            }`}
          >
            <span className="text-[#1e3a8a]">Nexa</span>
            <span className="text-[#fb923c]">Bundles</span>
          </span>
          <button
            onClick={() => setMenuOpen(false)}
            type="button"
            aria-label="Close menu"
            className="p-2 -mr-2 rounded-lg text-slate-500 hover:text-slate-950 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        <nav className="flex flex-col gap-3 px-5 py-6">
          <Link
            href="/auth/signIn"
            onClick={() => setMenuOpen(false)}
            className={`rounded-xl border border-slate-900/15 bg-white/30 py-3 text-center text-xs font-black text-slate-900 tracking-wider uppercase hover:bg-white/60 hover:text-slate-950 transition-all duration-500 ease-out motion-reduce:transition-none ${
              menuOpen ? "opacity-100 translate-x-0 delay-150" : "opacity-0 -translate-x-4 delay-0"
            }`}
          >
            Login
          </Link>
          <Link
            href="/buy"
            onClick={() => setMenuOpen(false)}
            className={`rounded-xl bg-[#fdc700] hover:bg-[#a98700] py-3 text-center text-xs font-black text-black tracking-wider uppercase shadow-md shadow-amber-400/20 active:scale-[0.98] transition-all duration-500 ease-out motion-reduce:transition-none ${
              menuOpen ? "opacity-100 translate-x-0 delay-250" : "opacity-0 -translate-x-4 delay-0"
            }`}
          >
            Buy Now
          </Link>
        </nav>
      </aside>

      {/* 2. Hero Presentation Layer */}
      <main className="flex-1 flex flex-col">
        {/* Hero Section */}
        <HeroSlider />

       

      
        {/* 6. App Promo Card */}
        <section className="w-full bg-[#f8fafc] py-8 sm:py-12 px-4 sm:px-6">
          <div className="mx-auto w-full max-w-6xl">
            <div className="relative overflow-hidden rounded-[24px] sm:rounded-[28px] bg-[#1e3a8a] shadow-[0_20px_45px_rgba(30,58,138,0.25)] min-h-[340px] md:min-h-[380px] py-6 sm:py-8 lg:py-10">
              <div className="relative z-10 grid md:grid-cols-2 items-center">
                {/* Copy */}
                <div className="p-7 sm:p-10 md:p-12 lg:p-16 text-center md:text-left">
                  <h2 className="text-3xl sm:text-5xl md:text-5xl lg:text-6xl xl:text-[68px] font-black text-white tracking-tight leading-[1.05] mb-4 lg:mb-6">
                    Buy Data With Ease 
                  </h2>
                  <p className="text-sm sm:text-base lg:text-lg xl:text-xl font-semibold text-slate-300 leading-relaxed mb-7 lg:mb-9 max-w-xs sm:max-w-md lg:max-w-lg mx-auto md:mx-0">
                    Top up your wallet, buy data and track every order from one
                    dashboard. 
                  
                  </p>
                  <Link
                    href="/auth/signIn"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white/90 px-8 py-3.5 lg:px-10 lg:py-4 text-xs lg:text-sm font-black text-white tracking-widest uppercase hover:bg-white hover:text-[#1e3a8a] transition-all active:scale-[0.98] group"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" strokeWidth={2.75} />
                  </Link>
                </div>

                {/* Phone mockups */}
                <div className="relative h-full min-h-[380px] flex justify-center md:justify-end md:pr-14 lg:pr-20">
                  {/* Front phone */}
                  <div className="relative mt-8 self-start w-[230px] h-[440px] rounded-[38px] bg-slate-900 p-2.5 shadow-[0_30px_60px_rgba(0,0,0,0.45)]">
                    <div className="h-full w-full rounded-[30px] bg-[#f8fafc] overflow-hidden flex flex-col">
                      {/* Top bar */}
                      <div className="bg-white border-b border-slate-100 px-3 pt-4 pb-2.5 flex items-center justify-between shrink-0">
                        <div className="h-6 w-6 rounded-md border border-slate-200 flex items-center justify-center">
                          <Menu className="h-3 w-3 text-slate-600" strokeWidth={2.5} />
                        </div>
                        <div className="flex items-center gap-2">
                          <Bell className="h-4 w-4 text-slate-400" />
                          <div className="h-6 w-6 rounded-full bg-[#1e3a8a] flex items-center justify-center">
                            <span className="text-[7px] font-black text-white">KO</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex-1 px-2.5 pt-2.5 space-y-2.5 overflow-hidden">
                        {/* Welcome card */}
                        <div className="rounded-[16px] bg-[#1e3a8a] px-3 py-3.5 text-white shadow-md">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="text-[8px] font-black leading-tight">Hello, Kojo!</p>
                              <p className="text-[6.5px] font-semibold text-slate-200">It is 9:41:00 AM</p>
                            </div>
                         
                          </div>
                          <p className="text-[5.5px] font-semibold text-slate-200 mt-1.5">
                            Purchase data bundles easily, manage orders, and earn profits.
                          </p>
                          <span className="inline-block mt-2 rounded-lg bg-white px-2 py-1 text-[7px] font-bold text-slate-700">
                            Buy Data
                          </span>
                        </div>

                        {/* Wallet card */}
                        <div className="rounded-[8px] bg-white p-2.5 shadow-md">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="text-[5.5px] font-bold text-slate-400 uppercase tracking-widest">Wallet Balance</p>
                              <p className="text-[12px] font-black text-slate-900 leading-tight mt-0.5">GH₵50.00</p>
                            </div>
                            <div className="h-5 w-5 rounded-md bg-blue-50 flex items-center justify-center">
                              <Wallet className="h-2.5 w-2.5 text-blue-600" />
                            </div>
                          </div>
                          <div className="mt-2 rounded-md bg-[#fb923c] py-1.5 text-center text-[6.5px] font-bold text-slate-900">
                            GH₵ Top up your wallet
                          </div>
                        </div>

                        {/* Orders card */}
                        <div className="rounded-[8px] bg-white p-2.5 shadow-md">
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-md bg-slate-100 border border-slate-200/50 flex items-center justify-center">
                              <ShoppingBag className="h-3 w-3 text-slate-600" />
                            </div>
                            <div>
                              <p className="text-[5.5px] font-bold text-slate-400 uppercase tracking-wider">Total Orders</p>
                              <p className="text-[12px] font-extrabold text-slate-900 leading-tight">24</p>
                            </div>
                          </div>
                          <div className="flex gap-1 mt-1.5">
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[5.5px] font-medium text-emerald-700">
                              <CheckCircle2 className="h-2 w-2" /> 22 Delivered
                            </span>
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[5.5px] font-medium text-slate-600">
                              <RefreshCw className="h-2 w-2" /> 2 Processing
                            </span>
                          </div>
                          <div className="mt-2 rounded-md bg-[#fb923c] py-1.5 flex items-center justify-center gap-0.5 text-[6px] font-bold uppercase tracking-wider text-slate-900">
                            View All Orders <ChevronRight className="h-2 w-2" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>






          {/* 5. Need Help? Section */}
        <section className="w-full bg-white border-t border-slate-100 py-16 px-4 text-center">
          <div className="mx-auto max-w-xl">
            <h2 className="text-3xl font-black text-slate-900 tracking-tight mb-3">
              Need Help?
            </h2>
            <p className="text-sm font-semibold text-slate-500 leading-relaxed mb-7">
              Have questions or need assistance? We&apos;re here to help!
            </p>
            <Link
              href="https://whatsapp.com/channel/0029VbCQ91f6LwHoZ9KDuc0U"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-xl bg-[#1e3a8a] hover:bg-[#172554] px-8 py-3.5 text-xs font-black text-white tracking-widest uppercase shadow-md shadow-blue-900/10 transition-all active:scale-[0.98] select-none"
            >
              Join Whatsapp Channel
            </Link>
          </div>
        </section>

      </main>

      {/* 5. Sleek Dark Footer */}
      <footer className="w-full bg-[#111827] text-slate-400 py-12 px-4 sm:px-6 md:px-10 lg:px-16 border-t border-slate-800">
        <div className="mx-auto w-full max-w-6xl flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-red-600 flex items-center justify-center shadow-md">
              <span className="text-white text-[10px] font-black">N</span>
            </div>
            <span className="text-[15px] font-black text-white tracking-widest flex items-baseline gap-1">
              <span className="text-white">Nexa</span>
              <span className="text-[#fb923c]">Bundles</span> 
              <span className="text-slate-500 text-[9px] font-semibold">GH</span>
            </span>
          </div>

          <div className="flex flex-wrap justify-center gap-6 text-xs font-bold uppercase tracking-wider">
            <Link href="/" className="hover:text-white transition-colors">
              Home
            </Link>

            <Link href="/auth/signUp" className="hover:text-white transition-colors">
              Become an Agent
            </Link>
            <Link href="/auth/signIn" className="hover:text-white transition-colors">
              Sign In
            </Link>
          </div>

          <p className="text-[11px] font-semibold text-slate-500">
            &copy; {new Date().getFullYear()} Nexa Bundles GH. All rights reserved.
          </p>
        </div>

        {/* Centered Developer Attribution */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 text-center">
          <p className="text-[12px] font-semibold text-slate-400">
            DEVELOPED  BY{" "}
            <Link
              href="https://wa.me/233509352247"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-200 hover:text-[#fb923c] font-bold underline underline-offset-2 transition-colors"
            >
              TEQVAULT SOLUTION
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

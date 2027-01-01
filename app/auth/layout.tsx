import React from "react";
import Link from "next/link";
import { RadioTower, ArrowRight, CirclePlay } from "lucide-react";
import type { Metadata } from "next";

// How to sign up and sign in (YouTube Short).
const TUTORIAL_VIDEO_URL = "https://www.youtube.com/shorts/DiVYi0syS6o";

export const metadata: Metadata = {
  title: "Authentication",
  description: "Sign in or create a free account with Nexa Bundles. Start your mobile data agent business or buy bundles directly.",
};

interface AuthLayoutProps {
  children: React.ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#f4f6f8] px-4 py-10 font-sans antialiased text-slate-800">
      
      {/* 1. Header (Logo & Subtitle) */}
      <div className="mb-6 flex flex-col items-center text-center">
        <Link href="/" className="inline-flex items-center gap-2.5 group mb-1.5">
          <div className="h-9 w-9 rounded-xl bg-[#1e3a8a] flex items-center justify-center shadow-md shadow-[#1e3a8a]/20 group-hover:scale-105 transition-transform">
            <RadioTower className="h-5.5 w-5.5 text-white" />
          </div>
          <span className="text-[27px] font-extrabold flex items-baseline leading-none">
            <span className="text-[#1e3a8a]">Nexa</span>
            <span className="text-[#fb923c] ml-1">Bundles</span> 
          </span>
        </Link>
       
      </div>

      {/* 2. "Buy without an account" banner */}
      <div className="w-full max-w-[430px] mb-5">
        <Link
          href="/buy"
          className="flex items-center justify-between gap-4 rounded-[20px] border border-slate-100 bg-white px-6 py-5 shadow-[0_10px_35px_rgba(0,0,0,0.04)] hover:border-slate-200 hover:shadow-[0_10px_35px_rgba(0,0,0,0.07)] transition-all duration-200 group"
        >
          <div className="flex flex-col text-left">
            <span className="text-[16px] font-bold tracking-tight text-[#0f172a] leading-snug">
              Want to buy now?
            </span>
            <span className="text-[13px] font-medium text-slate-500">
              Skip signup and purchase directly
            </span>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fdc700] text-black shadow-sm group-hover:bg-[#f0bd00] transition-colors">
            <ArrowRight
              className="h-5 w-5 group-hover:translate-x-0.5 transition-transform duration-200"
              strokeWidth={2.5}
            />
          </span>
        </Link>
      </div>

      {/* 3. The Dynamic Card Content (Children) */}
      <div className="w-full max-w-[430px]">
        {children}
      </div>

      {/* 4. Footer */}
      <div className="mt-6 flex flex-col items-center gap-2.5 text-center text-xs">
        <a
          href={TUTORIAL_VIDEO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-slate-600 shadow-sm hover:border-red-200 hover:text-red-600 transition-colors group"
        >
          <CirclePlay className="h-4 w-4 text-red-500 group-hover:scale-110 transition-transform" strokeWidth={2} />
          Need help? Watch the tutorial video
        </a>
        <span className="text-[11px] text-slate-400 font-medium">
          © {new Date().getFullYear()} Nexa Bundles GH
        </span>
        <p className="text-[11px] mt-5 font-medium text-slate-500">
          DEVELOPED BY{" "}
          <Link
            href="https://wa.me/233509352247"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-slate-700 hover:text-[#fb923c] underline underline-offset-2 transition-colors"
          >
            TEQVAULT SOLUTION
          </Link>
        </p>
      </div>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { Compass, ArrowLeft } from "lucide-react";

export default function LostPageContent() {
  const router = useRouter();

  return (
    <div className="min-h-screen w-full bg-[#f8fafc] text-slate-800 font-sans flex flex-col items-center justify-center relative overflow-hidden bg-grid-pattern selection:bg-[#fdc700] selection:text-slate-900 px-4 py-8">
      {/* Decorative ambient background glows */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[580px] h-[340px] sm:h-[580px] bg-gradient-to-tr from-blue-400/15 via-amber-300/10 to-orange-400/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-72 h-72 bg-blue-300/10 rounded-full blur-2xl pointer-events-none" />

      {/* Main Lost Content Area */}
      <div className="max-w-2xl w-full text-center space-y-8 animate-in fade-in zoom-in-95 duration-400 z-10">
        
        {/* Animated Compass / Lost Graphic */}
        <div className="relative inline-flex items-center justify-center mx-auto select-none">
          {/* Outer pulsating radar effect */}
          <div className="absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-blue-500/10 animate-ping opacity-75 pointer-events-none" />
          <div className="absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-amber-500/15 animate-pulse pointer-events-none" />
          
          {/* Compass badge card */}
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-white border border-slate-200/80 shadow-2xl shadow-slate-200/70 flex flex-col items-center justify-center group hover:scale-105 transition-all duration-300">
            <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-[#1e3a8a] to-[#2563eb] text-white shadow-lg shadow-blue-600/30">
              <Compass className="w-8 h-8 sm:w-9 sm:h-9 animate-[spin_12s_linear_infinite]" />
            </div>
            
          
          </div>
        </div>

        {/* Headline & Description */}
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 border border-red-200/70 text-red-600 text-xs font-bold tracking-wide shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
            <span>SIGNAL DISCONNECTED </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-slate-950 tracking-tight leading-tight">
            You Are Lost!
          </h1>

          <p className="text-sm sm:text-base font-medium text-slate-500 max-w-lg mx-auto leading-relaxed">
            Looks like you took an unexpected turn or this page has vanished into cyberspace. 
          </p>
        </div>

        {/* Action Button */}
        <div className="flex items-center justify-center pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#1e3a8a] hover:bg-[#1e40af] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-blue-900/20 cursor-pointer active:scale-95"
          >
            <ArrowLeft size={16} />
            <span>Go Back</span>
          </button>
        </div>
      </div>
    </div>
  );
}

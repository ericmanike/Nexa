"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, AlertTriangle, Search, ChevronDown, User, RefreshCw, PackageOpen, GraduationCap } from "lucide-react";
import BundleCard from "@/components/BundleCard";
import CheckerGrid, { type PublicChecker } from "@/components/CheckerGrid";
import CheckerPurchaseModal from "@/components/CheckerPurchaseModal";
import { toast, ToastContainer } from "react-toastify";
import { useRouter } from "next/navigation";
import NologinbuyModal from "@/components/NologinbuyModal";

interface Bundle {
  id: string;
  size: string;
  price: string;
  expiry: string;
}



interface PaystackMetadata {
    phoneNumber: string;
    network: string;
    bundleId: string;
    bundleName: string;
    provider: string;
    price: number;
    purchaseType: 'standard' | 'agent_store' | 'top_up';
    userId: string;
    agentId: string | null;

}
export default function BuyPage() {
  const router = useRouter();

  const [buyPhoneNumber, setBuyPhoneNumber] = useState("");
  const [buyBundle, setBuyBundle] = useState<any | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [purchaseSuccess, setPurchaseSuccess] = useState<string | null>(null);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [activeCarrier, setActiveCarrier] = useState<"mtn" | "telecel" | "airteltigo" | "results">("mtn");
  const [showTracker, setShowTracker] = useState(false);
  const [trackingCode, setTrackingCode] = useState("");
  const [trackingResult, setTrackingResult] = useState<any[] | string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [dbBundles, setDbBundles] = useState<any[]>([]);
  const [selectedChecker, setSelectedChecker] = useState<PublicChecker | null>(null);
  const [bundlesLoading, setBundlesLoading] = useState(true);
  const [bundlesError, setBundlesError] = useState(false);

  const [bundlesReloadKey, setBundlesReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/bundles")
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        // Filter to only active and regular user bundles
        setDbBundles(data.filter((b: any) => b.isActive && b.audience === "user"));
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to fetch database bundles", err);
        setBundlesError(true);
      })
      .finally(() => {
        if (!cancelled) setBundlesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bundlesReloadKey]);

  const retryBundles = () => {
    setBundlesLoading(true);
    setBundlesError(false);
    setBundlesReloadKey((k) => k + 1);
  };

  useEffect(() => {
    const loadPaystackScript = () => {
      if ((window as any).PaystackPop) return;
      const script = document.createElement("script");
      script.src = "https://js.paystack.co/v1/inline.js";
      script.async = true;
      document.body.appendChild(script);
    };
    loadPaystackScript();
  }, []);

  const handleBuyClick = (bundle: any) => {
    setBuyBundle(bundle);
    setPurchaseError(null);
    setPurchaseSuccess(null);
    setIsConfirmOpen(true);
  };

  const handleConfirmPurchase = async () => {
    setPurchaseError(null);
    setPurchaseSuccess(null);

    const mappedPrice = buyBundle ? Number(buyBundle.price) : 0;

    if (!buyPhoneNumber || buyPhoneNumber.trim().length < 10) {
      setPurchaseError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (!buyBundle) {
      setPurchaseError("Please select a data package bundle.");
      return;
    }

    const paystackKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
    if (!paystackKey) {
      setPurchaseError("Paystack public key configuration is missing.");
      return;
    }

    if (!(window as any).PaystackPop) {
      setPurchaseError("Payment system is still loading, please try again in a moment.");
      return;
    }

    setIsPurchasing(true);

    if (activeCarrier.toLocaleLowerCase() == "mtn") {
      try {
        const res = await fetch("/api/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ phone: buyPhoneNumber }),
        });
        const data = await res.json();
        if (!data.verified) {
          setPurchaseError("phone number is not verified");
          setIsPurchasing(false);
          return;
        }
      } catch (error) {
        console.error(" Phone number verification failed:", error);
      }
    }




    try {
      const statusRes = await fetch("/api/orders-status");
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        if (statusData.ordersClosed) {
          toast.error("Orders are currently close check back later");
          setIsConfirmOpen(false);
          setIsPurchasing(false);
          return;
        }
      }
    } catch (err) {
      console.error("Error checking orders status:", err);
    }

    try {
      const reference = "BUY-" + Date.now().toString();
      const networkMap: Record<string, string> = {
        mtn: "MTN",
        telecel: "Telecel",
        airteltigo: "AirtelTigo",
      };
      const network = networkMap[activeCarrier] || "MTN";
      const bundleName = buyBundle.name;
      const guestEmail = `${buyPhoneNumber}@nexabundles.com`;

      // Calculate total price with 2% tax rounded to 2 decimal places, then convert to GHS cents
      const tax = 0.02 * mappedPrice;
      const total = Math.round((mappedPrice + tax) * 100) / 100;
      const amountInCents = Math.round(total * 100);

      const handler = (window as any).PaystackPop.setup({
        key: paystackKey,
        email: guestEmail,
        currency: "GHS",
        amount: amountInCents,
        ref: reference,
        metadata:{
                    phoneNumber: buyPhoneNumber,
                    network: network,
                    bundleId: buyBundle.id,
                    bundleName: buyBundle.name.replaceAll('GB' ,''),
                    price: mappedPrice,
                    purchaseType: "standard", 
                    userId: "",
                    agentId: null,
        },
        onClose: () => {
          setIsPurchasing(false);
        },
        callback: function (response: any) {
          toast.success(`Purchase successful ,data bundle will be delived shortly`);
            setIsConfirmOpen(false);
            setIsPurchasing(false);
            setBuyPhoneNumber("");
            setBuyBundle(null);
        },
      });

      handler.openIframe();
    } catch (err: any) {
      setPurchaseError(err.message || "Failed to initialize payment.");
      setIsPurchasing(false);
    }
  };

  const handleTrackSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = trackingCode.trim();
    if (!phone) return;

    setIsSearching(true);
    setTrackingResult(null);

    try {
      const res = await fetch(`/api?phoneNumber=${encodeURIComponent(phone)}`);
      const data = await res.json();
      
      if (res.ok && data.found) {
        setTrackingResult(data.orders || []);
      } else {
        setTrackingResult(data.error || "No orders found for this phone number.");
      }
    } catch (err) {
      console.error(err);
      setTrackingResult("An error occurred while tracking your order. Please try again.");
    } finally {
      setIsSearching(false);
    }
  };

  const getActiveBundles = () => {
    const carrierMap: Record<string, string> = {
      mtn: "MTN",
      telecel: "Telecel",
      airteltigo: "AirtelTigo",
    };
    const targetNetwork = carrierMap[activeCarrier] || "MTN";
    return dbBundles.filter((b) => b.network === targetNetwork);
  };

  return (
    <div className="min-h-screen w-full bg-[#f8fafc] text-slate-800 font-sans antialiased pb-20">
      <ToastContainer />
      <CheckerPurchaseModal
        key={selectedChecker?._id ?? "none"}
        mode="paystack"
        checker={selectedChecker}
        onClose={() => setSelectedChecker(null)}
      />
      
      {/* 1. Global Brand Header */}
      <header className="sticky top-0 z-50 flex h-14 w-full items-center justify-between bg-white px-4 border-b border-slate-100 shadow-sm sm:px-6 md:px-10 lg:px-16">
        <Link href="/" className="inline-flex items-center gap-1.5 group">
          <ChevronLeft className="h-4.5 w-4.5 text-slate-600 group-hover:-translate-x-0.5 transition-transform" strokeWidth={2.5} />
          <span className="text-[17px] font-black tracking-widest flex items-baseline gap-1 group-hover:opacity-90 transition-opacity">
            <span className="text-[#1e3a8a]">Back</span>
          </span>
        </Link>

        <div className="flex items-center gap-4">
          {/* Mock Dark mode Toggle icon */}
          
          <Link
            href="/auth/signUp"
            className="rounded-lg bg-[#fbcb08] hover:bg-[#eab308] px-4 py-2 text-xs font-bold text-slate-900 shadow-sm transition-all active:scale-[0.98]"
          >
            Sign Up
          </Link>
        </div>
      </header>

      {/* Main Wrapper */}
      <main className="mx-auto w-full max-w-210 px-4 pt-8 sm:px-6 md:pt-10">
        
        {/* 2. Hero Titles */}
        <div className="mb-6 space-y-1.5 text-left">
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Buy Data Bundles
          </h1>
          <p className="text-[13px] font-semibold text-slate-500 flex flex-wrap items-center gap-1.5">
            <span>No account needed</span>
            <span className="text-slate-300">•</span>
            <span>Pay via MoMo</span>
            <span className="text-slate-300">•</span>
            <span> System Is Active 24/7 </span>
          </p>
        </div>

        {/* 3. Status Panels Stack */}
        <div className="space-y-3.5 mb-6">
          
          {/* Orange Banner: Duplicate Warning */}
          <div className="flex gap-3.5 rounded-2xl border border-amber-200 bg-[#fffbeb] p-4 text-[13px] leading-relaxed text-amber-900 shadow-sm">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" strokeWidth={1.8} />
            <div className="space-y-0.5">
              <span className="font-bold block text-amber-900">
                Important: No duplicate orders
              </span>
              <span className="text-amber-800">
                Placing more than one order for the <span className="font-extrabold text-amber-950 underline underline-offset-2">same phone number </span>at the same time will cause one of them to be <span className="font-bold">rejected</span>. 
                <span className="font-bold">No refund</span>  for rejected duplicates.
              </span>
            </div>
          </div>

          {/* Purple Banner: Interactive Toggleable Track Order Card */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#1e3a8a] text-white shadow-md">
            <button
              onClick={() => setShowTracker(!showTracker)}
              className="flex w-full items-center justify-between p-4 text-left cursor-pointer transition-colors hover:bg-[#2145a8]"
            >
              <div className="flex gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
                  <Search className="h-5.5 w-5.5" strokeWidth={2} />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[14px] font-bold block">
                    Track Your Order
                  </span>
                  <span className="text-xs text-indigo-100 font-medium">
                    Check delivery status by phone number 
                  </span>
                </div>
              </div>
              <ChevronDown
                className={`h-4.5 w-4.5 text-indigo-200 transition-transform duration-250 ${
                  showTracker ? "rotate-180" : ""
                }`}
                strokeWidth={2.5}
              />
            </button>

            {/* Expanded tracking console */}
            {showTracker && (
              <div className="border-t border-indigo-500 bg-[#3158c4] p-5 space-y-4 animate-in slide-in-from-top duration-200">
                <form onSubmit={handleTrackSearch} className="flex gap-2.5">
                  <input
                    type="text"
                    required
                    value={trackingCode}
                    onChange={(e) => setTrackingCode(e.target.value)}
                    placeholder="Enter phone number"
                    className="block flex-1 rounded-xl border border-[orange] bg-white/30 px-4 py-3 text-1xl text-slate-900 placeholder-slate-900  placeholder-text-1xl outline-none focus:ring-2 focus:ring-[orange] focus:border-[orange]"
                  />
                  <button
                    type="submit"
                    disabled={isSearching}
                    className="rounded-xl bg-white px-5 py-3 text-xs font-bold text-indigo-900 shadow hover:bg-slate-50 transition-colors disabled:opacity-50"
                  >
                    {isSearching ? "Searching..." : "Track"}
                  </button>
                </form>

                {/* Tracker outputs */}
                {trackingResult && (
                  <div className="rounded-xl bg-[#1e3a8a] p-4 border border-slate-700 text-xs font-medium leading-relaxed animate-in fade-in duration-300">
                    {typeof trackingResult === "string" ? (
                      <p className="text-slate-300">{trackingResult}</p>
                    ) : trackingResult.length === 0 ? (
                      <p className="text-slate-300">No orders found for this phone number.</p>
                    ) : (
                      <div className="space-y-3">
                        <p className="font-bold text-slate-200 border-b bg-[#1e3a8a] pb-1.5 mb-2">
                          Recent Orders Found ({trackingResult.length})
                        </p>
                        <div className="divide-y divide-slate-700 max-h-70 overflow-y-auto pr-1 space-y-3">
                          {trackingResult.map((order: any, idx: number) => (
                            <div key={order.transaction_id || idx} className="pt-2 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-100">{order.network} {order.bundleName}</span>
                                  <span className="text-[10px] font-mono text-slate-400">#{order.transaction_id ? (order.transaction_id.length > 10 ? order.transaction_id.slice(0, 10) + "..." : order.transaction_id) : ""}</span>
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  Recipient: {order.phoneNumber} • {new Date(order.createdAt).toLocaleString()}
                                </div>
                              </div>
                              <div className="flex items-center justify-between sm:justify-end gap-3">
                                <span className="font-extrabold text-slate-200">GH₵{order.price?.toFixed(2)}</span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider
                                  ${order.status === "delivered" || order.status === "completed" ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" :
                                    order.status === "failed" ? "bg-rose-500/20 text-rose-400 border border-rose-500/30" :
                                    order.status === "processing" ? "bg-sky-500/20 text-sky-400 border border-sky-500/30" :
                                    order.status === "refunded" ? "bg-purple-500/20 text-purple-400 border border-purple-500/30" :
                                    "bg-amber-500/20 text-amber-400 border border-amber-500/30"}`}>
                                  {order.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 4. Provider Selection Tabs */}
        <div className="mb-6 flex  flex-wrap gap-2.5">
          {/* MTN tab */}
          <button
            onClick={() => setActiveCarrier("mtn")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
              activeCarrier === "mtn"
                ? "bg-[#fbcb08] text-black shadow-sm border border-[#eab308]"
                : "bg-white border border-black text-black hover:bg-slate-50"
            }`}
          >
             MTN
          </button>
          
          {/* Telecel tab */}
          <button
            onClick={() => setActiveCarrier("telecel")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
              activeCarrier === "telecel"
                ? "bg-rose-600 text-white shadow-sm border border-rose-700"
                : "bg-white border border-black text-black hover:bg-slate-50"
            }`}
          >
            
            Telecel
          </button>

          {/* AirtelTigo tab */}
          <button
            onClick={() => setActiveCarrier("airteltigo")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
              activeCarrier === "airteltigo"
                ? "bg-violet-600 text-white shadow-sm border border-violet-700"
                : "bg-white border border-black text-black hover:bg-slate-50"
            }`}
          >
            
            AirtelTigo
          </button>

          {/* Results Checkers tab */}
          <button
            onClick={() => setActiveCarrier("results")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
              activeCarrier === "results"
                ? "bg-emerald-700 text-white shadow-sm border border-emerald-800"
                : "bg-white border border-black text-black hover:bg-slate-50"
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            Checkers
          </button>
        </div>

        {/* 5. Sub Info line */}
        <div className="mb-6 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/30 py-2.5 px-4 text-center">
          <p className="text-[11px] font-bold text-indigo-600 tracking-wide uppercase">
            No account needed • Pay with MoMo • Track order above
          </p>
        </div>

       
        {/* 7. Grid of Pricing Cards */}
        {activeCarrier === "results" ? (
          <div className="mb-10">
            <CheckerGrid onBuy={setSelectedChecker} />
          </div>
        ) : bundlesLoading ? (
          <div
            className="mb-10 grid grid-cols-2 md:grid-cols-3 gap-3"
            role="status"
            aria-live="polite"
          >
            <span className="sr-only">Loading bundles…</span>
            {Array.from({ length: 6 }).map((_, i) => (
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
        ) : bundlesError ? (
          <div className="mb-10 rounded-2xl border border-red-100 bg-red-50/60 px-6 py-10 text-center">
            <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-red-500" />
            <p className="text-sm font-bold text-slate-900 mb-1">Couldn&apos;t load bundles</p>
            <p className="text-xs text-slate-500 mb-5">Check your connection and try again.</p>
            <button
              type="button"
              onClick={retryBundles}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors cursor-pointer active:scale-[0.98]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </button>
          </div>
        ) : getActiveBundles().length === 0 ? (
          <div className="mb-10 rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center">
            <PackageOpen className="mx-auto mb-3 h-8 w-8 text-slate-400" />
            <p className="text-sm font-bold text-slate-900 mb-1">No bundles available</p>
            <p className="text-xs text-slate-500">There are no bundles for this network right now. Try another network.</p>
          </div>
        ) : (
        <div className="mb-10 grid grid-cols-2 md:grid-cols-3 gap-3 ">
          {getActiveBundles().map((bundle) => {
            const networkMap: Record<string, string> = {
              mtn: "MTN",
              telecel: "Telecel",
              airteltigo: "AirtelTigo",
            };
            const network = networkMap[activeCarrier] || "MTN";
            const priceVal = bundle.price;

            return (
              <BundleCard
                key={bundle._id}
                network={network}
                name={bundle.name}
                price={priceVal}
                onBuy={() => handleBuyClick(bundle)}
                onClick={() => handleBuyClick(bundle)}
              />
            );
          })}
        </div>
        )}

        {/* 8. Footer CTA Card */}
        <div className="rounded-3xl border border-slate-100 bg-white p-7 text-center shadow-[0_8px_30px_rgba(0,0,0,0.03)] sm:p-9">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 border border-amber-100 text-[#fbcb08]">
            <User className="h-6 w-6" strokeWidth={2} />
          </div>
         
          <p className="text-[13px] font-medium text-slate-500 mb-6 max-w-sm mx-auto leading-relaxed">
            Create a free account for order history and exclusive deals and get more features 
          </p>

          <div className="flex justify-center gap-3.5">
            <Link
              href="/auth/signIn"
              className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors active:scale-[0.98]"
            >
              Sign In
            </Link>
            <Link
              href="/auth/signUp"
              className="rounded-xl bg-[#fbcb08] hover:bg-[#eab308] px-5 py-3 text-xs font-bold text-slate-900 shadow-sm transition-colors active:scale-[0.98]"
            >
              Sign Up Free
            </Link>
          </div>
        </div>

      </main>

      <NologinbuyModal
        isOpen={isConfirmOpen}
        onClose={() => {
          setIsConfirmOpen(false);
          setBuyBundle(null);
          setPurchaseSuccess(null);
          setPurchaseError(null);
        }}
        bundle={buyBundle ? {
          id: buyBundle._id || buyBundle.id,
          name: buyBundle.name,
          price: buyBundle.price,
          size: parseFloat(buyBundle.name.replace("GB", "")) || 0
        } : null}
        network={activeCarrier === "mtn" ? "MTN" : activeCarrier === "telecel" ? "Telecel" : "AirtelTigo"}
        phoneNumber={buyPhoneNumber}
        setPhoneNumber={setBuyPhoneNumber}
        isPurchasing={isPurchasing}
        onConfirm={handleConfirmPurchase}
        error={purchaseError}
        success={purchaseSuccess}
      />
    </div>
  );
}

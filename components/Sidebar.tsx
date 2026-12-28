"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Home,
  Wifi,
  RadioTower,
  ShoppingCart,
  Star,
  Wallet,
  ArrowLeftRight,
  Gift,
  Store,
  Coins,
  User as UserIcon,
  X,
  Shield,
  ShieldCheck,
  Settings,
  Bell,
  BarChart3,
  GraduationCap
} from "lucide-react";

// Custom logo wrapper using Lucide Wifi
interface SidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  user: {
    name: string;
    email: string;
    role?: string;
  };
}

export default function Sidebar({ sidebarOpen, setSidebarOpen, user }: SidebarProps) {
  const pathname = usePathname();

  const sidebarItems = [
    { id: "dashboard", label: "Dashboard", href: "/dashboard", icon: Home, color: "bg-blue-100 text-blue-600" },
    { id: "packages", label: "Data Packages", href: "/dashboard/packages", icon: Wifi, color: "bg-emerald-100 text-emerald-600" },
    { id: "orders", label: "My Orders", href: "/dashboard/orders", icon: ShoppingCart, color: "bg-purple-100 text-purple-600" },
    { id: "afa", label: "AFA Orders", href: "/dashboard/afa", icon: Star, color: "bg-amber-100 text-amber-600" },
    { id: "wallet", label: "Wallet", href: "/dashboard/wallet", icon: Wallet, color: "bg-slate-100 text-slate-700" },
    { id: "transactions", label: "Transactions", href: "/dashboard/transactions", icon: ArrowLeftRight, color: "bg-orange-100 text-orange-600" },
    { id: "store", label: "My Store", href: "/dashboard/store", icon: Store, color: "bg-teal-100 text-teal-600" },
    { id: "role-upgrade", label: "Role Upgrade", href: "/dashboard/role-upgrade", icon: ShieldCheck, color: "bg-indigo-100 text-indigo-600" },
  ];

  if (user.role === "admin") {
    sidebarItems.length = 0;
    sidebarItems.push({
      id: "orders",
      label: "Orders & Settings",
      href: "/dashboard/admin/orders",
      icon: ShoppingCart,
      color: "bg-purple-100 text-purple-600"
    },
    {
      id: "afa",
      label: "AFA Orders",
      href: "/dashboard/admin/afa",
      icon: Star,
      color: "bg-amber-100 text-amber-600"
    },
    {
      id: "users",
      label: "Manage Users",
      href: "/dashboard/admin/users",
      icon: UserIcon,
      color: "bg-blue-100 text-blue-600"
    },
    {
      id: "bundles",
      label: "Manage Bundles",
      href: "/dashboard/admin/bundles",
      icon: Wifi,
      color: "bg-emerald-100 text-emerald-600"
    },


     {
      id: "store",
      label: "Manage Agent Stores",
      href: "/dashboard/admin/stores",
      icon: Store,
      color: "bg-emerald-100 text-emerald-600"
    },
    {
      id: "transactions", 
      label: "Transactions",
      href: "/dashboard/admin/transactions",
      icon: ArrowLeftRight,
      color: "bg-orange-100 text-orange-600"
    },
    {
      id: "notifications", 
      label: "Manage Notifications", 
      href: "/dashboard/admin/notifications",
      icon: Bell, 
      color: "bg-blue-100 text-blue-600"
    },
    {
      id: "withdrawals",
      label: "Withdrawals",
      href: "/dashboard/admin/withdrawals",
      icon: Coins,
      color: "bg-amber-100 text-amber-600"
    },
    {
      id: "analytics",
      label: "Sales Analytics",
      href: "/dashboard/admin/analytics",
      icon: BarChart3,
      color: "bg-sky-100 text-sky-600"
    },
    {
      id: "checkers",
      label: "Results Checkers",
      href: "/dashboard/admin/checkers",
      icon: GraduationCap,
      color: "bg-emerald-100 text-emerald-600"
    },   {
      id: "dashboard",
    label: "User Dashboard",
    href: "/dashboard",
    icon: UserIcon,
    color: "bg-gray-100 text-gray-700"
    })
  
  }

  

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-67.5 bg-white border-r border-slate-100 flex flex-col h-screen xl:sticky xl:top-0 transition-transform duration-300 xl:translate-x-0 xl:shrink-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header Block (Fixed) */}
        <div className="h-19 px-6 bg-[#1e3a8a] text-white  flex items-center justify-between shadow-sm shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-slate-900/10 flex items-center justify-center shadow-md">
              <RadioTower className="h-6 w-6 text-[#fcd34d]" />
            </div>
            
            <span className=" text-[10px] md:text-xl font-bold tracking-tight  select-none">
              <Link href="/">
              Nexa BundlesGh
              </Link> 
            </span>
            
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="xl:hidden p-1.5 rounded-lg bg-white/10 text-white hover:bg-slate-900/20 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation lists (SCROLLABLE AREA) */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            // Match pathname exactly or match subroutes if necessary
            const isActive = pathname === item.href;
            
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl transition-all duration-200 group text-left cursor-pointer ${
                  isActive
                    ? "bg-[#1e3a8a] text-[white] border-l-2 border-[#fb923c] shadow-sm"
                    : "text-slate-600 hover:text-slate-950 hover:bg-slate-50"
                }`}
              >
                <div
                  className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform ${
                    isActive ? "bg-blue-600 text-white shadow-md shadow-blue-500/20" : item.color
                  }`}
                >
                  <Icon size={18} />
                </div>
                <span className="text-[13px] font-semibold tracking-wide">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Footer Log out (Fixed at bottom) */}
        <div className="p-4 border-t border-slate-100 shrink-0">
          
        
            <button
            onClick={() =>
              
               signOut({ callbackUrl: "/auth/signIn" })}
            className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-100 text-slate-600 text-xs font-bold uppercase tracking-wider transition-all"
          >
            Log Out
          </button>
         
        </div>
      </aside>

      {/* Backdrop overlay for mobile sidebar */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm xl:hidden transition-opacity"
        />
      )}
    </>
  );
}

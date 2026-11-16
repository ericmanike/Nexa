"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Search, CheckCircle2, XCircle, ShoppingBag, Trash2, Copy, RefreshCw,
  CreditCard, Users, ShieldCheck, Tag, Save, Filter, Download, Calendar,
  ArrowUpDown, X, ChevronLeft, ChevronRight, SlidersHorizontal, Check,
  RotateCcw
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { formatCurrency } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "react-toastify";
import Loader from "../../loading";

const STATUS_OPTIONS = [
  { value: "all", label: "All Orders" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "delivered", label: "Delivered" },
  { value: "failed", label: "Failed" },
  { value: "placed", label: "Placed" },
  { value: "reversed", label: "Reversed" },
  { value: "refunded", label: "Refunded" },
];

export default function AdminOrdersPage() {
  const pathname = usePathname();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [stats, setStats] = useState({ users: 0, orders: 0, sales: 0 });
  const [dakaziStats, setDakaziStats] = useState({
    toppilyBalance: null as any,
    agentPortalBalance: null as any,
  });
  const [ordersClosed, setOrdersClosed] = useState(false);
  const [ordersClosedUpdating, setOrdersClosedUpdating] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState("dakazina");
  const [savingProvider, setSavingProvider] = useState(false);
  const [agentUpgradeFee, setAgentUpgradeFee] = useState<number | string>(50);
  const [savingAgentFee, setSavingAgentFee] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [bundles, setBundles] = useState<any[]>([]);
  const [newOrder, setNewOrder] = useState({ network: "MTN", bundleName: "", phoneNumber: "" });

  // Filter & Search states
  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [networkFilter, setNetworkFilter] = useState("all");
  const [datePreset, setDatePreset] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    const fetchEverything = async () => {
      try {
        const [ordersRes, statsRes, dakaziRes, ordersClosedRes, bundlesRes] = await Promise.all([
          fetch("/api/admin/orders"),
          fetch("/api/admin/stats"),
          fetch("/api/testingDakazi"),
          fetch("/api/admin/settings/orders-closed"),
          fetch("/api/bundles"),
        ]);

        if (ordersRes.ok) setOrders(await ordersRes.json());
        if (statsRes.ok) setStats(await statsRes.json());
        if (dakaziRes.ok) setDakaziStats(await dakaziRes.json());
        if (ordersClosedRes.ok) {
          const data = await ordersClosedRes.json();
          setOrdersClosed(Boolean(data?.ordersClosed));
          if (data?.provider) setSelectedProvider(data.provider);
          if (data?.agentUpgradeFee !== undefined) setAgentUpgradeFee(data.agentUpgradeFee);
        }
        if (bundlesRes.ok) {
          const data = await bundlesRes.json();
          setBundles(data.filter((b: any) => b.isActive));
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchEverything();
  }, []);

  const handleSaveAgentFee = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericFee = Number(agentUpgradeFee);
    if (isNaN(numericFee) || numericFee < 0) {
      toast.error("Please enter a valid non-negative price");
      return;
    }
    setSavingAgentFee(true);
    try {
      const res = await fetch("/api/admin/settings/orders-closed", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentUpgradeFee: numericFee }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.agentUpgradeFee !== undefined) setAgentUpgradeFee(data.agentUpgradeFee);
        toast.success(`Agent registration price updated to ${formatCurrency(numericFee)}!`);
      } else {
        toast.error("Failed to update registration price");
      }
    } catch {
      toast.error("Error saving registration price");
    } finally {
      setSavingAgentFee(false);
    }
  };

  const handleToggleOrdersClosed = async () => {
    const nextValue = !ordersClosed;
    setOrdersClosedUpdating(true);
    try {
      const res = await fetch("/api/admin/settings/orders-closed", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ordersClosed: nextValue }),
      });
      if (res.ok) {
        const data = await res.json();
        setOrdersClosed(Boolean(data?.ordersClosed));
        toast.success(`Orders successfully ${nextValue ? "closed" : "opened"}!`);
      } else {
        toast.error("Failed to update setting");
      }
    } catch {
      toast.error("Error updating setting");
    } finally {
      setOrdersClosedUpdating(false);
    }
  };

  const handleProviderChange = async (provider: string) => {
    setSelectedProvider(provider);
    setSavingProvider(true);
    try {
      const res = await fetch("/api/admin/settings/orders-closed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      if (res.ok) {
        toast.success(`API Provider set to ${provider}`);
      } else {
        toast.error("Failed to update provider");
      }
    } catch {
      toast.error("Error updating provider");
    } finally {
      setSavingProvider(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, status: string) => {
    setProcessingId(orderId);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, id: orderId }),
      });
      if (res.ok) {
        const updatedOrder = await res.json();
        setOrders(orders.map((o) => (o._id === orderId ? updatedOrder : o)));
        toast.success(`Order status updated to ${status}`);
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error("Error: " + (data.error || "Failed to update status"));
      }
    } catch {
      toast.error("Error updating status");
    } finally {
      setProcessingId(null);
    }
  };

  const handleRetryOrder = async (orderId: string) => {
    setProcessingId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "pending" }),
      });
      if (res.ok) {
        const updatedOrder = await res.json();
        setOrders(orders.map((o) => (o._id === orderId ? updatedOrder : o)));
        toast.success("Order retry initiated successfully");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error("Retry failed: " + (data.error || "Failed to retry order"));
      }
    } catch {
      toast.error("Error retrying order");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to delete this order?")) return;
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, { method: "DELETE" });
      if (res.ok) {
        setOrders(orders.filter((o) => o._id !== orderId));
        toast.success("Order deleted successfully");
      } else {
        toast.error("Failed to delete order");
      }
    } catch {
      toast.error("Error deleting order");
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrder.network || !newOrder.bundleName || !newOrder.phoneNumber) {
      toast.warn("Please fill in all fields.");
      return;
    }
    setCreatingOrder(true);
    try {
      const res = await fetch("/api/admin/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newOrder),
      });
      if (res.ok) {
        const data = await res.json();
        setOrders([data.order, ...orders]);
        setIsCreateModalOpen(false);
        setNewOrder({ network: "MTN", bundleName: "", phoneNumber: "" });
        toast.success("Order created successfully!");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error("Failed to create order: " + (data.message || "Unknown error"));
      }
    } catch {
      toast.error("Error creating order");
    } finally {
      creatingOrder && setCreatingOrder(false);
    }
  };

  // Status counts across all orders
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: orders.length,
      pending: 0,
      processing: 0,
      delivered: 0,
      failed: 0,
      placed: 0,
      reversed: 0,
      refunded: 0,
    };
    for (const o of orders) {
      const s = (o.status || "").toLowerCase();
      if (counts[s] !== undefined) {
        counts[s]++;
      } else {
        counts[s] = (counts[s] || 0) + 1;
      }
    }
    return counts;
  }, [orders]);

  // Network counts across all orders
  const networkCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: orders.length,
      MTN: 0,
      Telecel: 0,
      AT: 0,
    };
    for (const o of orders) {
      const net = (o.network || "").toLowerCase();
      if (net.includes("mtn")) counts.MTN++;
      else if (net.includes("telecel") || net.includes("voda")) counts.Telecel++;
      else if (net.includes("at") || net.includes("airtel")) counts.AT++;
    }
    return counts;
  }, [orders]);

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      // Search text query
      if (orderSearchQuery.trim()) {
        const q = orderSearchQuery.toLowerCase().trim();
        const matches =
          (order.transaction_id?.toLowerCase() || "").includes(q) ||
          (order.user?.name?.toLowerCase() || "").includes(q) ||
          (order.user?.email?.toLowerCase() || "").includes(q) ||
          (order.phoneNumber?.toLowerCase() || "").includes(q) ||
          (order.network?.toLowerCase() || "").includes(q) ||
          (order.bundleName?.toLowerCase() || "").includes(q) ||
          (order.status?.toLowerCase() || "").includes(q);
        if (!matches) return false;
      }

      // Status filter
      if (statusFilter !== "all") {
        if ((order.status || "").toLowerCase() !== statusFilter.toLowerCase()) {
          return false;
        }
      }

      // Network filter
      if (networkFilter !== "all") {
        const net = (order.network || "").toLowerCase();
        if (networkFilter === "MTN" && !net.includes("mtn")) return false;
        if (networkFilter === "Telecel" && !net.includes("telecel") && !net.includes("voda")) return false;
        if (networkFilter === "AT" && !net.includes("at") && !net.includes("airtel")) return false;
      }


      // Date preset filter
      if (datePreset !== "all") {
        if (!order.createdAt) return false;
        const d = new Date(order.createdAt);
        if (isNaN(d.getTime())) return false;

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        if (datePreset === "today") {
          if (d < startOfToday) return false;
        } else if (datePreset === "yesterday") {
          const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
          if (d < startOfYesterday || d >= startOfToday) return false;
        } else if (datePreset === "week") {
          const weekAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
          if (d < weekAgo) return false;
        } else if (datePreset === "month") {
          const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
          if (d < startOfMonth) return false;
        } else if (datePreset === "custom") {
          if (startDate) {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            if (d < start) return false;
          }
          if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            if (d > end) return false;
          }
        }
      }

      return true;
    });
  }, [orders, orderSearchQuery, statusFilter, networkFilter, datePreset, startDate, endDate]);

  // Sort filtered orders
  const sortedOrders = useMemo(() => {
    return [...filteredOrders].sort((a, b) => {
      if (sortBy === "newest") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === "oldest") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === "price_desc") {
        return (Number(b.price) || 0) - (Number(a.price) || 0);
      }
      if (sortBy === "price_asc") {
        return (Number(a.price) || 0) - (Number(b.price) || 0);
      }
      return 0;
    });
  }, [filteredOrders, sortBy]);


  // Active filters count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (orderSearchQuery.trim()) count++;
    if (statusFilter !== "all") count++;
    if (networkFilter !== "all") count++;
    if (datePreset !== "all") count++;
    if (sortBy !== "newest") count++;
    return count;
  }, [orderSearchQuery, statusFilter, networkFilter, datePreset, sortBy]);

  // Reset all filters
  const resetAllFilters = () => {
    setOrderSearchQuery("");
    setStatusFilter("all");
    setNetworkFilter("all");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
    setSortBy("newest");
    setCurrentPage(1);
  };

  // Pagination calculation
  const totalPages = pageSize === -1 ? 1 : Math.max(1, Math.ceil(sortedOrders.length / pageSize));
  const paginatedOrders = useMemo(() => {
    if (pageSize === -1) return sortedOrders;
    const start = (currentPage - 1) * pageSize;
    return sortedOrders.slice(start, start + pageSize);
  }, [sortedOrders, currentPage, pageSize]);

  // Export filtered orders as CSV
  const handleExportCSV = () => {
    if (!sortedOrders.length) {
      toast.info("No orders to export");
      return;
    }
    const headers = [
      "Order ID",
      "User Name",
      "User Email",
      "Phone Number",
      "Network",
      "Bundle Name",
      "Price (GHS)",
      "Status",
      "Payment Source",
      "Date",
      "Time",
    ];

    const rows = sortedOrders.map((o) => [
      `"${o.transaction_id || ""}"`,
      `"${(o.user?.name || "Unknown").replace(/"/g, '""')}"`,
      `"${(o.user?.email || "").replace(/"/g, '""')}"`,
      `"${o.phoneNumber || ""}"`,
      `"${o.network || ""}"`,
      `"${(o.bundleName || "").replace(/"/g, '""')}"`,
      o.price != null ? o.price : 0,
      `"${o.status || ""}"`,
      `"${o.transaction_id?.startsWith("paid_") ? "Direct / Gateway" : "Wallet / Manual"}"`,
      `"${o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}"`,
      `"${o.createdAt ? new Date(o.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `orders-${statusFilter !== "all" ? statusFilter + "-" : ""}${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${sortedOrders.length} orders to CSV`);
  };

  if (loading) {
    return <Loader />;
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-3 duration-400">
      {/* Stats Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Platform Stats</h2>
          <p className="text-sm text-zinc-500 mt-0.5">Live overview of your platform</p>
        </div>
        <button
          type="button"
          onClick={handleToggleOrdersClosed}
          disabled={ordersClosedUpdating}
          className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 text-xs md:text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed
            ${ordersClosed
              ? "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
              : "bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
            }`}
          title={ordersClosed ? "Orders are closed. Click to open." : "Orders are open. Click to close."}
        >
          <ShoppingBag size={14} />
          {ordersClosed ? "Open Orders" : "Close Orders"}
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-zinc-200 hover:border-green-400 transition-colors bg-white flex flex-col h-full py-3">
          <CardContent className="p-4 flex flex-col justify-between flex-1">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-green-100 text-green-600 rounded-lg">
                <CreditCard size={16} />
              </div>
              <p className="text-zinc-500 text-xs font-medium">Account Balances</p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Toppily</span>
                <span className="text-xs font-bold text-zinc-900">
                  {dakaziStats.toppilyBalance?.balance != null
                    ? formatCurrency(dakaziStats.toppilyBalance.balance)
                    : "—"}
                </span>
              </div>
              <div className="border-t border-zinc-100" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Agent Portal</span>
                <span className="text-xs font-bold text-zinc-900">
                  {dakaziStats.agentPortalBalance?.balance != null
                    ? formatCurrency(dakaziStats.agentPortalBalance.balance)
                    : "—"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 hover:border-green-400 transition-colors bg-white flex flex-col h-full py-3">
          <CardContent className="p-4 flex flex-col justify-between flex-1">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                <CreditCard size={16} />
              </div>
              <p className="text-zinc-500 text-xs font-medium">Total Sales</p>
            </div>
            <h3 className="text-xl font-bold text-zinc-900 mt-auto pt-2">{formatCurrency(stats.sales)}</h3>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 hover:border-purple-400 transition-colors bg-white flex flex-col h-full py-3">
          <CardContent className="p-4 flex flex-col justify-between flex-1">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-purple-100 text-purple-600 rounded-lg">
                <ShoppingBag size={16} />
              </div>
              <p className="text-zinc-500 text-xs font-medium">Total Orders</p>
            </div>
            <h3 className="text-xl font-bold text-zinc-900 mt-auto pt-2">{stats.orders}</h3>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 hover:border-slate-300 transition-colors bg-white flex flex-col h-full py-3">
          <CardContent className="p-4 flex flex-col justify-between flex-1">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-slate-100 text-slate-600 rounded-lg">
                <Users size={16} />
              </div>
              <p className="text-zinc-500 text-xs font-medium">Total Users</p>
            </div>
            <h3 className="text-xl font-bold text-zinc-900 mt-auto pt-2">{stats.users}</h3>
          </CardContent>
        </Card>
      </div>

      {/* API Providers */}
      <Card className="border-zinc-200 bg-white">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3 py-3">
            <h3 className="text-sm font-semibold text-zinc-900">API Provider</h3>
            {savingProvider && (
              <span className="text-xs text-zinc-400 animate-pulse">Saving...</span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { value: "agentportal", label: "Agent Portal" },
              { value: "toppily", label: "Toppily" },
              { value: "databundlehub", label: "Databundlehub" }
            ].map((provider) => (
              <label
                key={provider.value}
                className={`inline-flex items-center gap-2 cursor-pointer px-4 py-2.5 rounded-lg border text-sm font-medium transition-all select-none
                  ${selectedProvider === provider.value
                    ? "border-purple-600 bg-purple-50 text-purple-700 ring-1 ring-purple-600"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100"}`}
              >
                <input
                  type="radio"
                  name="apiProvider"
                  value={provider.value}
                  checked={selectedProvider === provider.value}
                  onChange={(e) => handleProviderChange(e.target.value)}
                  className="accent-purple-600 w-4 h-4"
                />
                {provider.label}
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Orders Section */}
      <div className="pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-zinc-900">Customer Orders</h2>
          <p className="text-sm text-zinc-500 mt-0.5">Filter, search, track, and manage all customer purchases</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 px-3.5 py-2 rounded-lg text-xs md:text-sm font-medium transition-colors shadow-sm"
            title="Download filtered orders as CSV"
          >
            <Download size={15} />
            Export CSV
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs md:text-sm font-medium transition-colors shadow-sm flex items-center gap-1.5"
          >
            <span>+</span> Create Order
          </button>
        </div>
      </div>

      {/* Main Filter & Table Card */}
      <Card className="border-zinc-200 bg-white overflow-hidden shadow-sm">
        <div className="p-4 md:p-6 border-b border-zinc-100 space-y-4 bg-white">
          {/* Status Quick Pills Tabs */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                <Filter size={12} /> Status Filter
              </span>
              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors"
                >
                  <RotateCcw size={12} /> Reset Filters ({activeFiltersCount})
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-0.5 no-scrollbar">
              {STATUS_OPTIONS.map((opt) => {
                const isSelected = statusFilter === opt.value;
                const count = statusCounts[opt.value] || 0;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setStatusFilter(opt.value);
                      setCurrentPage(1);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-150 select-none cursor-pointer
                      ${isSelected
                        ? "bg-zinc-900 text-white shadow-sm ring-2 ring-zinc-900/10"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-900"
                      }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-zinc-200/80 text-zinc-700"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Secondary Controls Bar: Search + Network + Date + Source + Sort */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            {/* Search Input */}
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
              <input
                type="text"
                placeholder="Search by ID, name, phone, bundle..."
                value={orderSearchQuery}
                onChange={(e) => {
                  setOrderSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-zinc-50 border border-zinc-200 rounded-lg pl-9 pr-8 py-2 text-xs sm:text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors w-full placeholder-zinc-400"
              />
              {orderSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderSearchQuery("");
                    setCurrentPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200 transition-colors"
                  title="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Network Selector */}
            <div className="relative">
              <select
                value={networkFilter}
                onChange={(e) => {
                  setNetworkFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by Network"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-zinc-700 hover:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer transition-colors"
              >
                <option value="all">All Networks ({orders.length})</option>
                <option value="MTN">MTN ({networkCounts.MTN})</option>
                <option value="Telecel">Telecel ({networkCounts.Telecel})</option>
                <option value="AT">AT ({networkCounts.AT})</option>
              </select>
            </div>

            {/* Date Preset Selector */}
            <div className="relative">
              <select
                value={datePreset}
                onChange={(e) => {
                  setDatePreset(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by Date"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-zinc-700 hover:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer transition-colors"
              >
                <option value="all">Date: All Time</option>
                <option value="today">Date: Today</option>
                <option value="yesterday">Date: Yesterday</option>
                <option value="week">Date: Last 7 Days</option>
                <option value="month">Date: This Month</option>
                <option value="custom">Date: Custom Range...</option>
              </select>
            </div>

            {/* Sort Order Selector */}
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Sort orders"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-zinc-700 hover:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer transition-colors"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="price_desc">Sort: Amount (High to Low)</option>
                <option value="price_asc">Sort: Amount (Low to High)</option>
              </select>
            </div>
          </div>

          {/* Custom Date Range Picker inputs when custom is selected */}
          {datePreset === "custom" && (
            <div className="flex flex-wrap items-center gap-3 p-3 bg-zinc-50 rounded-lg border border-zinc-200 text-xs animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-zinc-500" />
                <span className="text-zinc-600 font-medium">From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bg-white border border-zinc-200 rounded px-2.5 py-1 text-xs text-zinc-900 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-zinc-600 font-medium">To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bg-white border border-zinc-200 rounded px-2.5 py-1 text-xs text-zinc-900 focus:outline-none focus:border-blue-500"
                />
              </div>
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                    setCurrentPage(1);
                  }}
                  className="text-blue-600 hover:text-blue-800 text-xs font-semibold underline ml-2"
                >
                  Clear dates
                </button>
              )}
            </div>
          )}


          {/* Active Filter Tags Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 text-xs text-zinc-600">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-zinc-500">
                Showing <strong className="text-zinc-900 font-semibold">{filteredOrders.length}</strong> of{" "}
                <strong className="text-zinc-900 font-semibold">{orders.length}</strong> orders
              </span>

              {statusFilter !== "all" && (
                <span className="inline-flex items-center gap-1 bg-zinc-100 text-zinc-800 px-2 py-0.5 rounded-full text-[11px] font-medium border border-zinc-200">
                  Status: <span className="capitalize">{statusFilter}</span>
                  <button type="button" onClick={() => setStatusFilter("all")} className="hover:text-red-500 ml-0.5">
                    <X size={12} />
                  </button>
                </span>
              )}
              {networkFilter !== "all" && (
                <span className="inline-flex items-center gap-1 bg-zinc-100 text-zinc-800 px-2 py-0.5 rounded-full text-[11px] font-medium border border-zinc-200">
                  Network: {networkFilter}
                  <button type="button" onClick={() => setNetworkFilter("all")} className="hover:text-red-500 ml-0.5">
                    <X size={12} />
                  </button>
                </span>
              )}
              {datePreset !== "all" && (
                <span className="inline-flex items-center gap-1 bg-zinc-100 text-zinc-800 px-2 py-0.5 rounded-full text-[11px] font-medium border border-zinc-200">
                  Date: {datePreset === "custom" ? `${startDate || 'Start'} to ${endDate || 'End'}` : datePreset}
                  <button type="button" onClick={() => { setDatePreset("all"); setStartDate(""); setEndDate(""); }} className="hover:text-red-500 ml-0.5">
                    <X size={12} />
                  </button>
                </span>
              )}
              {orderSearchQuery.trim() && (
                <span className="inline-flex items-center gap-1 bg-zinc-100 text-zinc-800 px-2 py-0.5 rounded-full text-[11px] font-medium border border-zinc-200">
                  Search: &ldquo;{orderSearchQuery}&rdquo;
                  <button type="button" onClick={() => setOrderSearchQuery("")} className="hover:text-red-500 ml-0.5">
                    <X size={12} />
                  </button>
                </span>
              )}
              {sortBy !== "newest" && (
                <span className="inline-flex items-center gap-1 bg-zinc-100 text-zinc-800 px-2 py-0.5 rounded-full text-[11px] font-medium border border-zinc-200">
                  Sort: {sortBy.replace("_", " ")}
                  <button type="button" onClick={() => setSortBy("newest")} className="hover:text-red-500 ml-0.5">
                    <X size={12} />
                  </button>
                </span>
              )}
            </div>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-medium text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={12} />
                Clear all filters
              </button>
            )}
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-50 text-zinc-500 font-medium whitespace-nowrap">
              <tr>
                <th className="px-6 py-4 border-b">Order ID</th>
                <th className="px-6 py-4 border-b">User</th>
                <th className="px-6 py-4 border-b">Bundle</th>
                <th className="px-6 py-4 border-b">Amount</th>
                <th className="px-6 py-4 border-b">Date</th>
                <th className="px-6 py-4 border-b">Status</th>
                <th className="px-6 py-4 border-b text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 whitespace-nowrap">
              {paginatedOrders.map((order) => (
                <tr key={order._id} className="hover:bg-zinc-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-zinc-500 max-w-[140px] truncate">
                        #{order.transaction_id}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(order.transaction_id)
                            .then(() => toast.success("Order ID copied!"))
                            .catch(() => toast.error("Failed to copy ID"));
                        }}
                        className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 transition-colors"
                        title="Copy transaction ID"
                      >
                        <Copy size={14} />
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-medium text-zinc-900">{order.user?.name || "Unknown"}</span>
                      <span className="text-xs text-zinc-500">
                        <Link href={`https://wa.me/233${order.phoneNumber}`} target="_blank">
                          {order.phoneNumber}
                        </Link>
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium
                      ${order.network === "MTN" ? "bg-yellow-400 text-yellow-950" :
                        order.network === "Telecel" ? "bg-red-500 text-white" : "bg-blue-600 text-white"}`}>
                      {order.network} {order.bundleName}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-medium text-zinc-700">{formatCurrency(order.price)}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="text-zinc-600">
                        {new Date(order.createdAt).toLocaleDateString(undefined, {
                          weekday: "short", year: "numeric", month: "short", day: "numeric",
                        })}
                      </span>
                      <span className="text-[10px] text-zinc-400 font-medium">
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <select
                      value={order.status}
                      onChange={(e) => handleUpdateStatus(order._id, e.target.value)}
                      disabled={processingId === order._id}
                      className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border-2 focus:outline-none focus:ring-4 focus:ring-purple-500/10 transition-all shadow-sm
                        ${order.status === "delivered" ? "bg-green-600 text-white border-green-700 hover:bg-green-700" :
                          order.status === "processing" ? "bg-blue-600 text-white border-blue-700 hover:bg-blue-700" :
                            order.status === "failed" ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100" :
                              order.status === "refunded" ? "bg-purple-600 text-white border-purple-700 hover:bg-purple-700" :
                                "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"}
                        ${processingId === order._id ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <option value="pending" className="bg-white text-zinc-900">Pending</option>
                      <option value="processing" className="bg-white text-zinc-900">Processing</option>
                      <option value="delivered" className="bg-white text-zinc-900">Delivered</option>
                      <option value="failed" className="bg-white text-zinc-900">Failed</option>
                      <option value="placed" className="bg-white text-zinc-900">Placed</option>
                      <option value="reversed" className="bg-white text-zinc-900">Reversed</option>
                      <option value="refunded" className="bg-white text-zinc-900">Refunded</option>
                    </select>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {(order.status !== "delivered" && order.transaction_id?.startsWith('paid_')) && (
                        <button
                          onClick={() => handleRetryOrder(order._id)}
                          disabled={processingId === order._id}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-all
                            ${processingId === order._id
                              ? "bg-zinc-100 text-zinc-400 border-zinc-200 cursor-not-allowed"
                              : "border-blue-600 text-blue-700 hover:bg-blue-600 hover:text-white"}`}
                        >
                          {processingId === order._id ? (
                            <>
                              <RefreshCw size={14} className="animate-spin" />
                              Retrying...
                            </>
                          ) : (
                            "Retry"
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteOrder(order._id)}
                        className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                        title="Delete order"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-zinc-500">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="p-3 bg-zinc-100 rounded-full text-zinc-400 mb-3">
                        <Filter size={24} />
                      </div>
                      <p className="text-base font-semibold text-zinc-900 mb-1">No orders match your filters</p>
                      <p className="text-xs text-zinc-500 mb-4">
                        Try adjusting your search query, status, network, or date range.
                      </p>
                      {activeFiltersCount > 0 && (
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors shadow-sm"
                        >
                          <RotateCcw size={14} />
                          Reset all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-4 p-4">
          {paginatedOrders.map((order) => (
            <div key={order._id} className="bg-white border border-zinc-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-start justify-between mb-3">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono text-zinc-500 max-w-[160px] truncate">
                      #{order.transaction_id}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(order.transaction_id)
                          .then(() => toast.success("Order ID copied!"))
                          .catch(() => toast.error("Failed to copy ID"));
                      }}
                      className="p-1 rounded hover:bg-zinc-100 text-zinc-400"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                  <span className="font-semibold text-zinc-900">{order.user?.name || "Unknown"}</span>
                  <span className="text-xs text-zinc-500">{order.phoneNumber}</span>
                </div>
                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium
                  ${order.network === "MTN" ? "bg-yellow-400 text-yellow-950" :
                    order.network === "Telecel" ? "bg-red-500 text-white" : "bg-blue-600 text-white"}`}>
                  {order.network} {order.bundleName} GB
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                <div>
                  <p className="text-zinc-500 text-xs">Amount</p>
                  <p className="font-semibold text-zinc-900">{formatCurrency(order.price)}</p>
                </div>
                <div>
                  <p className="text-zinc-500 text-xs">Date</p>
                  <p className="text-[11px] text-zinc-700">
                    {new Date(order.createdAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between mb-3">
                <select
                  value={order.status}
                  onChange={(e) => handleUpdateStatus(order._id, e.target.value)}
                  disabled={processingId === order._id}
                  className={`w-full cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold border-2 focus:outline-none transition-all
                    ${order.status === "delivered" ? "bg-green-600 text-white border-green-700 hover:bg-green-700" :
                      order.status === "completed" ? "bg-emerald-500 text-white border-emerald-600 hover:bg-emerald-600" :
                        order.status === "failed" ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100" :
                          order.status === "processing" ? "bg-blue-600 text-white border-blue-700 hover:bg-blue-700" :
                            order.status === "refunded" ? "bg-purple-600 text-white border-purple-700 hover:bg-purple-700" :
                              "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"}
                    ${processingId === order._id ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  <option value="pending" className="bg-white text-zinc-900">Pending awaiting verification</option>
                  <option value="processing" className="bg-white text-zinc-900">Processing</option>
                  <option value="delivered" className="bg-white text-zinc-900">Delivered</option>
                  <option value="completed" className="bg-white text-zinc-900">Completed</option>
                  <option value="failed" className="bg-white text-zinc-900">Failed</option>
                  <option value="placed" className="bg-white text-zinc-900">Placed</option>
                  <option value="reversed" className="bg-white text-zinc-900">Reversed</option>
                  <option value="refunded" className="bg-white text-zinc-900">Refunded</option>
                </select>
              </div>

              <div className="flex flex-col gap-2 pt-3 border-t border-zinc-100">
                {order.status !== "delivered" && (
                   <button
                    onClick={() => order.transaction_id?.startsWith('paid_') ? handleRetryOrder(order._id) : handleUpdateStatus(order._id, 'delivered')}
                    disabled={processingId === order._id}
                    className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 border rounded-lg transition-all text-sm font-medium
                      ${processingId === order._id
                        ? "bg-zinc-100 text-zinc-400 border-zinc-200 cursor-not-allowed"
                        : order.transaction_id?.startsWith('paid_')
                          ? "text-blue-600 border-blue-600 hover:bg-blue-600 hover:text-white"
                          : "text-green-600 border-green-600 hover:bg-green-600 hover:text-white"}`}
                  >
                    {processingId === order._id ? (
                      <>
                        <RefreshCw size={16} className="animate-spin" />
                        Processing...
                      </>
                    ) : order.transaction_id?.startsWith('paid_') ? (
                      <>
                        <RefreshCw size={16} /> 
                        Retry order
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} /> 
                        Mark delivered
                      </>
                    )}
                  </button>
                )}
                <button
                  onClick={() => handleDeleteOrder(order._id)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-red-600 hover:text-white hover:bg-red-600 border border-red-600 rounded-lg transition-all text-sm font-medium"
                >
                  <Trash2 size={16} /> Delete order
                </button>
              </div>
            </div>
          ))}
          {filteredOrders.length === 0 && (
            <div className="py-12 text-center text-zinc-500">
              <div className="p-3 bg-zinc-100 rounded-full text-zinc-400 w-12 h-12 flex items-center justify-center mx-auto mb-3">
                <Filter size={24} />
              </div>
              <p className="font-semibold text-zinc-900">No matching orders</p>
              <p className="text-xs text-zinc-500 mt-1 mb-4">Try adjusting your filters or search keywords.</p>
              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors"
                >
                  <RotateCcw size={14} />
                  Reset all filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* Pagination & Rows-Per-Page Controls */}
        {filteredOrders.length > 0 && (
          <div className="p-4 border-t border-zinc-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-600">
            <div className="flex items-center gap-2 flex-wrap">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                aria-label="Rows per page"
                className="bg-zinc-50 border border-zinc-200 rounded px-2 py-1 text-xs text-zinc-800 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={-1}>All ({filteredOrders.length})</option>
              </select>
              <span className="text-zinc-400 ml-2">
                {pageSize === -1
                  ? `Showing all ${filteredOrders.length} orders`
                  : `Showing ${(currentPage - 1) * pageSize + 1} - ${Math.min(currentPage * pageSize, filteredOrders.length)} of ${filteredOrders.length}`}
              </span>
            </div>

            {pageSize !== -1 && totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Previous Page"
                >
                  <ChevronLeft size={16} />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((page) => {
                    if (totalPages <= 7) return true;
                    return (
                      page === 1 ||
                      page === totalPages ||
                      Math.abs(page - currentPage) <= 1
                    );
                  })
                  .map((page, idx, arr) => {
                    const prev = arr[idx - 1];
                    return (
                      <span key={page} className="flex items-center">
                        {prev && page - prev > 1 && (
                          <span className="px-1 text-zinc-400">...</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setCurrentPage(page)}
                          className={`min-w-[28px] h-7 px-2 rounded text-xs font-semibold transition-colors ${
                            currentPage === page
                              ? "bg-blue-600 text-white"
                              : "text-zinc-700 hover:bg-zinc-100"
                          }`}
                        >
                          {page}
                        </button>
                      </span>
                    );
                  })}

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Next Page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Create Order Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-zinc-900">Create Order</h3>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-zinc-500 hover:text-zinc-900">
                <XCircle size={24} />
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Network</label>
                <select
                  value={newOrder.network}
                  onChange={(e) => {
                    setNewOrder({ ...newOrder, network: e.target.value, bundleName: "" });
                  }}
                  className="w-full border border-zinc-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                >
                  <option value="MTN">MTN</option>
                  <option value="Telecel">Telecel</option>
                  <option value="AT">AT</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Bundle</label>
                <select
                  value={newOrder.bundleName}
                  onChange={(e) => setNewOrder({ ...newOrder, bundleName: e.target.value })}
                  className="w-full border border-zinc-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                >
                  <option value="">Select Bundle</option>
                  {bundles
                    .filter((b) => b.network === newOrder.network)
                    .map((bundle) => (
                      <option key={bundle._id} value={bundle.name.replace("GB", "")}>
                        {bundle.name} - {formatCurrency(bundle.price)}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Beneficiary Phone Number</label>
                <input
                  type="tel"
                  value={newOrder.phoneNumber}
                  onChange={(e) => setNewOrder({ ...newOrder, phoneNumber: e.target.value })}
                  className="w-full border border-zinc-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="e.g. 024XXXXXXX"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={creatingOrder}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg transition-colors disabled:opacity-50"
              >
                {creatingOrder ? "Processing..." : "Create Order"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

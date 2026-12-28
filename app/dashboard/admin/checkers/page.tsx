"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Edit, GraduationCap, X, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatCurrency } from "@/lib/utils";
import { toast } from "react-toastify";
import Loader from "../../loading";
import AdminCheckerOrders from "@/components/AdminCheckerOrders";

const CHECKER_TYPES = ["WASSCE", "BECE"] as const;
type CheckerType = (typeof CHECKER_TYPES)[number];

interface Checker {
  _id: string;
  type: CheckerType;
  name: string;
  price: number;
  isActive: boolean;
}

interface ProviderProduct {
  id: string;
  code: string;
  name: string;
  price: number;
  in_stock: boolean;
  stock_level: "ok" | "low" | "out";
}

const STOCK_STYLES: Record<ProviderProduct["stock_level"], string> = {
  ok: "bg-green-100 text-green-700",
  low: "bg-amber-100 text-amber-700",
  out: "bg-red-100 text-red-700",
};

interface CheckerForm {
  type: CheckerType;
  name: string;
  price: string;
  isActive: boolean;
}

const inputClass =
  "w-full px-4 py-2 rounded-lg border border-zinc-300 focus:ring-2 focus:ring-slate-200 focus:border-slate-400 outline-none disabled:bg-zinc-100 disabled:text-zinc-500";

async function errorMessage(res: Response, fallback: string) {
  const data = await res.json().catch(() => null);
  return data?.error || fallback;
}

export default function AdminCheckersPage() {
  const [checkers, setCheckers] = useState<Checker[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Checker | null>(null);
  const [form, setForm] = useState<CheckerForm>({ type: "WASSCE", name: "", price: "", isActive: true });
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [provider, setProvider] = useState<{ enabled: boolean; products: ProviderProduct[] } | null>(null);
  const [providerLoading, setProviderLoading] = useState(true);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [providerReloadKey, setProviderReloadKey] = useState(0);

  useEffect(() => {
    fetch("/api/admin/checkers")
      .then(async (res) => {
        if (!res.ok) throw new Error(await errorMessage(res, "Failed to load checkers"));
        return res.json();
      })
      .then(setCheckers)
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // Live products from AgentPortal (what we buy from)
  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/checkers/provider")
      .then(async (res) => {
        if (!res.ok) throw new Error(await errorMessage(res, "Failed to load AgentPortal products"));
        return res.json();
      })
      .then((data: { enabled: boolean; products: ProviderProduct[] }) => {
        if (cancelled) return;
        setProvider(data);
        setProviderError(null);
      })
      .catch((e) => !cancelled && setProviderError(e.message))
      .finally(() => !cancelled && setProviderLoading(false));
    return () => {
      cancelled = true;
    };
  }, [providerReloadKey]);

  const refreshProvider = () => {
    setProviderLoading(true);
    setProviderReloadKey((k) => k + 1);
  };

  const productType = (p: ProviderProduct) =>
    CHECKER_TYPES.find((t) => t.toLowerCase() === p.code.toLowerCase());

  // Each type can only be added once
  const availableTypes = CHECKER_TYPES.filter((t) => !checkers.some((c) => c.type === t));

  const openAddModal = (preferred?: CheckerType) => {
    const type = preferred && availableTypes.includes(preferred) ? preferred : availableTypes[0];
    if (!type) return;
    setEditing(null);
    setForm({ type, name: `${type} Results Checker`, price: "", isActive: true });
    setIsModalOpen(true);
  };

  const openEditModal = (checker: Checker) => {
    setEditing(checker);
    setForm({
      type: checker.type,
      name: checker.name,
      price: checker.price.toString(),
      isActive: checker.isActive,
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditing(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(editing ? `/api/admin/checkers/${editing._id}` : "/api/admin/checkers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editing ? {} : { type: form.type }),
          name: form.name,
          price: parseFloat(form.price),
          isActive: form.isActive,
        }),
      });
      if (!res.ok) {
        toast.error(await errorMessage(res, editing ? "Failed to update checker" : "Failed to add checker"));
        return;
      }
      const saved: Checker = await res.json();
      setCheckers((prev) =>
        editing ? prev.map((c) => (c._id === saved._id ? saved : c)) : [...prev, saved].sort((a, b) => a.type.localeCompare(b.type))
      );
      toast.success(editing ? "Checker updated!" : "Checker added!");
      closeModal();
    } catch {
      toast.error("Error saving checker");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (checker: Checker) => {
    setTogglingId(checker._id);
    try {
      const res = await fetch(`/api/admin/checkers/${checker._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !checker.isActive }),
      });
      if (!res.ok) {
        toast.error(await errorMessage(res, "Failed to update status"));
        return;
      }
      const saved: Checker = await res.json();
      setCheckers((prev) => prev.map((c) => (c._id === saved._id ? saved : c)));
    } catch {
      toast.error("Error updating status");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (checker: Checker) => {
    if (!confirm(`Delete the ${checker.type} checker? Buyers will no longer see it. Past orders are kept.`)) return;
    try {
      const res = await fetch(`/api/admin/checkers/${checker._id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error(await errorMessage(res, "Failed to delete checker"));
        return;
      }
      setCheckers((prev) => prev.filter((c) => c._id !== checker._id));
      toast.success("Checker deleted");
    } catch {
      toast.error("Error deleting checker");
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-400">
      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center p-4 border-b border-zinc-100">
              <h3 className="text-lg font-bold text-zinc-900">{editing ? "Edit Checker" : "Add Results Checker"}</h3>
              <button
                onClick={closeModal}
                className="p-2 hover:bg-zinc-100 rounded-full text-zinc-500 transition-colors"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label htmlFor="checker-type" className="block text-sm font-medium text-zinc-700 mb-1">
                  Checker Type
                </label>
                <select
                  id="checker-type"
                  className={inputClass}
                  value={form.type}
                  disabled={!!editing}
                  onChange={(e) => {
                    const type = e.target.value as CheckerType;
                    setForm({ ...form, type, name: `${type} Results Checker` });
                  }}
                >
                  {(editing ? [editing.type] : availableTypes).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {editing && <p className="mt-1 text-xs text-zinc-500">The type can&apos;t be changed after it&apos;s added.</p>}
              </div>
              <div>
                <label htmlFor="checker-name" className="block text-sm font-medium text-zinc-700 mb-1">
                  Display Name
                </label>
                <input
                  id="checker-name"
                  type="text"
                  required
                  placeholder="e.g. WASSCE Results Checker"
                  className={inputClass}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="checker-price" className="block text-sm font-medium text-zinc-700 mb-1">
                  Price (GHS)
                </label>
                <input
                  id="checker-price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0.00"
                  className={inputClass}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="checker-active"
                  className="w-4 h-4 rounded border-gray-300"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <label htmlFor="checker-active" className="text-sm font-medium text-zinc-700">
                  Active (visible to buyers)
                </label>
              </div>
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 px-4 py-2 border border-zinc-300 text-zinc-700 rounded-lg hover:bg-zinc-50 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 font-medium transition-colors disabled:opacity-50"
                >
                  {submitting ? (editing ? "Updating..." : "Adding...") : editing ? "Update Checker" : "Add Checker"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Results Checkers</h2>
          <p className="text-sm text-zinc-500 mt-0.5">Add WASSCE and BECE checkers and set their prices</p>
        </div>
        <button
          onClick={() => openAddModal()}
          disabled={availableTypes.length === 0 || !!loadError}
          title={availableTypes.length === 0 ? "All checker types have been added" : undefined}
          className="flex items-center justify-center gap-2 bg-slate-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-slate-700 transition-all shadow-md shadow-slate-600/20 w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-slate-600"
        >
          <Plus size={16} /> Add Checker
        </button>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</div>
      )}

      <Card className="border-zinc-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-800 whitespace-nowrap">
              <tr>
                <th className="px-6 py-4 font-medium border-b">Type</th>
                <th className="px-6 py-4 font-medium border-b">Name</th>
                <th className="px-6 py-4 font-medium border-b">Price (GHS)</th>
                <th className="px-6 py-4 font-medium border-b">Status</th>
                <th className="px-6 py-4 font-medium border-b text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 whitespace-nowrap">
              {checkers.map((checker) => (
                <tr key={checker._id} className="hover:bg-zinc-50 transition-colors">
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center justify-center px-2 py-0.5 rounded text-xs font-bold uppercase min-w-17.5 ${
                        checker.type === "WASSCE" ? "bg-emerald-700 text-white" : "bg-sky-600 text-white"
                      }`}
                    >
                      {checker.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-zinc-900 font-medium">{checker.name}</td>
                  <td className="px-6 py-4 text-zinc-600 tabular-nums">{formatCurrency(checker.price)}</td>
                  <td className="px-6 py-4">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(checker)}
                      disabled={togglingId === checker._id}
                      title="Click to toggle"
                      className={`px-2 py-1 rounded-full text-xs font-medium transition-opacity cursor-pointer disabled:opacity-50 ${
                        checker.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                      }`}
                    >
                      {checker.isActive ? "Active" : "Inactive"}
                    </button>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => openEditModal(checker)}
                        className="p-2 text-zinc-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-all"
                        title="Edit"
                        aria-label={`Edit ${checker.type} checker`}
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(checker)}
                        className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                        title="Delete"
                        aria-label={`Delete ${checker.type} checker`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {checkers.length === 0 && !loadError && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-zinc-500">
                    <GraduationCap size={32} className="mx-auto mb-2 opacity-30 text-zinc-400" />
                    <p>No checkers added yet</p>
                    <p className="text-xs text-zinc-400 mt-1">Click &quot;Add Checker&quot; to add WASSCE or BECE.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* AgentPortal products */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pt-2">
        <div>
          <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
            AgentPortal Checkers 
            {provider && (
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  provider.enabled ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                }`}
              >
                {provider.enabled ? "Enabled" : "Disabled"}
              </span>
            )}
          </h2>
         
        </div>
        <button
          type="button"
          onClick={refreshProvider}
          disabled={providerLoading}
          className="flex items-center justify-center gap-2 border border-zinc-300 text-zinc-700 px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-zinc-50 transition-all w-full sm:w-auto disabled:opacity-50"
        >
          <RefreshCw size={16} className={providerLoading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {providerError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{providerError}</div>
      )}

      <Card className="border-zinc-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-800 whitespace-nowrap">
              <tr>
                <th className="px-6 py-4 font-medium border-b">Code</th>
                <th className="px-6 py-4 font-medium border-b">Product</th>
                <th className="px-6 py-4 font-medium border-b">Cost (GHS)</th>
                <th className="px-6 py-4 font-medium border-b">Your Price</th>
                <th className="px-6 py-4 font-medium border-b">Margin</th>
                <th className="px-6 py-4 font-medium border-b">Stock</th>
                <th className="px-6 py-4 font-medium border-b text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 whitespace-nowrap">
              {providerLoading && !provider
                ? Array.from({ length: 2 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={7} className="px-6 py-4">
                        <div className="h-5 rounded bg-zinc-100 animate-pulse" />
                      </td>
                    </tr>
                  ))
                : provider?.products.map((p) => {
                    const type = productType(p);
                    const ours = type ? checkers.find((c) => c.type === type) : undefined;
                    const margin = ours ? ours.price - p.price : null;
                    return (
                      <tr key={p.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="px-6 py-4">
                          <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 text-xs font-bold uppercase">
                            {p.code}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-zinc-900 font-medium">{p.name}</td>
                        <td className="px-6 py-4 text-zinc-600 tabular-nums">{formatCurrency(p.price)}</td>
                        <td className="px-6 py-4 text-zinc-600 tabular-nums">
                          {ours ? formatCurrency(ours.price) : <span className="text-zinc-400">—</span>}
                        </td>
                        <td className="px-6 py-4 tabular-nums font-medium">
                          {margin === null ? (
                            <span className="text-zinc-400">—</span>
                          ) : (
                            <span className={margin < 0 ? "text-red-600" : margin === 0 ? "text-amber-600" : "text-green-600"}>
                              {margin > 0 ? "+" : ""}
                              {formatCurrency(margin)}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${STOCK_STYLES[p.stock_level] ?? STOCK_STYLES.out}`}>
                            {p.in_stock ? p.stock_level : "out"}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {!type ? (
                            <span className="text-xs text-zinc-400">Not supported</span>
                          ) : ours ? (
                            <button
                              type="button"
                              onClick={() => openEditModal(ours)}
                              className="text-xs font-medium text-slate-600 hover:text-slate-900"
                            >
                              Edit price
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAddModal(type)}
                              disabled={!!loadError}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
                            >
                              <Plus size={14} /> Add to site
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              {!providerLoading && provider && provider.products.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-zinc-500">
                    AgentPortal returned no checker products
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <AdminCheckerOrders />
    </div>
  );
}

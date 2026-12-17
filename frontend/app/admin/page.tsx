"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import StatCard from "@/components/StatCard";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import { CATALOG_DATA } from "@/lib/catalog-data";
import { CatalogProduct } from "@/lib/catalog-types";
import {
  ShieldCheck,
  Lock,
  LayoutDashboard,
  Cpu,
  Store,
  Users,
  BarChart3,
  Plus,
  Trash2,
  Edit3,
  Save,
  RotateCcw,
  RefreshCw,
  LogOut,
  Search,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  X,
} from "lucide-react";

const ADMIN_TOKEN_KEY = "cotsify_admin_token";
const ADMIN_SESSION_KEY = "cotsify_admin_session";
const ADMIN_EMAIL_KEY = "cotsify_admin_email";

type AdminTab = "overview" | "components" | "shops" | "users" | "analytics";

interface AdminStats {
  users_count: number;
  projects_count: number;
  shops_count: number;
  overrides_count: number;
  project_statuses: {
    planning: number;
    in_progress: number;
    completed: number;
  };
}

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  created_at: string;
  project_count: number;
  completed_count: number;
  in_progress_count: number;
}

interface AdminShop {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  maps_url: string;
  rating: number;
  category: string;
  lat?: number | null;
  lng?: number | null;
  active: boolean;
  created_at?: string;
}

interface CatalogOverride {
  name?: string;
  price_inr?: number;
  price_usd?: number;
  rating?: number;
  reviews?: number;
  stock_qty?: number;
  availability?: string;
}

const EMPTY_SHOP_FORM = {
  name: "",
  address: "",
  city: "",
  phone: "",
  maps_url: "",
  rating: "4.5",
  category: "Electronics",
  active: true,
};

export default function AdminPage() {
  const { success, error, info } = useToast();

  const [token, setToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string>("");
  const [authChecking, setAuthChecking] = useState(true);

  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState("");

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [loadingData, setLoadingData] = useState(false);

  const [stats, setStats] = useState<AdminStats>({
    users_count: 0,
    projects_count: 0,
    shops_count: 0,
    overrides_count: 0,
    project_statuses: { planning: 0, in_progress: 0, completed: 0 },
  });
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [shops, setShops] = useState<AdminShop[]>([]);
  const [overrides, setOverrides] = useState<Record<string, CatalogOverride>>({});

  // Components tab state
  const [compSearch, setCompSearch] = useState("");
  const [compCategory, setCompCategory] = useState("All");
  const [editingProd, setEditingProd] = useState<CatalogProduct | null>(null);
  const [overrideForm, setOverrideForm] = useState({
    price_inr: "",
    stock_qty: "",
    rating: "",
    availability: "in_stock",
  });

  // Shops tab state
  const [showShopForm, setShowShopForm] = useState(false);
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [shopForm, setShopForm] = useState(EMPTY_SHOP_FORM);

  const authHeaders = (tok: string) => ({ Authorization: `Bearer ${tok}` });

  const loadAllAdminData = async (tok: string) => {
    setLoadingData(true);
    try {
      const [statsRes, usersRes, shopsRes, ovRes] = await Promise.all([
        api.get("/api/admin/stats", { headers: authHeaders(tok) }),
        api.get("/api/admin/users", { headers: authHeaders(tok) }),
        api.get("/api/admin/shops"),
        api.get("/api/admin/overrides"),
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data.users || []);
      const loadedShops = shopsRes.data.shops || [];
      setShops(loadedShops);
      const loadedOverrides = ovRes.data.overrides || {};
      setOverrides(loadedOverrides);

      try {
        localStorage.setItem("cotsify_admin_shops", JSON.stringify(loadedShops));
        localStorage.setItem("cotsify_admin_overrides", JSON.stringify(loadedOverrides));
      } catch {}
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 403) {
        handleLogout(false);
        setAuthError("Admin session expired. Please sign in again.");
      } else {
        error("Could not load admin telemetry from backend.");
      }
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    const savedTok = localStorage.getItem(ADMIN_TOKEN_KEY);
    const savedEmail = localStorage.getItem(ADMIN_EMAIL_KEY) || "";
    if (savedTok) {
      setToken(savedTok);
      setAdminEmail(savedEmail);
      loadAllAdminData(savedTok).finally(() => setAuthChecking(false));
    } else {
      setAuthChecking(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    if (!emailInput.trim() || !passwordInput) {
      setAuthError("Enter both administrator email and password.");
      return;
    }
    setSigningIn(true);
    try {
      const { data } = await api.post("/api/auth/signin", {
        email: emailInput.trim(),
        password: passwordInput,
      });
      if (data?.user?.role !== "admin") {
        setAuthError("Administrator role required for this console.");
        setSigningIn(false);
        return;
      }
      const newTok = data.access_token;
      localStorage.setItem(ADMIN_TOKEN_KEY, newTok);
      localStorage.setItem(ADMIN_SESSION_KEY, "1");
      localStorage.setItem(ADMIN_EMAIL_KEY, data.user.email);
      setToken(newTok);
      setAdminEmail(data.user.email);
      setPasswordInput("");
      await loadAllAdminData(newTok);
      success("Signed in to COTsify Admin Console");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Invalid administrator credentials or backend unreachable.";
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = (showNotice = true) => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_SESSION_KEY);
    localStorage.removeItem(ADMIN_EMAIL_KEY);
    setToken(null);
    setAdminEmail("");
    if (showNotice) info("Signed out from Admin Console");
  };

  // ── Catalog Override handlers ──
  const openEditProduct = (prod: CatalogProduct) => {
    const ov = overrides[prod.id] || {};
    setEditingProd(prod);
    setOverrideForm({
      price_inr: String(ov.price_inr ?? prod.price_inr),
      stock_qty: String(ov.stock_qty ?? prod.stock_qty),
      rating: String(ov.rating ?? prod.rating),
      availability: ov.availability ?? prod.availability,
    });
  };

  const saveProductOverride = async () => {
    if (!editingProd || !token) return;
    const priceInr = Number(overrideForm.price_inr);
    const stockQty = Number(overrideForm.stock_qty);
    const ratingVal = Number(overrideForm.rating);

    const payload: CatalogOverride = {
      price_inr: Number.isFinite(priceInr) && priceInr > 0 ? priceInr : editingProd.price_inr,
      price_usd:
        Number.isFinite(priceInr) && priceInr > 0
          ? Number((priceInr / 83).toFixed(2))
          : editingProd.price_usd,
      stock_qty: Number.isFinite(stockQty) && stockQty >= 0 ? Math.round(stockQty) : editingProd.stock_qty,
      rating:
        Number.isFinite(ratingVal) && ratingVal >= 1 && ratingVal <= 5
          ? Number(ratingVal.toFixed(1))
          : editingProd.rating,
      availability: overrideForm.availability,
    };

    try {
      const { data } = await api.put(`/api/admin/overrides/${editingProd.id}`, payload, {
        headers: authHeaders(token),
      });
      const updated = { ...overrides, [editingProd.id]: data.overrides };
      setOverrides(updated);
      try {
        localStorage.setItem("cotsify_admin_overrides", JSON.stringify(updated));
      } catch {}
      setEditingProd(null);
      success(`Saved override for ${editingProd.name}`);
      loadAllAdminData(token);
    } catch {
      error("Failed to save component override.");
    }
  };

  const resetProductOverride = async (productId: string) => {
    if (!token) return;
    try {
      await api.delete(`/api/admin/overrides/${productId}`, { headers: authHeaders(token) });
      const next = { ...overrides };
      delete next[productId];
      setOverrides(next);
      try {
        localStorage.setItem("cotsify_admin_overrides", JSON.stringify(next));
      } catch {}
      success("Reset component to catalog defaults");
      loadAllAdminData(token);
    } catch {
      error("Could not reset override");
    }
  };

  // ── Shop CRUD handlers ──
  const startNewShop = () => {
    setEditingShopId(null);
    setShopForm(EMPTY_SHOP_FORM);
    setShowShopForm(true);
  };

  const startEditShop = (s: AdminShop) => {
    setEditingShopId(s.id);
    setShopForm({
      name: s.name,
      address: s.address,
      city: s.city || "",
      phone: s.phone || "",
      maps_url: s.maps_url || "",
      rating: String(s.rating ?? 4.5),
      category: s.category || "Electronics",
      active: s.active,
    });
    setShowShopForm(true);
  };

  const saveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !shopForm.name.trim() || !shopForm.address.trim()) {
      error("Store name and street address are required.");
      return;
    }
    const payload = {
      name: shopForm.name.trim(),
      address: shopForm.address.trim(),
      city: shopForm.city.trim(),
      phone: shopForm.phone.trim(),
      maps_url:
        shopForm.maps_url.trim() ||
        `https://www.openstreetmap.org/search?query=${encodeURIComponent(
          `${shopForm.name.trim()} ${shopForm.city.trim()}`
        )}`,
      rating: Math.min(5, Math.max(1, Number(shopForm.rating) || 4.3)),
      category: shopForm.category || "Electronics",
      active: shopForm.active,
    };

    try {
      if (editingShopId) {
        await api.put(`/api/admin/shops/${editingShopId}`, payload, { headers: authHeaders(token) });
        success("Store listing updated");
      } else {
        await api.post("/api/admin/shops", payload, { headers: authHeaders(token) });
        success("Store added to directory");
      }
      setShowShopForm(false);
      setEditingShopId(null);
      await loadAllAdminData(token);
    } catch {
      error("Failed to save store listing");
    }
  };

  const removeShop = async (id: string) => {
    if (!token) return;
    try {
      await api.delete(`/api/admin/shops/${id}`, { headers: authHeaders(token) });
      success("Store removed");
      await loadAllAdminData(token);
    } catch {
      error("Failed to remove store");
    }
  };

  const categories = useMemo(() => {
    const set = new Set(CATALOG_DATA.map((p) => p.category));
    return ["All", ...Array.from(set)];
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return CATALOG_DATA.filter((p) => {
      if (compCategory !== "All" && p.category !== compCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.part_number.toLowerCase().includes(q) ||
        p.subcategory.toLowerCase().includes(q)
      );
    });
  }, [compSearch, compCategory]);

  const categoryBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of CATALOG_DATA) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, []);

  // ── Render Login Gate ──
  if (authChecking) {
    return (
      <div className="min-h-screen bg-gray-950 text-white">
        <Navbar />
        <div className="flex items-center justify-center py-28">
          <RefreshCw className="w-7 h-7 text-cyan-400 animate-spin" />
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-gray-950 text-white">
        <Navbar />
        <div className="max-w-md mx-auto px-4 py-16">
          <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-8 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-cyan-950/70 border border-cyan-800/60 flex items-center justify-center mx-auto mb-5">
              <ShieldCheck className="w-6 h-6 text-cyan-400" />
            </div>
            <h1 className="text-xl font-bold text-center text-white mb-1">
              COTsify Admin Console
            </h1>
            <p className="text-gray-400 text-sm text-center mb-6">
              Sign in with your administrator email and password configured on the server.
            </p>

            {authError && (
              <div className="flex items-start gap-2.5 bg-red-950/50 border border-red-800/60 text-red-300 text-xs rounded-xl p-3 mb-5">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Administrator Email
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full bg-gray-950 border border-gray-800 focus:border-cyan-500 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full bg-gray-950 border border-gray-800 focus:border-cyan-500 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-600 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={signingIn}
                className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                <span>{signingIn ? "Verifying..." : "Sign In to Console"}</span>
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-gray-800 text-center">
              <Link
                href="/"
                className="text-xs text-gray-400 hover:text-cyan-400 transition-colors"
              >
                Return to Home Page
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-cyan-400" />
              <h1 className="text-2xl font-bold text-white">Admin Console</h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-800/60 text-emerald-400 font-medium">
                SQLite Live
              </span>
            </div>
            <p className="text-gray-400 text-xs mt-1">
              Signed in as {adminEmail || "Administrator"}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => loadAllAdminData(token)}
              disabled={loadingData}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs font-medium text-gray-300"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? "animate-spin text-cyan-400" : ""}`} />
              Refresh
            </button>
            <button
              onClick={() => handleLogout(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/50 border border-red-800/50 text-xs font-medium text-red-300"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 border-b border-gray-800">
          {(
            [
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              { id: "components", label: `Catalog (${CATALOG_DATA.length})`, icon: Cpu },
              { id: "shops", label: `Stores (${shops.length})`, icon: Store },
              { id: "users", label: `Users (${users.length})`, icon: Users },
              { id: "analytics", label: "Analytics", icon: BarChart3 },
            ] as { id: AdminTab; label: string; icon: React.ElementType }[]
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === t.id
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/50"
                    : "text-gray-400 hover:text-white hover:bg-gray-900 border border-transparent"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Registered Users"
                value={stats.users_count}
                sublabel="Excluding admin accounts"
                icon={<Users className="w-5 h-5" />}
                gradient="from-cyan-500 to-blue-600"
              />
              <StatCard
                label="Saved BOM Projects"
                value={stats.projects_count}
                sublabel={`${stats.project_statuses.completed} completed builds`}
                icon={<LayoutDashboard className="w-5 h-5" />}
                gradient="from-emerald-500 to-teal-600"
                valueColor="text-emerald-400"
              />
              <StatCard
                label="Local Stores"
                value={stats.shops_count}
                sublabel="Registered suppliers"
                icon={<Store className="w-5 h-5" />}
                gradient="from-amber-500 to-orange-600"
                valueColor="text-amber-400"
              />
              <StatCard
                label="Catalog Overrides"
                value={stats.overrides_count}
                sublabel={`Of ${CATALOG_DATA.length} total parts`}
                icon={<Cpu className="w-5 h-5" />}
                gradient="from-purple-500 to-indigo-600"
                valueColor="text-purple-400"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
                <h2 className="text-base font-semibold text-white mb-4">Project Status Breakdown</h2>
                <div className="space-y-3">
                  {[
                    { label: "Planning", count: stats.project_statuses.planning, bar: "bg-blue-500" },
                    { label: "In Progress", count: stats.project_statuses.in_progress, bar: "bg-amber-500" },
                    { label: "Completed", count: stats.project_statuses.completed, bar: "bg-emerald-500" },
                  ].map((row) => {
                    const pct =
                      stats.projects_count > 0
                        ? Math.round((row.count / stats.projects_count) * 100)
                        : 0;
                    return (
                      <div key={row.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-gray-300">{row.label}</span>
                          <span className="text-gray-400">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-gray-950 overflow-hidden">
                          <div className={`h-full ${row.bar}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
                <h2 className="text-base font-semibold text-white mb-4">Quick Actions</h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setActiveTab("components")}
                    className="p-3.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-cyan-700 text-left transition-colors"
                  >
                    <Cpu className="w-4 h-4 text-cyan-400 mb-2" />
                    <p className="text-sm font-semibold text-white">Edit Catalog Prices</p>
                    <p className="text-xs text-gray-500 mt-0.5">Override stock & INR rate</p>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab("shops");
                      startNewShop();
                    }}
                    className="p-3.5 rounded-xl bg-gray-950 border border-gray-800 hover:border-amber-700 text-left transition-colors"
                  >
                    <Plus className="w-4 h-4 text-amber-400 mb-2" />
                    <p className="text-sm font-semibold text-white">Add Local Store</p>
                    <p className="text-xs text-gray-500 mt-0.5">Show in Store Finder</p>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* COMPONENTS TAB */}
        {activeTab === "components" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={compSearch}
                  onChange={(e) => setCompSearch(e.target.value)}
                  placeholder="Search catalog by name, part number, or subcategory..."
                  className="w-full bg-gray-900 border border-gray-800 focus:border-cyan-500 rounded-xl pl-10 pr-4 py-2 text-sm text-white outline-none"
                />
              </div>

              <select
                value={compCategory}
                onChange={(e) => setCompCategory(e.target.value)}
                className="bg-gray-900 border border-gray-800 rounded-xl px-3.5 py-2 text-sm text-white outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-gray-900/70 border border-gray-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-950/80 text-xs uppercase text-gray-400 border-b border-gray-800">
                    <tr>
                      <th className="px-4 py-3">Component</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Price (INR)</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/70">
                    {filteredCatalog.slice(0, 60).map((prod) => {
                      const ov = overrides[prod.id];
                      const effectivePrice = ov?.price_inr ?? prod.price_inr;
                      const effectiveStock = ov?.stock_qty ?? prod.stock_qty;
                      const effectiveAvail = ov?.availability ?? prod.availability;
                      const hasOverride = Boolean(ov);

                      return (
                        <tr key={prod.id} className="hover:bg-gray-800/30">
                          <td className="px-4 py-3">
                            <div className="font-medium text-white flex items-center gap-2">
                              {prod.name}
                              {hasOverride && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800/50">
                                  Modified
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-500">
                              {prod.id} | {prod.part_number}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-300">
                            {prod.category} / {prod.subcategory}
                          </td>
                          <td className="px-4 py-3 font-semibold text-amber-400">
                            INR {effectivePrice}
                          </td>
                          <td className="px-4 py-3 text-gray-300">{effectiveStock}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full border ${
                                effectiveAvail === "in_stock"
                                  ? "bg-emerald-950/60 text-emerald-400 border-emerald-800/50"
                                  : "bg-red-950/60 text-red-400 border-red-800/50"
                              }`}
                            >
                              {effectiveAvail.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              onClick={() => openEditProduct(prod)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs text-gray-200 mr-1.5"
                            >
                              <Edit3 className="w-3 h-3" /> Edit
                            </button>
                            {hasOverride && (
                              <button
                                onClick={() => resetProductOverride(prod.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-950 hover:bg-red-950/50 border border-gray-800 text-xs text-gray-400 hover:text-red-300"
                                title="Reset to default"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SHOPS TAB */}
        {activeTab === "shops" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">
                Registered local electronics stores are surfaced in Store Finder search results.
              </p>
              <button
                onClick={startNewShop}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-gray-950 text-sm font-semibold"
              >
                <Plus className="w-4 h-4" /> Add Store
              </button>
            </div>

            {showShopForm && (
              <form
                onSubmit={saveShop}
                className="bg-gray-900 border border-cyan-800/50 rounded-2xl p-5 grid sm:grid-cols-2 gap-4"
              >
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Store Name *</label>
                  <input
                    required
                    value={shopForm.name}
                    onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
                    placeholder="e.g. Robu Electronics Outlet"
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">City</label>
                  <input
                    value={shopForm.city}
                    onChange={(e) => setShopForm({ ...shopForm, city: e.target.value })}
                    placeholder="e.g. Chennai"
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-gray-400 mb-1">Street Address *</label>
                  <input
                    required
                    value={shopForm.address}
                    onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                    placeholder="Full street address and PIN"
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Phone</label>
                  <input
                    value={shopForm.phone}
                    onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                    placeholder="+91 ..."
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Rating (1-5)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={shopForm.rating}
                    onChange={(e) => setShopForm({ ...shopForm, rating: e.target.value })}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-between pt-2">
                  <label className="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shopForm.active}
                      onChange={(e) => setShopForm({ ...shopForm, active: e.target.checked })}
                      className="rounded"
                    />
                    Active in public Store Finder
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowShopForm(false)}
                      className="px-3.5 py-2 rounded-xl bg-gray-800 text-gray-300 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-gray-950 text-xs font-semibold"
                    >
                      <Save className="w-3.5 h-3.5" /> Save Store
                    </button>
                  </div>
                </div>
              </form>
            )}

            {shops.length === 0 ? (
              <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-10 text-center text-gray-400 text-sm">
                No custom stores registered yet. Click &quot;Add Store&quot; to publish a local vendor.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {shops.map((s) => (
                  <div
                    key={s.id}
                    className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className="font-semibold text-white">{s.name}</h3>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full border ${
                            s.active
                              ? "bg-emerald-950/60 text-emerald-400 border-emerald-800/50"
                              : "bg-gray-800 text-gray-400 border-gray-700"
                          }`}
                        >
                          {s.active ? "Active" : "Paused"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400">{s.address}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {[s.city, s.phone, `Rating ${s.rating}`].filter(Boolean).join(" | ")}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-gray-800">
                      <a
                        href={s.maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:underline"
                      >
                        Map Link <ExternalLink className="w-3 h-3" />
                      </a>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => startEditShop(s)}
                          className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => removeShop(s.id)}
                          className="p-1.5 rounded-lg bg-gray-800 hover:bg-red-950 text-gray-400 hover:text-red-400"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* USERS TAB */}
        {activeTab === "users" && (
          <div className="bg-gray-900/70 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-950/80 text-xs uppercase text-gray-400 border-b border-gray-800">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Projects</th>
                    <th className="px-4 py-3">Completed</th>
                    <th className="px-4 py-3">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/70">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-800/30">
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">{u.full_name || "Maker"}</div>
                        <div className="text-xs text-gray-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full border capitalize ${
                            u.role === "admin"
                              ? "bg-purple-950/60 text-purple-300 border-purple-800/50"
                              : "bg-gray-800 text-gray-300 border-gray-700"
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-300">{u.project_count}</td>
                      <td className="px-4 py-3 text-emerald-400">{u.completed_count}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString("en-IN") : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {activeTab === "analytics" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
              <h2 className="text-base font-semibold text-white mb-4">Catalog Coverage by Domain</h2>
              <div className="space-y-3">
                {categoryBreakdown.map(([cat, count]) => {
                  const pct = Math.round((count / CATALOG_DATA.length) * 100);
                  return (
                    <div key={cat}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-200 font-medium">{cat}</span>
                        <span className="text-gray-400">
                          {count} items ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-950 overflow-hidden">
                        <div className="h-full bg-cyan-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
              <h2 className="text-base font-semibold text-white mb-4">Platform Readiness Checklist</h2>
              <div className="space-y-3 text-sm">
                {[
                  { label: "SQLite Local Auth & Projects DB", ok: true },
                  { label: "OpenStreetMap Nominatim + Overpass Store Search", ok: true },
                  { label: `${CATALOG_DATA.length} Verified Catalog Parts Loaded`, ok: true },
                  { label: "Next.js -> FastAPI Reverse Proxy Active", ok: true },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-950 border border-gray-800"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span className="text-gray-300 text-xs">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Edit Component Override Modal */}
      {editingProd && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingProd(null)}
        >
          <div
            className="bg-gray-900 border border-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-white">{editingProd.name}</h3>
                <p className="text-xs text-gray-500">{editingProd.id}</p>
              </div>
              <button
                onClick={() => setEditingProd(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Price (INR)</label>
                <input
                  type="number"
                  value={overrideForm.price_inr}
                  onChange={(e) => setOverrideForm({ ...overrideForm, price_inr: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Stock Quantity</label>
                <input
                  type="number"
                  value={overrideForm.stock_qty}
                  onChange={(e) => setOverrideForm({ ...overrideForm, stock_qty: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Rating</label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  value={overrideForm.rating}
                  onChange={(e) => setOverrideForm({ ...overrideForm, rating: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Availability</label>
                <select
                  value={overrideForm.availability}
                  onChange={(e) => setOverrideForm({ ...overrideForm, availability: e.target.value })}
                  className="w-full bg-gray-950 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
                >
                  <option value="in_stock">In Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                  <option value="limited">Limited</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setEditingProd(null)}
                className="px-4 py-2 rounded-xl bg-gray-800 text-gray-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={saveProductOverride}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-gray-950 text-xs font-semibold"
              >
                Save Override
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

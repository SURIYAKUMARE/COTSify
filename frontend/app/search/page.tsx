"use client";
import { useEffect, useState, useRef, Suspense } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  analyzeProject, compareBulk, saveProject, getEstimatedUnitPrice,
  AnalyzeResponse, Component, PriceComparison,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { saveProjectLocal } from "@/lib/local-storage";
import { addToCart } from "@/components/ShoppingCart";
import ComponentCard from "@/components/ComponentCard";
import PriceCompareModal from "@/components/PriceCompareModal";
import NearbyStoresPanel from "@/components/NearbyStoresPanel";
import SearchHistory, { addToSearchHistory, getSearchHistory } from "@/components/SearchHistory";
import { useToast } from "@/components/Toast";
import RecentSearches, { saveRecentSearch } from "@/components/RecentSearches";
import FeatureBanner from "@/components/FeatureBanner";
import {
  Search, Loader2, Cpu, Code, MapPin, BarChart3, Save,
  CheckCircle2, AlertCircle, BookOpen, Share2, Check,
  History, Sparkles, Bot, Zap, Star, Plus, Download,
  ShoppingCart, Terminal, Cable, Copy,
} from "lucide-react";
import SearchEmptyState from "@/components/SearchEmptyState";

const CostEstimator = dynamic(() => import("@/components/CostEstimator"), { ssr: false });

type Tab = "hardware" | "software" | "wiring" | "stores" | "compare";

function SearchContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { success, info, error: toastError } = useToast();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [inputValue, setInputValue] = useState(searchParams.get("q") || "");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [comparisons, setComparisons] = useState<PriceComparison[]>([]);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("hardware");
  const [bookmarked, setBookmarked] = useState<Set<string>>(new Set());
  const [selectedComponent, setSelectedComponent] = useState<Component | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [description, setDescription] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  const [customQty, setCustomQty] = useState(1);
  const [customCat, setCustomCat] = useState<"hardware" | "software">("hardware");

  const inputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const [aiSource, setAiSource] = useState<"gemini" | "openai" | "engine" | "fallback" | null>(null);

  useEffect(() => {
    const initial = searchParams.get("q");
    if (initial) handleSearch(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowHistory(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setShowHistory(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleSearch = async (title: string) => {
    if (!title.trim()) return;
    setShowHistory(false);
    setLoading(true);
    setError("");
    setResult(null);
    setComparisons([]);
    setSaved(false);
    setAiSource(null);
    addToSearchHistory(title.trim());
    saveRecentSearch(title.trim());
    const fullQuery = description.trim() ? `${title}. Details: ${description}` : title;
    try {
      const data = await analyzeProject(fullQuery);
      const src = data._source || data.source;
      setAiSource(
        src === "gemini" ? "gemini" : src === "openai" ? "openai" : src === "fallback" ? "fallback" : "engine"
      );
      setResult({ ...data, project_title: title.trim() });
      setActiveTab("hardware");
      setLoadingCompare(true);
      const bulk = await compareBulk(data.hardware.slice(0, 12));
      setComparisons(bulk);
    } catch {
      setError("Analysis failed. Please try again.");
    } finally {
      setLoading(false);
      setLoadingCompare(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setQuery(inputValue);
    handleSearch(inputValue);
  };

  const toggleBookmark = (name: string) => {
    setBookmarked((prev) => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  };

  const handleUpdateQty = (name: string, qty: number) => {
    if (!result) return;
    setSaved(false);
    setResult({
      ...result,
      hardware: result.hardware.map((c) => (c.name === name ? { ...c, quantity: qty } : c)),
      software: result.software.map((c) => (c.name === name ? { ...c, quantity: qty } : c)),
    });
  };

  const handleRemoveComponent = (name: string) => {
    if (!result) return;
    setSaved(false);
    setResult({
      ...result,
      hardware: result.hardware.filter((c) => c.name !== name),
      software: result.software.filter((c) => c.name !== name),
    });
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result || !customName.trim()) return;
    const price = getEstimatedUnitPrice(customName.trim(), customCat);
    const newComp: Component = {
      name: customName.trim(),
      category: customCat,
      description: customDesc.trim() || "Custom user-added component",
      quantity: Math.max(1, customQty),
      search_query: customName.trim(),
      estimated_price_inr: price,
    };
    const updated =
      customCat === "hardware"
        ? { ...result, hardware: [...result.hardware, newComp] }
        : { ...result, software: [...result.software, newComp] };
    setResult(updated);
    setSaved(false);
    setCustomName("");
    setCustomDesc("");
    setCustomQty(1);
    setShowAddCustom(false);

    if (customCat === "hardware") {
      const extraCmp = await compareBulk([newComp]);
      setComparisons((prev) => [...prev, ...extraCmp]);
    }
  };

  const computeLowestTotal = () => {
    if (!result) return 0;
    return result.hardware.reduce((sum, h) => {
      const matchedCmp = comparisons.find((c) => c.component_name.toLowerCase() === h.name.toLowerCase());
      const unit = matchedCmp?.lowest_price?.price ?? h.estimated_price_inr ?? getEstimatedUnitPrice(h.name, "hardware");
      return sum + Math.round(unit) * (h.quantity || 1);
    }, 0);
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    try {
      const estTotal = computeLowestTotal();
      const savedLocal = saveProjectLocal(result.project_title, result, Array.from(bookmarked));
      savedLocal.estimated_cost = estTotal;
      if (user?.id) {
        await saveProject(user.id, result.project_title, result, Array.from(bookmarked), {
          estimated_cost: estTotal,
        });
        success("Saved to your Workspace and synced with backend.");
      } else {
        info("Saved locally! Sign in anytime to sync across sessions.");
      }
      setSaved(true);
    } catch {
      toastError("Failed to save project.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddAllToCart = () => {
    if (!result) return;
    for (const h of result.hardware) {
      const matchedCmp = comparisons.find((c) => c.component_name.toLowerCase() === h.name.toLowerCase());
      const unit = matchedCmp?.lowest_price?.price ?? h.estimated_price_inr ?? getEstimatedUnitPrice(h.name, "hardware");
      addToCart({
        name: h.name,
        category: "hardware",
        quantity: h.quantity || 1,
        estimatedPrice: Math.round(unit),
        searchQuery: h.search_query,
        projectTitle: result.project_title,
      });
    }
    success(`Added ${result.hardware.length} hardware parts to your cart.`);
  };

  const handleExportCSV = () => {
    if (!result) return;
    const rows = [
      ["Component", "Category", "Quantity", "Unit Price (INR)", "Subtotal (INR)", "Description", "Search URL"],
      ...result.hardware.map((h) => {
        const matchedCmp = comparisons.find((c) => c.component_name.toLowerCase() === h.name.toLowerCase());
        const unit = Math.round(matchedCmp?.lowest_price?.price ?? h.estimated_price_inr ?? getEstimatedUnitPrice(h.name, "hardware"));
        const qty = h.quantity || 1;
        return [
          `"${h.name.replace(/"/g, '""')}"`,
          "Hardware",
          String(qty),
          String(unit),
          String(unit * qty),
          `"${h.description.replace(/"/g, '""')}"`,
          `https://robu.in/?s=${encodeURIComponent(h.search_query)}`,
        ];
      }),
      ...result.software.map((s) => [
        `"${s.name.replace(/"/g, '""')}"`,
        "Software",
        String(s.quantity || 1),
        "0",
        "0",
        `"${s.description.replace(/"/g, '""')}"`,
        `https://duckduckgo.com/?q=${encodeURIComponent(s.search_query)}`,
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.project_title.replace(/\s+/g, "_")}_BOM.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShare = () => {
    const url = `${window.location.origin}/search?q=${encodeURIComponent(result?.project_title || inputValue)}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const unitPriceFor = (name: string) => {
    const matched = comparisons.find((c) => c.component_name.toLowerCase() === name.toLowerCase());
    return matched?.lowest_price?.price;
  };

  const storeComponent = result ? [...result.hardware, ...result.software][0] : undefined;

  const TABS: { id: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: "hardware", label: "Hardware", icon: <Cpu className="w-4 h-4" />, count: result?.hardware.length },
    { id: "software", label: "Software", icon: <Code className="w-4 h-4" />, count: result?.software.length },
    { id: "wiring", label: "Wiring & Code", icon: <Cable className="w-4 h-4" /> },
    { id: "stores", label: "Nearby Stores", icon: <MapPin className="w-4 h-4" /> },
    { id: "compare", label: "Price Compare", icon: <BarChart3 className="w-4 h-4" />, count: comparisons.length },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Search bar */}
      <div className="max-w-2xl mx-auto mb-10">
        <h1 className="text-3xl font-bold text-center mb-2 text-white">What are you building?</h1>
        <p className="text-center text-gray-400 text-sm mb-6">
          Enter any project title to extract an editable Bill of Materials, prices, wiring, and local stores
          <kbd className="ml-2 text-xs bg-gray-800 border border-gray-700 text-gray-400 px-1.5 py-0.5 rounded">Ctrl+K</kbd>
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div ref={searchBoxRef} className="relative">
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onFocus={() => setShowHistory(true)}
                  placeholder="e.g. Smart Irrigation System using IoT"
                  className="w-full bg-gray-900 border border-gray-700 rounded-xl pl-11 pr-10 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-colors"
                />
                {getSearchHistory().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowHistory((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                    title="Search history"
                  >
                    <History className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={loading || !inputValue.trim()}
                className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-white font-semibold px-6 py-3 rounded-xl transition-all flex items-center gap-2 flex-shrink-0"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Analyze</span>
              </button>
            </div>

            <SearchHistory
              visible={showHistory}
              onSelect={(title) => {
                setInputValue(title);
                setQuery(title);
                handleSearch(title);
              }}
            />
          </div>

          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional: specify target controller (ESP32, Arduino, Raspberry Pi) or constraints..."
            rows={2}
            className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-colors resize-none text-sm"
          />
        </form>
      </div>

      {error && (
        <div className="max-w-2xl mx-auto mb-6 flex items-center gap-2 bg-red-950/50 border border-red-800 text-red-400 rounded-xl px-4 py-3 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center gap-4 py-20 text-gray-400">
          <Loader2 className="w-10 h-10 animate-spin text-cyan-400" />
          <p className="text-white font-medium">Analyzing project architecture...</p>
          <p className="text-gray-500 text-sm">Matching components, vendor pricing, and wiring guides</p>
        </div>
      )}

      {!loading && !result && !error && (
        <div>
          <FeatureBanner
            id="search-tip-csv"
            variant="tip"
            message="Tip: You can edit quantities, add custom parts, export your BOM as CSV, and find real stores by city."
            action={{ label: "Browse Catalog", href: "/catalog" }}
            className="max-w-2xl mx-auto mb-6"
          />
          <RecentSearches
            compact
            onSelect={(title) => {
              setInputValue(title);
              setQuery(title);
              handleSearch(title);
            }}
            className="max-w-2xl mx-auto mb-6"
          />
          <SearchEmptyState
            onSelect={(title) => {
              setInputValue(title);
              setQuery(title);
              handleSearch(title);
            }}
          />
        </div>
      )}

      {result && !loading && (
        <div>
          {/* Summary Card */}
          <div className="bg-gray-900/90 border border-gray-800 rounded-2xl p-6 mb-6">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap mb-2">
                  <h2 className="text-xl sm:text-2xl font-bold text-white">{result.project_title}</h2>
                  {result.difficulty && (
                    <span className="text-xs px-2.5 py-0.5 rounded-full border bg-cyan-950/60 text-cyan-400 border-cyan-800/60 font-medium">
                      {result.difficulty}
                    </span>
                  )}
                </div>
                <p className="text-gray-400 text-sm leading-relaxed max-w-3xl">{result.summary}</p>
                <div className="flex flex-wrap gap-4 mt-3 text-xs sm:text-sm text-gray-500">
                  <span className="flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-cyan-400" /> {result.hardware.length} hardware
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-purple-400" /> {result.software.length} software
                  </span>
                  {aiSource && (
                    <span className="flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full border bg-gray-800 text-cyan-300 border-gray-700 font-medium">
                      {aiSource === "gemini" ? (
                        <><Sparkles className="w-3 h-3" /> Gemini AI</>
                      ) : aiSource === "openai" ? (
                        <><Bot className="w-3 h-3" /> OpenAI</>
                      ) : (
                        <><Zap className="w-3 h-3" /> Engineering BOM Engine</>
                      )}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleSave}
                  disabled={saving || saved}
                  className={`flex items-center gap-1.5 text-xs sm:text-sm px-4 py-2 rounded-xl transition-all font-medium ${
                    saved
                      ? "bg-green-950 text-green-400 border border-green-800"
                      : "bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-semibold"
                  }`}
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                  {saved ? "Saved" : "Save Project"}
                </button>

                <button
                  onClick={handleAddAllToCart}
                  className="flex items-center gap-1.5 text-xs sm:text-sm px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 transition-all"
                >
                  <ShoppingCart className="w-4 h-4 text-cyan-400" /> Add All to Cart
                </button>

                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-1.5 text-xs sm:text-sm px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 transition-all"
                >
                  <Download className="w-4 h-4 text-emerald-400" /> Export CSV
                </button>

                <button
                  onClick={handleShare}
                  className="flex items-center gap-1.5 text-xs sm:text-sm px-3.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 transition-all"
                >
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Share2 className="w-4 h-4" />}
                  {copied ? "Copied" : "Share"}
                </button>

                <Link
                  href={`/catalog?project=${encodeURIComponent(result.project_title)}`}
                  className="flex items-center gap-1.5 text-xs sm:text-sm px-3.5 py-2 rounded-xl bg-purple-950/60 hover:bg-purple-900/60 text-purple-300 border border-purple-800/50 transition-all"
                >
                  <BookOpen className="w-4 h-4" /> Catalog
                </Link>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <CostEstimator components={[...result.hardware, ...result.software]} comparisons={comparisons} />
          </div>

          {/* Tabs + Add Component Button */}
          <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
            <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 overflow-x-auto">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === tab.id ? "bg-gray-800 text-white" : "text-gray-500 hover:text-gray-300"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {tab.count !== undefined && (
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded-full ${
                        activeTab === tab.id ? "bg-cyan-950 text-cyan-400" : "bg-gray-800 text-gray-500"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {(activeTab === "hardware" || activeTab === "software") && (
              <button
                onClick={() => {
                  setCustomCat(activeTab);
                  setShowAddCustom((s) => !s);
                }}
                className="flex items-center gap-1.5 text-xs bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-cyan-600 text-cyan-400 px-3.5 py-2 rounded-xl transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add Custom Part
              </button>
            )}
          </div>

          {/* Add Custom Part Drawer */}
          {showAddCustom && (
            <form onSubmit={handleAddCustom} className="bg-gray-900 border border-cyan-800/50 rounded-2xl p-4 mb-6 grid sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs text-gray-400 mb-1">Component Name</label>
                <input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  required
                  placeholder="e.g. OLED Display 0.96 I2C"
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Category</label>
                <select
                  value={customCat}
                  onChange={(e) => setCustomCat(e.target.value as "hardware" | "software")}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="hardware">Hardware</option>
                  <option value="software">Software</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Qty</label>
                <input
                  type="number"
                  min={1}
                  value={customQty}
                  onChange={(e) => setCustomQty(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="flex-1 bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-semibold py-2 rounded-xl text-sm">
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddCustom(false)}
                  className="px-3 bg-gray-800 text-gray-300 rounded-xl text-sm"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {activeTab === "hardware" && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {result.hardware.map((c) => (
                <ComponentCard
                  key={c.name}
                  component={c}
                  bookmarked={bookmarked.has(c.name)}
                  onToggleBookmark={toggleBookmark}
                  onCompare={setSelectedComponent}
                  onUpdateQty={handleUpdateQty}
                  onRemove={handleRemoveComponent}
                  unitPriceOverride={unitPriceFor(c.name)}
                  projectTitle={result.project_title}
                />
              ))}
            </div>
          )}

          {activeTab === "software" && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {result.software.map((c) => (
                <ComponentCard
                  key={c.name}
                  component={c}
                  bookmarked={bookmarked.has(c.name)}
                  onToggleBookmark={toggleBookmark}
                  onCompare={setSelectedComponent}
                  onUpdateQty={handleUpdateQty}
                  onRemove={handleRemoveComponent}
                  projectTitle={result.project_title}
                />
              ))}
            </div>
          )}

          {activeTab === "wiring" && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                  <Cable className="w-4 h-4 text-cyan-400" /> Pinout & Wiring Checklist
                </h3>
                <ul className="flex flex-col gap-3">
                  {(result.wiring_guide && result.wiring_guide.length > 0
                    ? result.wiring_guide
                    : [
                        "Connect all module GND pins to a shared common ground.",
                        "Verify 3.3V vs 5V logic levels before powering your microcontroller.",
                        "Test sensors individually over Serial Monitor before final assembly.",
                      ]
                  ).map((step, i) => (
                    <li key={i} className="flex items-start gap-3 bg-gray-950/60 border border-gray-800 rounded-xl p-3 text-sm text-gray-300">
                      <span className="w-6 h-6 rounded-full bg-cyan-950 border border-cyan-800 text-cyan-400 text-xs font-bold flex items-center justify-center flex-shrink-0">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-white font-semibold flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-emerald-400" /> Starter Firmware Skeleton
                  </h3>
                  {result.starter_code && (
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(result.starter_code || "");
                        setCodeCopied(true);
                        setTimeout(() => setCodeCopied(false), 1800);
                      }}
                      className="flex items-center gap-1.5 text-xs bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 px-3 py-1.5 rounded-lg"
                    >
                      {codeCopied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {codeCopied ? "Copied" : "Copy Code"}
                    </button>
                  )}
                </div>
                <pre className="flex-1 bg-gray-950 border border-gray-800 rounded-xl p-4 text-xs font-mono text-cyan-200 overflow-x-auto leading-relaxed">
                  <code>
                    {result.starter_code ||
                      `// Starter sketch for ${result.project_title}\nvoid setup() {\n  Serial.begin(115200);\n}\nvoid loop() {\n  delay(500);\n}`}
                  </code>
                </pre>
              </div>
            </div>
          )}

          {activeTab === "stores" && (
            <div>
              {storeComponent && <NearbyStoresPanel componentName={storeComponent.name} />}
            </div>
          )}

          {activeTab === "compare" && (
            <div>
              {loadingCompare ? (
                <div className="flex items-center gap-2 text-gray-400 py-8">
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-400" /> Fetching platform prices...
                </div>
              ) : (
                <div className="flex flex-col gap-5">
                  {comparisons.map((comp) => (
                    <CompareRow key={comp.component_name} comparison={comp} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <PriceCompareModal component={selectedComponent} onClose={() => setSelectedComponent(null)} />
    </div>
  );
}

function CompareRow({ comparison }: { comparison: PriceComparison }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h3 className="text-white font-semibold">{comparison.component_name}</h3>
        <div className="flex gap-2 flex-wrap">
          {comparison.lowest_price && comparison.lowest_price.price !== undefined && (
            <span className="text-xs bg-green-950 text-green-400 border border-green-800 px-2.5 py-1 rounded-full">
              Lowest: ₹{comparison.lowest_price.price} on {comparison.lowest_price.platform}
            </span>
          )}
          {comparison.best_rated && comparison.best_rated.rating && (
            <span className="text-xs bg-yellow-950 text-yellow-400 border border-yellow-800 px-2.5 py-1 rounded-full flex items-center gap-1">
              Best rated: {comparison.best_rated.rating}
              <Star className="w-3 h-3 fill-yellow-400" />
              on {comparison.best_rated.platform}
            </span>
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-500 text-xs border-b border-gray-800">
              <th className="text-left pb-2">Platform</th>
              <th className="text-left pb-2">Product</th>
              <th className="text-right pb-2">Price</th>
              <th className="text-right pb-2">Rating</th>
              <th className="text-right pb-2">Status</th>
              <th className="text-right pb-2"></th>
            </tr>
          </thead>
          <tbody>
            {comparison.products.map((p, i) => (
              <tr key={i} className="border-b border-gray-800/50 last:border-0">
                <td className="py-2.5 pr-4 text-gray-300 font-medium whitespace-nowrap">{p.platform}</td>
                <td className="py-2.5 pr-4 text-gray-400 max-w-xs truncate">{p.name}</td>
                <td className="py-2.5 pr-4 text-right font-bold text-cyan-400 whitespace-nowrap">
                  {p.price !== undefined && p.price !== null ? (p.price === 0 ? "Free" : `₹${p.price}`) : "Check"}
                </td>
                <td className="py-2.5 pr-4 text-right text-yellow-400 whitespace-nowrap">
                  {p.rating ? (
                    <span className="inline-flex items-center gap-1 justify-end">
                      {p.rating}
                      <Star className="w-3 h-3 fill-yellow-400" />
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2.5 pr-4 text-right whitespace-nowrap">
                  <span
                    className={`text-xs ${
                      p.availability === "in_stock"
                        ? "text-green-400"
                        : p.availability === "out_of_stock"
                        ? "text-red-400"
                        : "text-gray-500"
                    }`}
                  >
                    {p.availability === "in_stock"
                      ? "In stock"
                      : p.availability === "out_of_stock"
                      ? "Out of stock"
                      : "Available"}
                  </span>
                </td>
                <td className="py-2.5 text-right">
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
                  >
                    Buy →
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}

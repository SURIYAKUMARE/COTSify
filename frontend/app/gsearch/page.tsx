"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { api, comparePrices } from "@/lib/api";
import {
  Search, Loader2, ExternalLink, Globe, ShoppingCart,
  AlertCircle, TrendingDown, Zap, Sparkles, BookOpen,
} from "lucide-react";

interface SearchResult {
  title: string;
  link: string;
  snippet: string;
  platform?: string;
  price?: number;
  image?: string;
  display_link?: string;
}

const PLATFORM_COLORS: Record<string, string> = {
  Amazon: "bg-orange-950/60 text-orange-400 border-orange-800",
  Flipkart: "bg-blue-950/60 text-blue-400 border-blue-800",
  "Robu.in": "bg-green-950/60 text-green-400 border-green-800",
  ElectronicsComp: "bg-purple-950/60 text-purple-400 border-purple-800",
  QuartzComponents: "bg-cyan-950/60 text-cyan-400 border-cyan-800",
  AllDatasheet: "bg-indigo-950/60 text-indigo-400 border-indigo-800",
  RandomNerd: "bg-teal-950/60 text-teal-400 border-teal-800",
  "Arduino Docs": "bg-cyan-950/60 text-cyan-400 border-cyan-800",
  Components101: "bg-amber-950/60 text-amber-400 border-amber-800",
  Web: "bg-gray-800 text-gray-400 border-gray-700",
};

const QUICK_SEARCHES = [
  "Arduino Uno R3", "ESP32 DevKit V1", "Raspberry Pi 4",
  "Soil Moisture Sensor", "HC-SR04 Ultrasonic", "L298N Motor Driver",
  "DHT11 Sensor", "SG90 Servo Motor", "MFRC522 RFID",
  "16x2 LCD Display", "0.96 OLED Display", "PIR Motion Sensor",
];

function MarketSearchContent() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [inputValue, setInputValue] = useState(searchParams.get("q") || "");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [searchType, setSearchType] = useState<"products" | "web">("products");
  const [filterPlatform, setFilterPlatform] = useState("All");
  const [sortBy, setSortBy] = useState("relevance");
  const [aiSummary, setAiSummary] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    if (query) doSearch(query, searchType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchComponentOverview = async (q: string) => {
    setAiSummary("");
    setAiLoading(true);
    try {
      const { data } = await api.post("/api/chat", {
        messages: [{ role: "user", content: q }],
      });
      if (data?.message) {
        setAiSummary(data.message.replace(/[#*`]/g, "").slice(0, 320));
      }
    } catch { /* ignore */ }
    setAiLoading(false);
  };

  const doSearch = async (q: string, mode: "products" | "web" = searchType) => {
    if (!q.trim()) return;
    setLoading(true);
    setError("");
    setResults([]);
    setFilterPlatform("All");
    fetchComponentOverview(q);

    try {
      const endpoint = mode === "products" ? "/api/search/products" : "/api/search/web";
      const { data } = await api.get(`${endpoint}?q=${encodeURIComponent(q)}&num=10`);
      if (data?.results?.length > 0) {
        setResults(data.results);
        setSource(data.source || "catalog");
        setLoading(false);
        return;
      }
    } catch { /* fallback below */ }

    if (mode === "products") {
      const cmp = await comparePrices(q, q);
      const encoded = encodeURIComponent(q);
      const fallback: SearchResult[] = cmp.products.map((p) => ({
        title: `${p.name} - ${p.platform}`,
        link: p.url,
        snippet: `Compare ${p.name} on ${p.platform}. Rating: ${p.rating || 4.3}/5.`,
        platform: p.platform,
        price: p.price,
        display_link: p.platform.toLowerCase(),
      }));
      fallback.push({
        title: `${q} - ElectronicsComp`,
        link: `https://www.electronicscomp.com/search?q=${encoded}`,
        snippet: `Browse ${q} at ElectronicsComp India.`,
        platform: "ElectronicsComp",
        display_link: "electronicscomp.com",
      });
      setResults(fallback);
      setSource("catalog");
    } else {
      const encoded = encodeURIComponent(q);
      setResults([
        {
          title: `${q} Datasheet Search`,
          link: `https://www.alldatasheet.com/view.jsp?Searchword=${encoded}`,
          snippet: `Download PDF datasheets and pin configurations for ${q}.`,
          platform: "AllDatasheet",
          display_link: "alldatasheet.com",
        },
        {
          title: `${q} Pinout & Wiring Guide`,
          link: `https://randomnerdtutorials.com/?s=${encoded}`,
          snippet: `Wiring diagrams and Arduino/ESP32 code tutorials for ${q}.`,
          platform: "RandomNerd",
          display_link: "randomnerdtutorials.com",
        },
      ]);
      setSource("catalog");
    }
    setLoading(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setQuery(inputValue);
    doSearch(inputValue, searchType);
  };

  const filtered = results
    .filter((r) => filterPlatform === "All" || r.platform === filterPlatform)
    .sort((a, b) => {
      if (sortBy === "price_asc") return (a.price || 999999) - (b.price || 999999);
      if (sortBy === "price_desc") return (b.price || 0) - (a.price || 0);
      return 0;
    });

  const platforms = ["All", ...Array.from(new Set(results.map((r) => r.platform || "Web")))];
  const priced = results.filter((r) => typeof r.price === "number" && r.price > 0);
  const lowestPrice = priced.length ? Math.min(...priced.map((r) => r.price!)) : null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 bg-cyan-950/60 border border-cyan-800/50 text-cyan-400 text-xs px-4 py-1.5 rounded-full mb-4">
          <Globe className="w-3.5 h-3.5" />
          Indian Storefront & Datasheet Index
        </div>
        <h1 className="text-3xl font-bold text-white mb-3">
          Component <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">Market Search</span>
        </h1>
        <p className="text-gray-400 text-sm max-w-xl mx-auto">
          Search pricing across Amazon.in, Flipkart, Robu.in, ElectronicsComp, or find technical datasheets and pinouts.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mb-6">
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search component, part number, or sensor (e.g. ESP32, DHT11, L298N)..."
              className="w-full bg-gray-900 border border-gray-700 rounded-2xl pl-12 pr-4 py-3.5 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !inputValue.trim()}
            className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-white font-semibold px-6 py-3.5 rounded-2xl transition-all flex items-center gap-2 text-sm"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Search
          </button>
        </div>

        <div className="flex gap-2 mt-3 items-center">
          <span className="text-gray-500 text-xs">Search mode:</span>
          <button
            type="button"
            onClick={() => {
              setSearchType("products");
              if (query) doSearch(query, "products");
            }}
            className={`flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-full border transition-all ${
              searchType === "products"
                ? "bg-cyan-500 text-gray-950 border-cyan-500 font-semibold"
                : "bg-gray-900 text-gray-400 border-gray-700 hover:border-cyan-700"
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" /> Store Prices
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchType("web");
              if (query) doSearch(query, "web");
            }}
            className={`flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-full border transition-all ${
              searchType === "web"
                ? "bg-cyan-500 text-gray-950 border-cyan-500 font-semibold"
                : "bg-gray-900 text-gray-400 border-gray-700 hover:border-cyan-700"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Datasheets & Pinouts
          </button>
        </div>
      </form>

      {!results.length && !loading && (
        <div className="mb-8">
          <p className="text-gray-500 text-xs mb-3 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-cyan-400" /> Popular components:
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_SEARCHES.map((q) => (
              <button
                key={q}
                onClick={() => {
                  setInputValue(q);
                  setQuery(q);
                  doSearch(q, searchType);
                }}
                className="text-xs bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-cyan-700 text-gray-300 hover:text-cyan-400 px-3 py-1.5 rounded-full transition-all"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center gap-3 py-16 text-gray-400">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
          <p className="text-sm">Searching vendors & technical references...</p>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 bg-red-950/50 border border-red-800 text-red-400 rounded-xl px-4 py-3 mb-6 text-sm">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {(aiLoading || aiSummary) && query && (
        <div className="mb-5 bg-gradient-to-br from-cyan-950/40 to-blue-950/40 border border-cyan-800/40 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-6 h-6 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-cyan-400 text-xs font-semibold">Technical Overview</span>
            {aiLoading && <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />}
          </div>
          {aiSummary && <p className="text-gray-300 text-xs sm:text-sm leading-relaxed whitespace-pre-line">{aiSummary}</p>}
        </div>
      )}

      {filtered.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <span className="text-gray-400 text-sm">
                <span className="text-white font-semibold">{filtered.length}</span> results for &ldquo;<span className="text-cyan-400">{query}</span>&rdquo;
              </span>
              <span className="text-xs bg-cyan-950 text-cyan-400 border border-cyan-800 px-2.5 py-0.5 rounded-full">
                {source === "live" ? "Live Search" : "Verified Index"}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex bg-gray-900 border border-gray-800 rounded-xl p-1 gap-1 flex-wrap">
                {platforms.map((p) => (
                  <button
                    key={p}
                    onClick={() => setFilterPlatform(p)}
                    className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${
                      filterPlatform === p ? "bg-gray-700 text-white" : "text-gray-500 hover:text-gray-300"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              {searchType === "products" && (
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="text-xs bg-gray-900 border border-gray-800 text-gray-300 px-3 py-2 rounded-xl focus:outline-none focus:border-cyan-500"
                >
                  <option value="relevance">Sort: Relevance</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              )}
            </div>
          </div>

          {priced.length > 0 && (
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="bg-green-950/40 border border-green-800/50 rounded-xl p-3 text-center">
                <div className="text-xs text-gray-400 mb-1 flex items-center justify-center gap-1">
                  <TrendingDown className="w-3 h-3" /> Lowest
                </div>
                <div className="text-green-400 font-bold">₹{Math.min(...priced.map((r) => r.price!)).toLocaleString()}</div>
              </div>
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
                <div className="text-xs text-gray-400 mb-1">Average</div>
                <div className="text-white font-bold">
                  ₹{Math.round(priced.reduce((s, r) => s + r.price!, 0) / priced.length).toLocaleString()}
                </div>
              </div>
              <div className="bg-red-950/40 border border-red-800/50 rounded-xl p-3 text-center">
                <div className="text-xs text-gray-400 mb-1">Highest</div>
                <div className="text-red-400 font-bold">₹{Math.max(...priced.map((r) => r.price!)).toLocaleString()}</div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            {filtered.map((r, i) => {
              const colorClass = PLATFORM_COLORS[r.platform || "Web"] || PLATFORM_COLORS.Web;
              const isLowest = r.price && r.price === lowestPrice;
              return (
                <a
                  key={i}
                  href={r.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group flex items-start gap-4 bg-gray-900 border rounded-2xl p-4 transition-all hover:-translate-y-0.5 ${
                    isLowest ? "border-green-700/60 hover:border-green-500" : "border-gray-800 hover:border-cyan-700"
                  }`}
                >
                  <div className="flex-shrink-0 mt-0.5">
                    <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${colorClass}`}>
                      {r.platform || "Web"}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-white font-medium text-sm group-hover:text-cyan-300 transition-colors line-clamp-1">{r.title}</p>
                        <p className="text-gray-400 text-xs mt-1 line-clamp-2">{r.snippet}</p>
                        {r.display_link && <p className="text-gray-600 text-xs mt-1">{r.display_link}</p>}
                      </div>
                      <div className="flex-shrink-0 text-right">
                        {r.price ? (
                          <div>
                            <div className={`font-bold text-lg ${isLowest ? "text-green-400" : "text-cyan-400"}`}>
                              ₹{r.price.toLocaleString()}
                            </div>
                            {isLowest && <div className="text-xs text-green-400">Best price</div>}
                          </div>
                        ) : (
                          <div className="text-cyan-400 text-xs font-medium">Open link</div>
                        )}
                      </div>
                    </div>
                  </div>

                  <ExternalLink className="w-4 h-4 text-gray-600 group-hover:text-cyan-400 flex-shrink-0 mt-1" />
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function GSearchPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-cyan-400" /></div>}>
      <MarketSearchContent />
    </Suspense>
  );
}

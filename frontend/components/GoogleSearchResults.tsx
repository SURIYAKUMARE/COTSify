"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { ExternalLink, Loader2, Globe, AlertCircle, RefreshCw } from "lucide-react";

interface SearchResult {
  title: string;
  link: string;
  snippet: string;
  platform?: string;
  price?: number;
}

interface Props {
  componentName: string;
  searchQuery: string;
}

const PLATFORM_COLORS: Record<string, string> = {
  Amazon: "bg-orange-950/60 text-orange-400 border-orange-800",
  Flipkart: "bg-blue-950/60 text-blue-400 border-blue-800",
  "Robu.in": "bg-green-950/60 text-green-400 border-green-800",
  ElectronicsComp: "bg-purple-950/60 text-purple-400 border-purple-800",
  QuartzComponents: "bg-cyan-950/60 text-cyan-400 border-cyan-800",
  Web: "bg-gray-800 text-gray-400 border-gray-700",
};

export default function GoogleSearchResults({ componentName, searchQuery }: Props) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchResults = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/api/search/products?q=${encodeURIComponent(searchQuery)}&num=6`);
      setResults(data.results || []);
    } catch {
      setError("Search unavailable");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchQuery) fetchResults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-gray-400 text-sm py-4">
        <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
        Searching stores for {componentName}...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 text-red-400 text-sm">
        <AlertCircle className="w-4 h-4" /> {error}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Globe className="w-4 h-4 text-cyan-400" />
          <span className="text-white font-medium">Vendor Listings</span>
        </div>
        <button onClick={fetchResults} className="text-gray-500 hover:text-cyan-400 transition-colors" title="Refresh">
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex flex-col gap-2">
        {results.map((r, i) => {
          const colorClass = PLATFORM_COLORS[r.platform || "Web"] || PLATFORM_COLORS.Web;
          return (
            <a
              key={i}
              href={r.link}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3 bg-gray-800/50 hover:bg-gray-800 border border-gray-700/50 hover:border-cyan-800/50 rounded-xl p-3 transition-all"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  {r.platform && <span className={`text-xs px-2 py-0.5 rounded-full border ${colorClass}`}>{r.platform}</span>}
                  {r.price && <span className="text-xs font-bold text-cyan-400">₹{r.price.toLocaleString()}</span>}
                </div>
                <p className="text-white text-sm font-medium truncate group-hover:text-cyan-300">{r.title}</p>
                <p className="text-gray-500 text-xs mt-0.5 line-clamp-1">{r.snippet}</p>
              </div>
              <ExternalLink className="w-4 h-4 text-gray-600 group-hover:text-cyan-400 flex-shrink-0 mt-0.5" />
            </a>
          );
        })}
      </div>
    </div>
  );
}

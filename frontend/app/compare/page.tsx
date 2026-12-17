"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { CatalogProduct } from "@/lib/catalog-types";
import { CATALOG_DATA } from "@/lib/catalog-data";
import { fetchCatalogOverrides } from "@/lib/api";
import { addToCart } from "@/components/ShoppingCart";
import { useToast } from "@/components/Toast";
import {
  GitCompare, ArrowLeft, Check, X, Star,
  ShoppingCart, Cpu, Package, Trophy, TrendingDown, Plus,
} from "lucide-react";

const PRESETS = [
  { label: "Arduino Uno vs ESP32 vs Pico", ids: ["MCU-001", "MCU-003", "MCU-006"] },
  { label: "DHT11 vs DHT22 vs BME280", ids: ["SEN-001", "SEN-002", "SEN-016"] },
  { label: "L298N vs TB6612FNG vs L293D", ids: ["ACT-001", "ACT-003", "ACT-002"] },
];

function CompareContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { success } = useToast();
  const idsParam = searchParams.get("ids") || "";

  const [catalog, setCatalog] = useState<CatalogProduct[]>(CATALOG_DATA);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    idsParam ? idsParam.split(",").filter(Boolean).slice(0, 3) : ["MCU-001", "MCU-003"]
  );

  useEffect(() => {
    const loadOv = async () => {
      let localOv: Record<string, Partial<CatalogProduct>> = {};
      try { localOv = JSON.parse(localStorage.getItem("admin_catalog_overrides") || "{}"); } catch {}
      const remoteOv = (await fetchCatalogOverrides()) as Record<string, Partial<CatalogProduct>>;
      const merged = { ...localOv, ...remoteOv };
      setCatalog(CATALOG_DATA.map((p) => (merged[p.id] ? { ...p, ...merged[p.id] } : p)));
    };
    loadOv();
  }, []);

  useEffect(() => {
    if (idsParam) {
      setSelectedIds(idsParam.split(",").filter(Boolean).slice(0, 3));
    }
  }, [idsParam]);

  const products = selectedIds
    .map((id) => catalog.find((p) => p.id === id))
    .filter((p): p is CatalogProduct => Boolean(p));

  const updateIds = (nextIds: string[]) => {
    const unique = Array.from(new Set(nextIds)).slice(0, 3);
    setSelectedIds(unique);
    router.replace(unique.length ? `/compare?ids=${unique.join(",")}` : "/compare");
  };

  const allSpecKeys = Array.from(new Set(products.flatMap((p) => Object.keys(p.specifications))));

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 bg-gray-900 hover:bg-gray-800 border border-gray-800 text-gray-400 hover:text-white rounded-xl transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-cyan-400" />
              <h1 className="text-2xl font-bold text-white">Compare Components</h1>
            </div>
            <p className="text-gray-400 text-sm">Side-by-side technical specs and INR pricing</p>
          </div>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((pr) => (
            <button
              key={pr.label}
              onClick={() => updateIds(pr.ids)}
              className="text-xs bg-gray-900 hover:bg-cyan-950 border border-gray-700 hover:border-cyan-700 text-gray-300 hover:text-cyan-300 px-3 py-1.5 rounded-full transition-colors"
            >
              {pr.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Component Selectors */}
      <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-4 mb-6 grid sm:grid-cols-3 gap-3">
        {[0, 1, 2].map((slot) => (
          <div key={slot}>
            <label className="block text-xs text-gray-500 mb-1">Component {slot + 1}</label>
            <select
              value={selectedIds[slot] || ""}
              onChange={(e) => {
                const next = [...selectedIds];
                if (e.target.value) next[slot] = e.target.value;
                else next.splice(slot, 1);
                updateIds(next.filter(Boolean));
              }}
              className="w-full bg-gray-950 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="">-- Select component --</option>
              {catalog.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.price_inr ? `₹${p.price_inr}` : "POA"})
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      {products.length === 0 ? (
        <div className="text-center py-20 px-6 bg-gray-900/50 border border-gray-800 rounded-2xl">
          <Package className="w-10 h-10 text-cyan-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-white mb-2">Select components above to compare</h2>
          <p className="text-gray-400 text-sm mb-6">Pick up to 3 parts from the dropdowns or browse the catalog.</p>
          <Link href="/catalog" className="inline-flex items-center gap-2 bg-cyan-500 text-gray-950 font-semibold px-6 py-2.5 rounded-xl text-sm">
            Open Catalog
          </Link>
        </div>
      ) : (
        <>
          {products.length >= 2 && products.some((p) => p.price_inr) && (() => {
            const priced = products.filter((p) => p.price_inr);
            const cheapest = priced.reduce((a, b) => ((a.price_inr || 0) < (b.price_inr || 0) ? a : b));
            const highestRated = [...products].sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
            return (
              <div className="grid sm:grid-cols-2 gap-4 mb-6">
                <div className="flex items-center gap-3 bg-green-950/40 border border-green-800/50 rounded-2xl px-4 py-3">
                  <TrendingDown className="w-5 h-5 text-green-400 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-gray-400">Best Price</p>
                    <p className="text-white font-semibold text-sm">{cheapest.name}</p>
                    <p className="text-green-400 font-bold">₹{cheapest.price_inr?.toLocaleString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 bg-yellow-950/40 border border-yellow-800/50 rounded-2xl px-4 py-3">
                  <Trophy className="w-5 h-5 text-yellow-400 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-gray-400">Highest Rated</p>
                    <p className="text-white font-semibold text-sm">{highestRated.name}</p>
                    <p className="text-yellow-400 font-bold flex items-center gap-1">
                      {highestRated.rating} <Star className="w-3.5 h-3.5 fill-yellow-400" />
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="overflow-x-auto pb-6">
            <table className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr>
                  <th className="w-48 bg-gray-950 border-b border-gray-800 p-4 text-left sticky left-0 z-10">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Features & Specs</span>
                  </th>
                  {products.map((p) => (
                    <th key={p.id} className="min-w-[260px] bg-gray-900/60 border border-gray-800 p-5 align-top">
                      <div className="relative text-left">
                        <button
                          onClick={() => updateIds(selectedIds.filter((id) => id !== p.id))}
                          className="absolute top-0 right-0 p-1.5 bg-gray-800 hover:bg-red-950 text-gray-400 hover:text-red-400 rounded-lg border border-gray-700"
                          title="Remove"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <div className="bg-gray-800/50 rounded-xl p-4 flex items-center justify-center h-36 mb-4 border border-gray-700/50">
                          <img src={p.image_url} alt={p.name} className="max-h-28 max-w-full object-contain" />
                        </div>
                        <div className="text-xs text-cyan-400 font-medium mb-1">{p.manufacturer}</div>
                        <h3 className="text-white font-bold text-base mb-1 leading-tight">{p.name}</h3>
                        <p className="text-gray-500 text-xs mb-3">Part: {p.part_number}</p>
                        <div className="text-2xl font-bold text-cyan-400 mb-3">
                          {p.price_inr ? `₹${p.price_inr.toLocaleString()}` : "POA"}
                        </div>
                        <button
                          onClick={() => {
                            addToCart({
                              name: p.name,
                              category: "hardware",
                              quantity: 1,
                              estimatedPrice: p.price_inr || 0,
                              searchQuery: p.name,
                              projectTitle: "Spec Compare",
                            });
                            success(`Added ${p.name} to cart.`);
                          }}
                          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold py-2.5 rounded-xl text-xs"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
                        </button>
                      </div>
                    </th>
                  ))}
                  {products.length < 3 && (
                    <th className="min-w-[220px] border-b border-gray-800 p-5 align-middle text-center">
                      <div className="flex flex-col items-center gap-2 text-gray-500 text-xs">
                        <Plus className="w-6 h-6" />
                        <span>Choose another part above to compare</span>
                      </div>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-3.5 px-4 text-sm text-gray-400 border-b border-gray-800 sticky left-0 bg-gray-950 z-10 font-medium">
                    Category
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3.5 px-5 text-sm text-white border border-gray-800 bg-gray-900/30">
                      <span className="px-2.5 py-1 rounded-full bg-gray-800 text-xs border border-gray-700">{p.subcategory}</span>
                    </td>
                  ))}
                  {products.length < 3 && <td className="border-b border-gray-800" />}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-sm text-gray-400 border-b border-gray-800 sticky left-0 bg-gray-950 z-10 font-medium">
                    Availability
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3.5 px-5 text-sm border border-gray-800 bg-gray-900/30">
                      {p.availability === "in_stock" ? (
                        <span className="flex items-center gap-1.5 text-green-400"><Check className="w-4 h-4" /> In Stock</span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-red-400"><X className="w-4 h-4" /> Out of Stock</span>
                      )}
                    </td>
                  ))}
                  {products.length < 3 && <td className="border-b border-gray-800" />}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 text-sm text-gray-400 border-b border-gray-800 sticky left-0 bg-gray-950 z-10 font-medium">
                    Rating
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3.5 px-5 text-sm text-white border border-gray-800 bg-gray-900/30">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold">{p.rating || "N/A"}</span>
                        <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                      </div>
                    </td>
                  ))}
                  {products.length < 3 && <td className="border-b border-gray-800" />}
                </tr>
                <tr className="bg-gray-950/90">
                  <td colSpan={products.length + 2} className="py-3 px-4 font-bold text-white text-sm border-y border-gray-800">
                    <span className="inline-flex items-center gap-2"><Cpu className="w-4 h-4 text-purple-400" /> Technical Specifications</span>
                  </td>
                </tr>
                {allSpecKeys.map((key, index) => (
                  <tr key={key} className={index % 2 === 0 ? "bg-gray-900/10" : "bg-gray-900/30"}>
                    <td className="py-3.5 px-4 text-sm text-gray-400 border-b border-gray-800 sticky left-0 bg-gray-950 z-10 font-medium">
                      {key.replace(/_/g, " ")}
                    </td>
                    {products.map((p) => (
                      <td key={p.id} className="py-3.5 px-5 text-sm text-gray-200 border border-gray-800">
                        {p.specifications[key] || <span className="text-gray-600">—</span>}
                      </td>
                    ))}
                    {products.length < 3 && <td className="border-b border-gray-800" />}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>}>
      <CompareContent />
    </Suspense>
  );
}

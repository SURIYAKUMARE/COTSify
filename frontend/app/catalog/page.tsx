"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CatalogProduct } from "@/lib/catalog-types";
import { CATALOG_DATA, searchCatalog, getCatalogForProject } from "@/lib/catalog-data";
import { fetchCatalogOverrides } from "@/lib/api";
import { addToCart } from "@/components/ShoppingCart";
import { useToast } from "@/components/Toast";
import {
  Search, SlidersHorizontal, Grid3X3, List, Star,
  ShoppingCart, GitCompare, Heart, X, Check,
  Cpu, Zap, Wrench, ExternalLink, BookOpen,
  Package, Filter, ArrowUpDown, BadgeCheck, Truck, Tag, Clock,
  Wifi, Radio, Battery, Activity, Settings,
  CircuitBoard, Layers, Gauge, Volume2, Eye, Flame,
} from "lucide-react";

const SUBCATEGORY_ICONS: Record<string, React.ReactNode> = {
  "Microcontrollers": <CircuitBoard className="w-12 h-12" />,
  "Single Board Computers": <Layers className="w-12 h-12" />,
  "Sensors": <Activity className="w-12 h-12" />,
  "Displays": <Eye className="w-12 h-12" />,
  "Motor Drivers": <Settings className="w-12 h-12" />,
  "Servos": <Settings className="w-12 h-12" />,
  "Stepper Motors": <Settings className="w-12 h-12" />,
  "DC Motors": <Settings className="w-12 h-12" />,
  "Relays": <Zap className="w-12 h-12" />,
  "Actuators": <Volume2 className="w-12 h-12" />,
  "Pumps": <Activity className="w-12 h-12" />,
  "Wireless": <Wifi className="w-12 h-12" />,
  "Interface": <Radio className="w-12 h-12" />,
  "Power": <Battery className="w-12 h-12" />,
  "Prototyping": <Layers className="w-12 h-12" />,
  "Wiring": <Zap className="w-12 h-12" />,
  "Soldering": <Flame className="w-12 h-12" />,
  "Test Equipment": <Gauge className="w-12 h-12" />,
  "Chassis": <Package className="w-12 h-12" />,
  "Mechanical": <Wrench className="w-12 h-12" />,
};

const SUBCATEGORY_COLORS: Record<string, string> = {
  "Microcontrollers": "from-cyan-900/60 to-blue-900/60 text-cyan-400",
  "Single Board Computers": "from-blue-900/60 to-indigo-900/60 text-blue-400",
  "Sensors": "from-green-900/60 to-teal-900/60 text-green-400",
  "Displays": "from-purple-900/60 to-violet-900/60 text-purple-400",
  "Motor Drivers": "from-orange-900/60 to-amber-900/60 text-orange-400",
  "Servos": "from-orange-900/60 to-amber-900/60 text-orange-400",
  "Stepper Motors": "from-orange-900/60 to-amber-900/60 text-orange-400",
  "DC Motors": "from-orange-900/60 to-amber-900/60 text-orange-400",
  "Relays": "from-yellow-900/60 to-amber-900/60 text-yellow-400",
  "Actuators": "from-pink-900/60 to-rose-900/60 text-pink-400",
  "Pumps": "from-teal-900/60 to-cyan-900/60 text-teal-400",
  "Wireless": "from-sky-900/60 to-blue-900/60 text-sky-400",
  "Interface": "from-indigo-900/60 to-purple-900/60 text-indigo-400",
  "Power": "from-amber-900/60 to-yellow-900/60 text-amber-400",
  "Prototyping": "from-gray-800/60 to-gray-700/60 text-gray-400",
  "Wiring": "from-gray-800/60 to-gray-700/60 text-gray-400",
  "Soldering": "from-red-900/60 to-orange-900/60 text-red-400",
  "Test Equipment": "from-violet-900/60 to-purple-900/60 text-violet-400",
  "Chassis": "from-emerald-900/60 to-green-900/60 text-emerald-400",
  "Mechanical": "from-stone-800/60 to-gray-800/60 text-stone-400",
};

function ProductImage({ src, alt, subcategory, className = "" }: {
  src: string; alt: string; subcategory: string; className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const icon = SUBCATEGORY_ICONS[subcategory] ?? <Package className="w-12 h-12" />;
  const colorClass = SUBCATEGORY_COLORS[subcategory] ?? "from-gray-800/60 to-gray-700/60 text-gray-400";
  const isEmpty = !src || src.includes("placehold.co");

  if (isEmpty || failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br ${colorClass} w-full h-full rounded-lg ${className}`}>
        {icon}
        <span className="text-xs font-medium opacity-70 text-center px-2 leading-tight">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full flex items-center justify-center bg-gradient-to-br ${colorClass} rounded-lg overflow-hidden ${className}`}>
      <img src={src} alt={alt} className="w-full h-full object-contain p-2" onError={() => setFailed(true)} loading="lazy" />
    </div>
  );
}

const RECENTLY_VIEWED_KEY = "cotsify_recently_viewed";
function getRecentlyViewed(): CatalogProduct[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || "[]"); } catch { return []; }
}
function addRecentlyViewed(product: CatalogProduct) {
  if (typeof window === "undefined") return;
  try {
    const updated = [product, ...getRecentlyViewed().filter((p) => p.id !== product.id)].slice(0, 3);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
  } catch {}
}

const CAT_ICONS: Record<string, React.ReactNode> = {
  Electrical: <Zap className="w-4 h-4" />,
  Mechanical: <Wrench className="w-4 h-4" />,
  Tools: <Package className="w-4 h-4" />,
};

const CAT_COLORS: Record<string, string> = {
  Electrical: "bg-cyan-950 text-cyan-400 border-cyan-800",
  Mechanical: "bg-green-950 text-green-400 border-green-800",
  Tools: "bg-amber-950 text-amber-400 border-amber-800",
};

function CatalogContent() {
  const searchParams = useSearchParams();
  const projectQuery = searchParams.get("project") || "";
  const { success } = useToast();

  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [filtered, setFiltered] = useState<CatalogProduct[]>([]);
  const [searchInput, setSearchInput] = useState(projectQuery);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
  const [compareList, setCompareList] = useState<CatalogProduct[]>([]);
  const [wishlist, setWishlist] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState("relevance");
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<CatalogProduct[]>([]);
  const [overrides, setOverrides] = useState<Record<string, Partial<CatalogProduct>>>({});

  useEffect(() => {
    const load = async () => {
      let localOv: Record<string, Partial<CatalogProduct>> = {};
      try { localOv = JSON.parse(localStorage.getItem("admin_catalog_overrides") || "{}"); } catch {}
      const remoteOv = (await fetchCatalogOverrides()) as Record<string, Partial<CatalogProduct>>;
      const mergedOv = { ...localOv, ...remoteOv };
      setOverrides(mergedOv);

      const applyOv = (data: CatalogProduct[]) =>
        data.map((p) => (mergedOv[p.id] ? { ...p, ...mergedOv[p.id] } : p));

      if (projectQuery) {
        const names = projectQuery.split(/[,\s]+/).filter(Boolean);
        const matched = getCatalogForProject(names);
        const src = applyOv(matched.length > 0 ? matched : CATALOG_DATA);
        setProducts(src);
        setFiltered(src);
      } else {
        const src = applyOv(CATALOG_DATA);
        setProducts(src);
        setFiltered(src);
      }
      setRecentlyViewed(getRecentlyViewed());
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyOv = (data: CatalogProduct[]) =>
    data.map((p) => (overrides[p.id] ? { ...p, ...overrides[p.id] } : p));

  const applyFilters = (src: CatalogProduct[], cat: string, price: [number, number], sort: string) => {
    let r = [...src];
    if (cat !== "All") r = r.filter((p) => p.category === cat);
    r = r.filter((p) => !p.price_inr || (p.price_inr >= price[0] && p.price_inr <= price[1]));
    if (sort === "price_asc") r.sort((a, b) => (a.price_inr || 0) - (b.price_inr || 0));
    else if (sort === "price_desc") r.sort((a, b) => (b.price_inr || 0) - (a.price_inr || 0));
    else if (sort === "rating") r.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    setFiltered(r);
  };

  useEffect(() => {
    applyFilters(products, selectedCategory, priceRange, sortBy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, selectedCategory, priceRange, sortBy]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const base = !searchInput.trim() ? CATALOG_DATA : searchCatalog(searchInput);
    setProducts(applyOv(base));
  };

  const handleAddToCart = (p: CatalogProduct) => {
    addToCart({
      name: p.name,
      category: "hardware",
      quantity: 1,
      estimatedPrice: p.price_inr || 0,
      searchQuery: p.name,
      projectTitle: "Catalog",
    });
    success(`Added ${p.name} to cart.`);
  };

  const toggleCompare = (p: CatalogProduct) =>
    setCompareList((prev) =>
      prev.find((x) => x.id === p.id) ? prev.filter((x) => x.id !== p.id) : prev.length < 3 ? [...prev, p] : prev
    );

  const toggleWishlist = (id: string) =>
    setWishlist((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const handleViewProduct = (p: CatalogProduct) => {
    addRecentlyViewed(p);
    setRecentlyViewed(getRecentlyViewed());
    setSelectedProduct(p);
  };

  const categories = ["All", "Electrical", "Mechanical", "Tools"];
  const grouped = {
    Electrical: filtered.filter((p) => p.category === "Electrical"),
    Mechanical: filtered.filter((p) => p.category === "Mechanical"),
    Tools: filtered.filter((p) => p.category === "Tools"),
  };

  return (
    <div className="min-h-screen">
      <div className="relative overflow-hidden bg-gradient-to-b from-gray-900 to-transparent border-b border-gray-800 px-4 py-10">
        <div className="max-w-3xl mx-auto relative">
          <div className="flex items-center gap-2 justify-center mb-3">
            <BookOpen className="w-5 h-5 text-cyan-400" />
            <h1 className="text-white font-bold text-2xl">Engineering Catalog</h1>
            <span className="text-xs bg-cyan-950 text-cyan-400 border border-cyan-800 px-2.5 py-0.5 rounded-full">
              {filtered.length} parts
            </span>
          </div>
          <p className="text-gray-400 text-sm text-center mb-6">
            Browse verified specs, pricing, vendor links, and add directly to your project cart
          </p>

          <form onSubmit={handleSearch} className="relative flex items-center">
            <Search className="absolute left-4 w-5 h-5 text-gray-500" />
            <input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value.trim()) setProducts(applyOv(CATALOG_DATA));
              }}
              placeholder="Search Arduino, ESP32, Soil Moisture Sensor, MFRC522..."
              className="w-full bg-gray-900 border border-gray-700 rounded-2xl pl-12 pr-28 py-3.5 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 text-sm"
            />
            <button
              type="submit"
              className="absolute right-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold px-5 py-2 rounded-xl text-sm flex items-center gap-1.5"
            >
              <Search className="w-4 h-4" /> Search
            </button>
          </form>

          <div className="flex gap-2 justify-center mt-4 flex-wrap">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition-all ${
                  selectedCategory === cat
                    ? "bg-cyan-500 text-gray-950 border-cyan-500 font-semibold"
                    : "bg-gray-900 text-gray-400 border-gray-700 hover:border-cyan-700 hover:text-cyan-400"
                }`}
              >
                {cat !== "All" && CAT_ICONS[cat]}
                {cat}
              </button>
            ))}
          </div>

          <div className="flex gap-2 justify-center mt-4 flex-wrap">
            {[
              { icon: <Tag className="w-3.5 h-3.5" />, label: "Verified INR pricing", color: "bg-green-950/60 text-green-400 border-green-800/50" },
              { icon: <BadgeCheck className="w-3.5 h-3.5" />, label: "Detailed pinouts & specs", color: "bg-blue-950/60 text-blue-400 border-blue-800/50" },
              { icon: <Truck className="w-3.5 h-3.5" />, label: "Multi-vendor buy links", color: "bg-purple-950/60 text-purple-400 border-purple-800/50" },
            ].map((chip) => (
              <span key={chip.label} className={`flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border font-medium ${chip.color}`}>
                {chip.icon} {chip.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 flex gap-6">
        <div className={`w-56 flex-shrink-0 flex-col gap-4 ${showFilters ? "flex" : "hidden lg:flex"}`}>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-white font-semibold text-sm mb-4">
              <Filter className="w-4 h-4 text-cyan-400" /> Max Price
            </div>
            <div className="flex justify-between text-xs text-gray-400 mb-2">
              <span>₹0</span>
              <span className="text-cyan-400 font-medium">₹{priceRange[1].toLocaleString()}</span>
            </div>
            <input
              type="range"
              min={0}
              max={10000}
              step={50}
              value={priceRange[1]}
              onChange={(e) => setPriceRange([0, Number(e.target.value)])}
              className="w-full accent-cyan-500"
            />
          </div>

          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-white font-semibold text-sm mb-3">
              <ArrowUpDown className="w-4 h-4 text-cyan-400" /> Sort By
            </div>
            {[
              ["relevance", "Relevance"],
              ["price_asc", "Price: Low to High"],
              ["price_desc", "Price: High to Low"],
              ["rating", "Best Rated"],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setSortBy(val)}
                className={`w-full text-left text-xs px-3 py-2 rounded-xl mb-1 transition-colors ${
                  sortBy === val ? "bg-cyan-950 text-cyan-400 border border-cyan-800" : "text-gray-400 hover:bg-gray-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-white font-semibold text-sm mb-3">
              <Cpu className="w-4 h-4 text-cyan-400" /> Category
            </div>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`w-full flex items-center gap-2 text-xs px-3 py-2 rounded-xl mb-1 transition-all ${
                  selectedCategory === cat
                    ? "bg-cyan-950 text-cyan-400 border border-cyan-800"
                    : "text-gray-400 hover:bg-gray-800 hover:text-gray-300"
                }`}
              >
                {cat !== "All" ? CAT_ICONS[cat] : <Grid3X3 className="w-4 h-4" />}
                {cat === "All" ? "All Categories" : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="lg:hidden flex items-center gap-1.5 text-sm bg-gray-900 border border-gray-700 text-gray-300 px-3 py-2 rounded-xl"
              >
                <SlidersHorizontal className="w-4 h-4" /> Filters
              </button>
              <span className="text-gray-400 text-sm">
                <span className="text-white font-medium">{filtered.length}</span> products
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg border ${viewMode === "grid" ? "bg-cyan-950 text-cyan-400 border-cyan-800" : "text-gray-500 border-gray-700"}`}
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 rounded-lg border ${viewMode === "list" ? "bg-cyan-950 text-cyan-400 border-cyan-800" : "text-gray-500 border-gray-700"}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-20 bg-gray-900/50 border border-gray-800 rounded-2xl">
              <div className="w-14 h-14 bg-gray-800 border border-gray-700 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Search className="w-7 h-7 text-gray-400" />
              </div>
              <p className="text-white font-semibold mb-2">No components found</p>
              <p className="text-gray-400 text-sm">Try clearing filters or searching another keyword</p>
            </div>
          ) : selectedCategory === "All" ? (
            Object.entries(grouped).map(
              ([cat, items]) =>
                items.length > 0 && (
                  <div key={cat} className="mb-10">
                    <div className="flex items-center gap-3 mb-5">
                      <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold ${CAT_COLORS[cat]}`}>
                        {CAT_ICONS[cat]}
                        {cat === "Electrical" ? "Electrical / Electronic" : cat === "Mechanical" ? "Mechanical Parts" : "Tools & Prototyping"}
                      </div>
                      <span className="text-gray-500 text-sm">{items.length} items</span>
                    </div>
                    <ProductGrid
                      items={items}
                      viewMode={viewMode}
                      compareList={compareList}
                      wishlist={wishlist}
                      onCompare={toggleCompare}
                      onWishlist={toggleWishlist}
                      onView={handleViewProduct}
                      onAddToCart={handleAddToCart}
                    />
                  </div>
                )
            )
          ) : (
            <ProductGrid
              items={filtered}
              viewMode={viewMode}
              compareList={compareList}
              wishlist={wishlist}
              onCompare={toggleCompare}
              onWishlist={toggleWishlist}
              onView={handleViewProduct}
              onAddToCart={handleAddToCart}
            />
          )}
        </div>
      </div>

      {recentlyViewed.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 pb-10">
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-cyan-400" />
              <h3 className="text-white font-semibold">Recently Viewed</h3>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              {recentlyViewed.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleViewProduct(p)}
                  className="flex items-center gap-3 bg-gray-800/60 hover:bg-gray-800 border border-gray-700 hover:border-cyan-700 rounded-xl p-3 text-left"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                    <ProductImage src={p.image_url} alt={p.name} subcategory={p.subcategory} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-white text-xs font-medium truncate">{p.name}</p>
                    <p className="text-cyan-400 text-sm font-bold">{p.price_inr ? `₹${p.price_inr.toLocaleString()}` : "POA"}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {compareList.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-gray-950/95 backdrop-blur border-t border-gray-800 px-4 py-3 flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <GitCompare className="w-4 h-4 text-cyan-400" />
            Compare ({compareList.length}/3):
          </div>
          {compareList.map((p) => (
            <div key={p.id} className="flex items-center gap-2 bg-cyan-950 border border-cyan-800 text-cyan-300 text-xs px-3 py-1.5 rounded-full">
              {p.name}
              <button onClick={() => toggleCompare(p)} className="text-cyan-500 hover:text-white">
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          {compareList.length >= 2 && (
            <Link
              href={`/compare?ids=${compareList.map((p) => p.id).join(",")}`}
              className="ml-auto bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold px-5 py-2 rounded-xl text-sm"
            >
              Compare Now
            </Link>
          )}
        </div>
      )}

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          allProducts={applyOv(CATALOG_DATA)}
          onSelectProduct={handleViewProduct}
          onAddToCart={handleAddToCart}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </div>
  );
}

function ProductGrid({ items, viewMode, compareList, wishlist, onCompare, onWishlist, onView, onAddToCart }: {
  items: CatalogProduct[];
  viewMode: "grid" | "list";
  compareList: CatalogProduct[];
  wishlist: Set<string>;
  onCompare: (p: CatalogProduct) => void;
  onWishlist: (id: string) => void;
  onView: (p: CatalogProduct) => void;
  onAddToCart: (p: CatalogProduct) => void;
}) {
  if (viewMode === "list") {
    return (
      <div className="flex flex-col gap-3">
        {items.map((p) => (
          <ProductListCard
            key={p.id}
            product={p}
            inCompare={!!compareList.find((x) => x.id === p.id)}
            inWishlist={wishlist.has(p.id)}
            onCompare={() => onCompare(p)}
            onWishlist={() => onWishlist(p.id)}
            onView={() => onView(p)}
            onAddToCart={() => onAddToCart(p)}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {items.map((p) => (
        <ProductGridCard
          key={p.id}
          product={p}
          inCompare={!!compareList.find((x) => x.id === p.id)}
          inWishlist={wishlist.has(p.id)}
          onCompare={() => onCompare(p)}
          onWishlist={() => onWishlist(p.id)}
          onView={() => onView(p)}
          onAddToCart={() => onAddToCart(p)}
        />
      ))}
    </div>
  );
}

function ProductGridCard({ product, inCompare, inWishlist, onCompare, onWishlist, onView, onAddToCart }: {
  product: CatalogProduct; inCompare: boolean; inWishlist: boolean;
  onCompare: () => void; onWishlist: () => void; onView: () => void; onAddToCart: () => void;
}) {
  const [added, setAdded] = useState(false);
  const catClass = CAT_COLORS[product.category] || "bg-gray-800 text-gray-400 border-gray-700";

  return (
    <div className="group bg-gray-900 border border-gray-800 hover:border-cyan-700 rounded-2xl overflow-hidden transition-all hover:-translate-y-1 flex flex-col">
      <div className="relative bg-gray-800/40 p-4 flex items-center justify-center h-44 cursor-pointer overflow-hidden" onClick={onView}>
        <ProductImage src={product.image_url} alt={product.name} subcategory={product.subcategory} className="max-h-36" />
        <button
          onClick={(e) => { e.stopPropagation(); onWishlist(); }}
          className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center z-10 ${inWishlist ? "bg-pink-500 text-white" : "bg-gray-800/80 text-gray-400 hover:text-pink-400"}`}
        >
          <Heart className="w-4 h-4" fill={inWishlist ? "currentColor" : "none"} />
        </button>
        <div className={`absolute top-3 left-3 flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border z-10 ${catClass}`}>
          {CAT_ICONS[product.category]}
          {product.subcategory}
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <p className="text-gray-500 text-xs mb-1">Part: {product.part_number}</p>
        <h3 className="text-white font-semibold text-sm mb-2 leading-snug cursor-pointer hover:text-cyan-400 line-clamp-2" onClick={onView}>
          {product.name}
        </h3>
        {product.rating && (
          <div className="flex items-center gap-1 mb-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star key={i} className={`w-3 h-3 ${i <= Math.round(product.rating!) ? "text-yellow-400 fill-yellow-400" : "text-gray-600"}`} />
            ))}
            <span className="text-gray-500 text-xs ml-1">({product.reviews?.toLocaleString()})</span>
          </div>
        )}
        <div className="mt-auto">
          <div className="flex items-baseline gap-2 mb-1">
            <span className="text-xl font-bold text-cyan-400">{product.price_inr ? `₹${product.price_inr.toLocaleString()}` : "POA"}</span>
            {product.price_usd && <span className="text-gray-500 text-xs">${product.price_usd}</span>}
          </div>
          <div className={`text-xs mb-3 font-medium ${product.availability === "in_stock" ? "text-green-400" : "text-red-400"}`}>
            {product.availability === "in_stock" ? `In Stock (${product.stock_qty || "Available"})` : "Out of Stock"}
          </div>
          <div className="grid grid-cols-2 gap-1.5 mb-1.5">
            <button
              onClick={() => {
                onAddToCart();
                setAdded(true);
                setTimeout(() => setAdded(false), 1500);
              }}
              className={`flex items-center justify-center gap-1.5 font-semibold py-2 rounded-xl text-xs transition-all ${
                added ? "bg-green-950 text-green-400 border border-green-800" : "bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white"
              }`}
            >
              {added ? <Check className="w-3.5 h-3.5" /> : <ShoppingCart className="w-3.5 h-3.5" />}
              {added ? "Added" : "Add Cart"}
            </button>
            <button
              onClick={onView}
              className="flex items-center justify-center gap-1 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 rounded-xl py-2 text-xs font-medium"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Specs
            </button>
          </div>
          <button
            onClick={onCompare}
            className={`w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs border transition-all ${
              inCompare ? "bg-cyan-950 text-cyan-400 border-cyan-700" : "bg-gray-800/70 text-gray-400 border-gray-700 hover:border-cyan-700 hover:text-cyan-400"
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            {inCompare ? "Selected for Compare" : "+ Compare"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductListCard({ product, inCompare, inWishlist, onCompare, onWishlist, onView, onAddToCart }: {
  product: CatalogProduct; inCompare: boolean; inWishlist: boolean;
  onCompare: () => void; onWishlist: () => void; onView: () => void; onAddToCart: () => void;
}) {
  const catClass = CAT_COLORS[product.category] || "bg-gray-800 text-gray-400 border-gray-700";
  return (
    <div className="bg-gray-900 border border-gray-800 hover:border-cyan-700 rounded-2xl p-4 flex gap-4">
      <div className="w-24 h-24 rounded-xl flex-shrink-0 cursor-pointer overflow-hidden" onClick={onView}>
        <ProductImage src={product.image_url} alt={product.name} subcategory={product.subcategory} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className={`text-xs px-2 py-0.5 rounded-full border flex items-center gap-1 ${catClass}`}>
            {CAT_ICONS[product.category]}{product.subcategory}
          </span>
          <span className="text-gray-500 text-xs">Part: {product.part_number}</span>
        </div>
        <h3 className="text-white font-semibold text-sm mb-1 cursor-pointer hover:text-cyan-400" onClick={onView}>{product.name}</h3>
        <p className="text-gray-400 text-xs mb-2 line-clamp-2">{product.description}</p>
        <div className="flex flex-wrap gap-1">
          {Object.entries(product.specifications).slice(0, 3).map(([k, v]) => (
            <span key={k} className="text-xs bg-gray-800 border border-gray-700 text-gray-400 px-2 py-0.5 rounded-full"><b>{k}:</b> {v}</span>
          ))}
        </div>
      </div>
      <div className="flex flex-col items-end gap-2 flex-shrink-0">
        <div className="text-xl font-bold text-cyan-400">{product.price_inr ? `₹${product.price_inr.toLocaleString()}` : "POA"}</div>
        <div className="flex gap-1.5">
          <button
            onClick={onAddToCart}
            className="flex items-center gap-1 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold px-3 py-1.5 rounded-xl text-xs"
          >
            <ShoppingCart className="w-3.5 h-3.5" /> Add
          </button>
          <button
            onClick={onCompare}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs border ${inCompare ? "bg-cyan-950 text-cyan-400 border-cyan-700" : "bg-gray-800 text-gray-400 border-gray-700"}`}
          >
            <GitCompare className="w-3 h-3" /> {inCompare ? "Added" : "Compare"}
          </button>
          <button onClick={onWishlist} className={`p-1.5 rounded-lg ${inWishlist ? "text-pink-400" : "text-gray-600 hover:text-pink-400"}`}>
            <Heart className="w-4 h-4" fill={inWishlist ? "currentColor" : "none"} />
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductModal({ product, allProducts, onSelectProduct, onAddToCart, onClose }: {
  product: CatalogProduct;
  allProducts: CatalogProduct[];
  onSelectProduct: (p: CatalogProduct) => void;
  onAddToCart: (p: CatalogProduct) => void;
  onClose: () => void;
}) {
  const resolvedAlternatives = product.alternatives
    .map((altId) => allProducts.find((p) => p.id === altId || p.name.toLowerCase() === altId.toLowerCase()))
    .filter((x): x is CatalogProduct => Boolean(x));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-gray-950 border border-gray-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-gradient-to-r from-cyan-950/50 to-blue-950/50">
          <div>
            <h2 className="text-white font-bold text-lg">{product.name}</h2>
            <p className="text-gray-400 text-xs">Part No: {product.part_number} · {product.manufacturer}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white p-2 hover:bg-gray-800 rounded-xl">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-6">
          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <div className="bg-gray-900 rounded-2xl p-6 flex items-center justify-center mb-4 h-52 overflow-hidden">
                <ProductImage src={product.image_url} alt={product.name} subcategory={product.subcategory} className="max-h-44" />
              </div>
              <div className="flex items-baseline gap-3 mb-2">
                <span className="text-3xl font-bold text-cyan-400">{product.price_inr ? `₹${product.price_inr.toLocaleString()}` : "POA"}</span>
                {product.price_usd && <span className="text-gray-500 text-sm">${product.price_usd} USD</span>}
              </div>
              <div className={`text-sm font-medium mb-4 ${product.availability === "in_stock" ? "text-green-400" : "text-red-400"}`}>
                {product.availability === "in_stock" ? `In Stock - ${product.stock_qty || "Available"} units` : "Out of Stock"}
              </div>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => onAddToCart(product)}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold bg-cyan-500 hover:bg-cyan-400 text-gray-950 transition-all"
                >
                  <ShoppingCart className="w-4 h-4" /> Add to COTsify Cart
                </button>
                {Object.entries(product.buy_urls).map(([platform, url]) => (
                  <a
                    key={platform}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      platform === "Amazon"
                        ? "bg-amber-500 hover:bg-amber-400 text-gray-950"
                        : platform === "Flipkart"
                        ? "bg-blue-600 hover:bg-blue-500 text-white"
                        : "bg-gray-800 hover:bg-gray-700 text-white border border-gray-700"
                    }`}
                  >
                    <ExternalLink className="w-4 h-4" /> Buy on {platform}
                  </a>
                ))}
              </div>
            </div>
            <div>
              <p className="text-gray-400 text-sm leading-relaxed mb-5">{product.description}</p>
              <h4 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" /> Technical Specifications
              </h4>
              <div className="bg-gray-900 rounded-xl overflow-hidden mb-5 border border-gray-800">
                {Object.entries(product.specifications).map(([k, v], i) => (
                  <div key={k} className={`flex text-xs px-4 py-2.5 ${i % 2 === 0 ? "bg-gray-900" : "bg-gray-800/40"}`}>
                    <span className="text-gray-400 font-medium w-2/5">{k}</span>
                    <span className="text-white w-3/5">{v}</span>
                  </div>
                ))}
              </div>
              {resolvedAlternatives.length > 0 && (
                <>
                  <h4 className="text-white font-semibold text-sm mb-3">Compatible Alternatives</h4>
                  <div className="flex flex-wrap gap-2">
                    {resolvedAlternatives.map((alt) => (
                      <button
                        key={alt.id}
                        onClick={() => onSelectProduct(alt)}
                        className="text-xs bg-gray-800 hover:bg-cyan-950 border border-gray-700 hover:border-cyan-700 text-gray-200 hover:text-cyan-300 px-3 py-1.5 rounded-full transition-colors"
                      >
                        {alt.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CatalogPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>}>
      <CatalogContent />
    </Suspense>
  );
}

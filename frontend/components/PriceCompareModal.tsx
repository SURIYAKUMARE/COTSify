"use client";
import { useEffect, useState } from "react";
import { Component, PriceComparison, comparePrices, OnlineProduct } from "@/lib/api";
import { addToCart } from "@/components/ShoppingCart";
import { X, TrendingDown, Star, Loader2, ShoppingCart, Check, ExternalLink } from "lucide-react";

interface Props {
  component: Component | null;
  onClose: () => void;
}

const PLATFORM_COLORS: Record<string, string> = {
  Amazon: "bg-orange-950 text-orange-400 border-orange-800",
  Flipkart: "bg-blue-950 text-blue-400 border-blue-800",
  "Robu.in": "bg-green-950 text-green-400 border-green-800",
};

export default function PriceCompareModal({ component, onClose }: Props) {
  const [data, setData] = useState<PriceComparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!component) return;
    setData(null);
    setError("");
    setAdded(false);
    setLoading(true);
    comparePrices(component.name, component.search_query)
      .then(setData)
      .catch(() => setError("Failed to fetch prices. Please try again."))
      .finally(() => setLoading(false));
  }, [component]);

  if (!component) return null;

  const handleAddCheapest = () => {
    const price = data?.lowest_price?.price ?? component.estimated_price_inr ?? 0;
    addToCart({
      name: component.name,
      category: component.category,
      quantity: component.quantity || 1,
      estimatedPrice: Math.round(price),
      searchQuery: component.search_query,
      projectTitle: "Price Compare",
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-gray-950 border border-gray-800 rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-gray-800">
          <div>
            <h2 className="text-white font-semibold text-lg">{component.name}</h2>
            <p className="text-gray-400 text-xs">Price comparison across Indian storefronts</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-gray-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5">
          {loading && (
            <div className="flex items-center justify-center py-16 gap-3 text-gray-400">
              <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
              Comparing vendor prices...
            </div>
          )}

          {error && <div className="text-red-400 text-center py-8">{error}</div>}

          {data && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                {data.lowest_price && (
                  <div className="bg-green-950/50 border border-green-800 rounded-xl p-3.5">
                    <div className="flex items-center gap-1.5 text-green-400 text-xs font-medium mb-1">
                      <TrendingDown className="w-3.5 h-3.5" /> Lowest Price
                    </div>
                    <p className="text-white font-bold text-xl">
                      {data.lowest_price.price !== undefined ? `₹${data.lowest_price.price.toLocaleString()}` : "Free"}
                    </p>
                    <p className="text-gray-400 text-xs">{data.lowest_price.platform}</p>
                  </div>
                )}
                {data.best_rated && (
                  <div className="bg-yellow-950/50 border border-yellow-800 rounded-xl p-3.5">
                    <div className="flex items-center gap-1.5 text-yellow-400 text-xs font-medium mb-1">
                      <Star className="w-3.5 h-3.5 fill-yellow-400" /> Best Rated
                    </div>
                    <p className="text-white font-bold text-xl flex items-center gap-1">
                      {data.best_rated.rating}
                      <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                    </p>
                    <p className="text-gray-400 text-xs">{data.best_rated.platform}</p>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3">
                {data.products.map((product, i) => (
                  <ProductRow
                    key={i}
                    product={product}
                    isLowest={product === data.lowest_price}
                    isBestRated={product === data.best_rated}
                  />
                ))}
              </div>

              <button
                onClick={handleAddCheapest}
                className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all ${
                  added
                    ? "bg-green-950 text-green-400 border border-green-800"
                    : "bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white"
                }`}
              >
                {added ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
                {added ? "Added to COTsify Cart" : "Add Best Price to Cart"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProductRow({
  product,
  isLowest,
  isBestRated,
}: {
  product: OnlineProduct;
  isLowest: boolean;
  isBestRated: boolean;
}) {
  const colorClass = PLATFORM_COLORS[product.platform] || "bg-gray-800 text-gray-300 border-gray-700";

  return (
    <div
      className={`bg-gray-900 border rounded-xl p-4 flex items-center gap-4 ${
        isLowest ? "border-green-700" : isBestRated ? "border-yellow-700" : "border-gray-800"
      }`}
    >
      {product.image_url && (
        <img
          src={product.image_url}
          alt={product.name}
          className="w-12 h-12 rounded-lg object-contain p-1 bg-gray-800 flex-shrink-0"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = "none";
          }}
        />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className={`text-xs px-2 py-0.5 rounded-full border ${colorClass}`}>{product.platform}</span>
          {isLowest && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-green-950 text-green-400 border border-green-800">
              Lowest
            </span>
          )}
          {isBestRated && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-950 text-yellow-400 border border-yellow-800">
              Top Rated
            </span>
          )}
        </div>
        <p className="text-white text-sm font-medium truncate">{product.name}</p>
        <div className="flex items-center gap-3 mt-1 flex-wrap">
          {product.price !== undefined && product.price !== null ? (
            <span className="text-cyan-400 font-bold">
              {product.price === 0 ? "Free" : `₹${product.price.toLocaleString()}`}
            </span>
          ) : (
            <span className="text-gray-500 text-xs">Check on store</span>
          )}
          {product.rating && (
            <span className="text-yellow-400 text-xs flex items-center gap-1">
              <Star className="w-3 h-3 fill-yellow-400" /> {product.rating}
              {product.reviews_count && (
                <span className="text-gray-500">({product.reviews_count.toLocaleString()})</span>
              )}
            </span>
          )}
          <span
            className={`text-xs ${
              product.availability === "in_stock"
                ? "text-green-400"
                : product.availability === "out_of_stock"
                ? "text-red-400"
                : "text-gray-500"
            }`}
          >
            {product.availability === "in_stock"
              ? "In stock"
              : product.availability === "out_of_stock"
              ? "Out of stock"
              : "Available online"}
          </span>
        </div>
      </div>
      <a
        href={product.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-1.5 text-xs bg-cyan-900 hover:bg-cyan-800 text-cyan-200 px-3 py-2 rounded-lg transition-colors flex-shrink-0"
      >
        <ExternalLink className="w-3.5 h-3.5" />
        Visit
      </a>
    </div>
  );
}

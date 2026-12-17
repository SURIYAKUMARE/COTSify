"use client";
import { useMemo } from "react";
import { IndianRupee, Cpu, Code, TrendingUp } from "lucide-react";
import { Component, PriceComparison, getEstimatedUnitPrice } from "@/lib/api";

interface Props {
  components: Component[];
  comparisons?: PriceComparison[];
}

function getBudgetLabel(total: number): { label: string; color: string; bg: string; border: string } {
  if (total < 1500) return { label: "Budget-Friendly", color: "text-green-400", bg: "bg-green-950", border: "border-green-800" };
  if (total < 4000) return { label: "Moderate", color: "text-yellow-400", bg: "bg-yellow-950", border: "border-yellow-800" };
  return { label: "High-Spec", color: "text-orange-400", bg: "bg-orange-950", border: "border-orange-800" };
}

export default function CostEstimator({ components, comparisons = [] }: Props) {
  const { hardwareItems, softwareItems, totalHardwareCost, lowestHardwareCost, totalQty } = useMemo(() => {
    const hw = components.filter((c) => c.category === "hardware");
    const sw = components.filter((c) => c.category === "software");

    const priceMap = new Map<string, { standard: number; lowest: number }>();
    for (const comp of comparisons) {
      const prices = comp.products.map((p) => p.price).filter((p): p is number => typeof p === "number" && p > 0);
      if (prices.length > 0) {
        priceMap.set(comp.component_name.toLowerCase(), {
          standard: Math.max(...prices),
          lowest: Math.min(...prices),
        });
      }
    }

    let stdSum = 0;
    let lowSum = 0;
    let qtyCount = 0;

    const items = hw.map((c) => {
      const qty = c.quantity || 1;
      qtyCount += qty;
      const matched = priceMap.get(c.name.toLowerCase());
      const unitStd = c.estimated_price_inr ?? matched?.standard ?? getEstimatedUnitPrice(c.name, "hardware");
      const unitLow = matched?.lowest ?? Math.round(unitStd * 0.82);
      const lineStd = Math.round(unitStd * qty);
      const lineLow = Math.round(unitLow * qty);
      stdSum += lineStd;
      lowSum += lineLow;
      return { ...c, qty, unitStd, lineStd, lineLow };
    });

    return {
      hardwareItems: items,
      softwareItems: sw,
      totalHardwareCost: stdSum,
      lowestHardwareCost: lowSum,
      totalQty: qtyCount,
    };
  }, [components, comparisons]);

  const budget = getBudgetLabel(lowestHardwareCost);
  const potentialSavings = Math.max(0, totalHardwareCost - lowestHardwareCost);

  if (components.length === 0) return null;

  return (
    <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-cyan-950 border border-cyan-800/50 rounded-xl">
            <IndianRupee className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <h3 className="text-white font-semibold text-sm">Real-Time BOM Cost Estimator</h3>
            <p className="text-gray-500 text-xs">
              {hardwareItems.length} unique parts ({totalQty} total units) + {softwareItems.length} free tools
            </p>
          </div>
        </div>
        <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${budget.bg} ${budget.color} ${budget.border}`}>
          {budget.label}
        </span>
      </div>

      {/* Price banner */}
      <div className="grid sm:grid-cols-2 gap-3 mb-4">
        <div className="bg-gradient-to-r from-cyan-950/60 to-blue-950/60 border border-cyan-800/40 rounded-xl px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> Best Vendor Total
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Comparing Robu.in, Flipkart & Amazon</p>
          </div>
          <span className="text-2xl font-bold text-cyan-400">₹{lowestHardwareCost.toLocaleString()}</span>
        </div>

        <div className="bg-gray-800/50 border border-gray-700/70 rounded-xl px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400">Standard Retail Total</p>
            {potentialSavings > 0 && (
              <p className="text-xs text-emerald-400 mt-0.5">Save ~₹{potentialSavings.toLocaleString()} via vendor compare</p>
            )}
          </div>
          <span className="text-xl font-semibold text-gray-300">₹{totalHardwareCost.toLocaleString()}</span>
        </div>
      </div>

      {/* Breakdown */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="bg-gray-950/60 border border-gray-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-xs text-gray-400 font-medium">
              <Cpu className="w-3.5 h-3.5 text-cyan-400" /> Hardware Subtotal
            </span>
            <span className="text-white font-bold text-sm">₹{lowestHardwareCost.toLocaleString()}</span>
          </div>
          <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
            {hardwareItems.map((c) => (
              <div key={c.name} className="flex justify-between text-xs gap-2">
                <span className="text-gray-400 truncate">
                  {c.name} {c.qty > 1 ? `×${c.qty}` : ""}
                </span>
                <span className="text-cyan-400 font-medium flex-shrink-0">₹{c.lineLow.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-950/60 border border-gray-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-xs text-gray-400 font-medium">
              <Code className="w-3.5 h-3.5 text-purple-400" /> Software & Libraries
            </span>
            <span className="text-emerald-400 font-bold text-sm">₹0 (Open Source)</span>
          </div>
          <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
            {softwareItems.length === 0 ? (
              <p className="text-xs text-gray-600">No software tools listed</p>
            ) : (
              softwareItems.map((c) => (
                <div key={c.name} className="flex justify-between text-xs gap-2">
                  <span className="text-gray-400 truncate">{c.name}</span>
                  <span className="text-emerald-400 flex-shrink-0">Free</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

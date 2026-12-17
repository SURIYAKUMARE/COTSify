"use client";
import { useState } from "react";
import { Component, getEstimatedUnitPrice } from "@/lib/api";
import {
  Cpu, Code, Bookmark, BookmarkCheck, ExternalLink, Zap,
  ShoppingCart, Check, CircuitBoard, Wifi, Activity,
  Settings, Battery, Layers, Package, Plus, Minus, Trash2,
} from "lucide-react";
import { addToCart } from "@/components/ShoppingCart";
import WiringDiagramModal from "@/components/WiringDiagramModal";
import ComponentBadge from "@/components/ComponentBadge";
import { CATALOG_DATA } from "@/lib/catalog-data";

interface Props {
  component: Component;
  bookmarked: boolean;
  onToggleBookmark: (name: string) => void;
  onCompare: (component: Component) => void;
  onUpdateQty?: (name: string, qty: number) => void;
  onRemove?: (name: string) => void;
  unitPriceOverride?: number;
  projectTitle?: string;
}

function getComponentVisual(name: string): { icon: React.ReactNode; gradient: string } {
  const n = name.toLowerCase();
  if (n.includes("arduino") || n.includes("esp") || n.includes("raspberry") || n.includes("stm32") || n.includes("attiny") || n.includes("jetson") || n.includes("pico"))
    return { icon: <CircuitBoard className="w-10 h-10" />, gradient: "from-cyan-900 to-blue-900 text-cyan-400" };
  if (n.includes("wifi") || n.includes("bluetooth") || n.includes("hc-05") || n.includes("hc-06") || n.includes("nrf") || n.includes("lora") || n.includes("rf") || n.includes("gsm") || n.includes("gps"))
    return { icon: <Wifi className="w-10 h-10" />, gradient: "from-sky-900 to-blue-900 text-sky-400" };
  if (n.includes("sensor") || n.includes("dht") || n.includes("bmp") || n.includes("bme") || n.includes("mpu") || n.includes("pir") || n.includes("ultrasonic") || n.includes("ldr") || n.includes("mq") || n.includes("rfid") || n.includes("soil") || n.includes("flame") || n.includes("rain") || n.includes("sound"))
    return { icon: <Activity className="w-10 h-10" />, gradient: "from-green-900 to-teal-900 text-green-400" };
  if (n.includes("motor") || n.includes("servo") || n.includes("stepper") || n.includes("l298") || n.includes("l293") || n.includes("driver") || n.includes("relay") || n.includes("pump"))
    return { icon: <Settings className="w-10 h-10" />, gradient: "from-orange-900 to-amber-900 text-orange-400" };
  if (n.includes("battery") || n.includes("charger") || n.includes("regulator") || n.includes("buck") || n.includes("boost") || n.includes("lm78") || n.includes("tp40") || n.includes("18650") || n.includes("power supply"))
    return { icon: <Battery className="w-10 h-10" />, gradient: "from-amber-900 to-yellow-900 text-amber-400" };
  if (n.includes("oled") || n.includes("lcd") || n.includes("tft") || n.includes("display") || n.includes("matrix") || n.includes("segment"))
    return { icon: <Layers className="w-10 h-10" />, gradient: "from-purple-900 to-violet-900 text-purple-400" };
  if (n.includes("breadboard") || n.includes("jumper") || n.includes("solder") || n.includes("multimeter") || n.includes("logic") || n.includes("usb") || n.includes("dupont"))
    return { icon: <Package className="w-10 h-10" />, gradient: "from-amber-900 to-orange-900 text-amber-400" };
  if (n.includes("chassis") || n.includes("wheel") || n.includes("arm") || n.includes("standoff"))
    return { icon: <Settings className="w-10 h-10" />, gradient: "from-emerald-900 to-green-900 text-emerald-400" };
  return { icon: <Cpu className="w-10 h-10" />, gradient: "from-cyan-900 to-blue-900 text-cyan-400" };
}

function getCatalogImage(name: string): string | null {
  const n = name.toLowerCase().trim();
  const directMap: [string[], string][] = [
    [["arduino uno", "uno r3"], "/components/arduino-uno.svg"],
    [["arduino nano", "nano 33", "attiny", "pro mini"], "/components/arduino-nano.svg"],
    [["arduino mega", "mega 2560"], "/components/arduino-mega.svg"],
    [["esp32", "esp-wroom"], "/components/esp32.svg"],
    [["esp8266", "nodemcu"], "/components/esp8266.svg"],
    [["raspberry pi 4", "raspberry pi 3", "jetson"], "/components/rpi4.svg"],
    [["raspberry pi pico", "rp2040", "pico"], "/components/rpi-pico.svg"],
    [["stm32", "blue pill"], "/components/stm32.svg"],
    [["dht11", "dht22", "soil moisture", "mq-2", "mq2", "mq-3", "mq3", "flame", "rain", "ldr", "ds18b20"], "/components/dht11.svg"],
    [["hc-sr04", "ultrasonic", "pir", "ir sensor", "ir obstacle", "line"], "/components/hc-sr04.svg"],
    [["mpu6050", "mpu-6050", "bmp280", "bme280", "max30100", "rfid", "mfrc522", "gps", "neo-6m"], "/components/mpu6050.svg"],
    [["oled", "ssd1306", "lcd", "16x2", "20x4", "tft", "7-segment", "7 segment"], "/components/oled.svg"],
    [["l298n", "l293", "motor driver", "chassis"], "/components/l298n.svg"],
    [["sg90", "servo", "stepper", "dc gear", "motor"], "/components/sg90.svg"],
    [["relay", "buzzer", "water pump", "18650", "battery", "power supply"], "/components/relay.svg"],
    [["hc-05", "hc05", "bluetooth", "nrf24", "lora", "sim800", "gsm"], "/components/hc05.svg"],
    [["breadboard", "jumper", "resistor", "led"], "/components/breadboard.svg"],
    [["multimeter", "solder", "cp2102", "ch340"], "/components/multimeter.svg"],
  ];

  for (const [keywords, svgPath] of directMap) {
    if (keywords.some((kw) => n.includes(kw))) return svgPath;
  }

  const match = CATALOG_DATA.find((p) => {
    const pn = p.name.toLowerCase();
    return pn.includes(n.split(" ")[0]) || n.includes(pn.split(" ")[0]);
  });
  return match?.image_url || null;
}

function HardwareImage({ name }: { name: string }) {
  const [failed, setFailed] = useState(false);
  const { icon, gradient } = getComponentVisual(name);
  const imageUrl = getCatalogImage(name);

  if (!imageUrl || failed) {
    return (
      <div className={`w-full h-24 rounded-xl overflow-hidden flex items-center justify-center bg-gradient-to-br ${gradient}`}>
        <div className="flex flex-col items-center gap-1 opacity-85">
          {icon}
          <span className="text-[11px] font-medium text-center px-3 leading-tight opacity-80 line-clamp-1">{name}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full h-24 rounded-xl overflow-hidden flex items-center justify-center bg-gradient-to-br ${gradient}`}>
      <img
        src={imageUrl}
        alt={name}
        className="w-full h-full object-contain p-2"
        onError={() => setFailed(true)}
        loading="lazy"
      />
    </div>
  );
}

export default function ComponentCard({
  component,
  bookmarked,
  onToggleBookmark,
  onCompare,
  onUpdateQty,
  onRemove,
  unitPriceOverride,
  projectTitle = "",
}: Props) {
  const isHardware = component.category === "hardware";
  const [addedToCart, setAddedToCart] = useState(false);
  const [wiringOpen, setWiringOpen] = useState(false);

  const unitPrice = isHardware
    ? unitPriceOverride ?? component.estimated_price_inr ?? getEstimatedUnitPrice(component.name, "hardware")
    : 0;
  const qty = component.quantity || 1;
  const subtotal = Math.round(unitPrice * qty);

  const handleAddToCart = () => {
    addToCart({
      name: component.name,
      category: component.category,
      quantity: qty,
      estimatedPrice: Math.round(unitPrice),
      searchQuery: component.search_query,
      projectTitle,
    });
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 1800);
  };

  return (
    <>
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex flex-col gap-3 hover:border-cyan-800/80 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/20 group">
        {isHardware && <HardwareImage name={component.name} />}

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`p-1.5 rounded-lg flex-shrink-0 ${
                isHardware ? "bg-cyan-950 text-cyan-400" : "bg-purple-950 text-purple-400"
              }`}
            >
              {isHardware ? <Cpu className="w-4 h-4" /> : <Code className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <h3 className="text-white font-semibold text-sm leading-tight group-hover:text-cyan-300 transition-colors truncate">
                {component.name}
              </h3>
              <ComponentBadge
                label={component.category}
                variant={isHardware ? "hardware" : "software"}
                size="xs"
                className="mt-1"
              />
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={() => onToggleBookmark(component.name)}
              className="text-gray-500 hover:text-yellow-400 transition-colors p-1"
              title={bookmarked ? "Remove bookmark" : "Bookmark"}
            >
              {bookmarked ? <BookmarkCheck className="w-4 h-4 text-yellow-400" /> : <Bookmark className="w-4 h-4" />}
            </button>
            {onRemove && (
              <button
                onClick={() => onRemove(component.name)}
                className="text-gray-600 hover:text-red-400 transition-colors p-1"
                title="Remove from BOM"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <p className="text-gray-400 text-xs leading-relaxed line-clamp-2">{component.description}</p>

        {component.pinout_hint && (
          <div className="text-[11px] font-mono bg-gray-950/70 border border-gray-800 rounded-lg px-2.5 py-1.5 text-cyan-300/90 truncate" title={component.pinout_hint}>
            Pins: {component.pinout_hint}
          </div>
        )}

        {/* Qty adjuster + verified price */}
        <div className="flex items-center justify-between pt-1">
          {onUpdateQty ? (
            <div className="flex items-center gap-1 bg-gray-950/70 border border-gray-800 rounded-lg px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => onUpdateQty(component.name, Math.max(1, qty - 1))}
                className="p-1 text-gray-400 hover:text-white"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-xs font-semibold text-white min-w-[20px] text-center">{qty}</span>
              <button
                type="button"
                onClick={() => onUpdateQty(component.name, qty + 1)}
                className="p-1 text-gray-400 hover:text-white"
                aria-label="Increase quantity"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <span className="text-xs text-gray-500">Qty: {qty}</span>
          )}

          {isHardware ? (
            <span className="text-sm font-bold text-cyan-400">
              ₹{subtotal.toLocaleString()}
              {qty > 1 && <span className="text-[10px] font-normal text-gray-500 ml-1">(₹{Math.round(unitPrice)} ea)</span>}
            </span>
          ) : (
            <span className="text-xs font-medium text-emerald-400">Open Source / Free</span>
          )}
        </div>

        {/* Actions */}
        <div className="mt-auto grid grid-cols-3 gap-1.5">
          <button
            onClick={() => onCompare(component)}
            className="col-span-1 flex items-center justify-center gap-1 text-xs bg-gray-800 hover:bg-cyan-900/70 text-gray-300 hover:text-cyan-300 border border-gray-700 hover:border-cyan-700 rounded-lg py-2 transition-all"
            title="Compare vendor prices"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Prices</span>
          </button>

          {isHardware && (
            <button
              onClick={() => setWiringOpen(true)}
              className="col-span-1 flex items-center justify-center gap-1 text-xs bg-gray-800 hover:bg-blue-900/70 text-gray-300 hover:text-blue-300 border border-gray-700 hover:border-blue-700 rounded-lg py-2 transition-all"
              title="Wiring guide & datasheet"
            >
              <Zap className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Guide</span>
            </button>
          )}

          <button
            onClick={handleAddToCart}
            className={`${isHardware ? "col-span-1" : "col-span-2"} flex items-center justify-center gap-1 text-xs rounded-lg py-2 transition-all border ${
              addedToCart
                ? "bg-green-950 text-green-400 border-green-700"
                : "bg-gray-800 hover:bg-green-950/70 text-gray-300 hover:text-green-300 border-gray-700 hover:border-green-700"
            }`}
            title="Add to cart"
          >
            {addedToCart ? <Check className="w-3.5 h-3.5" /> : <ShoppingCart className="w-3.5 h-3.5" />}
            <span>{addedToCart ? "Added" : "Cart"}</span>
          </button>
        </div>
      </div>

      <WiringDiagramModal
        componentName={wiringOpen ? component.name : null}
        onClose={() => setWiringOpen(false)}
      />
    </>
  );
}

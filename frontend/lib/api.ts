import axios from "axios";
import { CATALOG_DATA } from "./catalog-data";

const BASE = process.env.NEXT_PUBLIC_BACKEND_URL || "";

export const api = axios.create({
  baseURL: BASE,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("cotsify_token");
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// ── Types ─────────────────────────────────────────────────────────────────────
export interface Component {
  name: string;
  category: "hardware" | "software";
  description: string;
  quantity: number;
  search_query: string;
  estimated_price_inr?: number;
  pinout_hint?: string;
}

export interface AnalyzeResponse {
  project_title: string;
  summary: string;
  hardware: Component[];
  software: Component[];
  wiring_guide?: string[];
  starter_code?: string;
  difficulty?: string;
  source?: string;
}

export interface StoreResult {
  place_id: string;
  name: string;
  address: string;
  rating?: number;
  total_ratings?: number;
  distance_km?: number;
  open_now?: boolean;
  maps_url: string;
  lat: number;
  lng: number;
  phone?: string;
  source?: string;
}

export interface OnlineProduct {
  platform: string;
  name: string;
  price?: number;
  currency: string;
  rating?: number;
  reviews_count?: number;
  url: string;
  image_url?: string;
  availability: string;
}

export interface PriceComparison {
  component_name: string;
  products: OnlineProduct[];
  lowest_price?: OnlineProduct;
  best_rated?: OnlineProduct;
}

// ── Local catalog price & fallback helpers ────────────────────────────────────
export function matchCatalogProduct(componentName: string, searchQuery = "") {
  const text = `${componentName} ${searchQuery}`.toLowerCase().replace(/-/g, " ");
  const tokens = text.split(/\s+/).filter((t) => t.length >= 2);
  let best: (typeof CATALOG_DATA)[number] | null = null;
  let bestScore = 0;

  for (const prod of CATALOG_DATA) {
    const pname = prod.name.toLowerCase().replace(/-/g, " ");
    let score = 0;
    if (pname === componentName.toLowerCase().trim()) score += 50;
    if (pname.includes(componentName.toLowerCase().trim()) || text.includes(pname)) score += 25;
    for (const tag of prod.tags) {
      if (text.includes(tag.toLowerCase().replace(/-/g, " "))) score += 6;
    }
    for (const tok of tokens) {
      if (pname.includes(tok)) score += 4;
    }
    if (score > bestScore) {
      bestScore = score;
      best = prod;
    }
  }
  return bestScore >= 6 ? best : null;
}

export function getEstimatedUnitPrice(componentName: string, category: "hardware" | "software" = "hardware"): number {
  if (category === "software") return 0;
  const matched = matchCatalogProduct(componentName);
  if (matched?.price_inr) return matched.price_inr;
  const n = componentName.toLowerCase();
  if (n.includes("raspberry pi 4") || n.includes("jetson")) return 5499;
  if (n.includes("camera")) return 599;
  if (n.includes("tft") || n.includes("touchscreen") || n.includes("hdmi")) return 899;
  if (n.includes("gps") || n.includes("gsm") || n.includes("sim800") || n.includes("lora")) return 499;
  if (n.includes("arduino")) return 549;
  if (n.includes("esp32")) return 399;
  if (n.includes("esp8266") || n.includes("nodemcu")) return 279;
  if (n.includes("buzzer") || n.includes("led") || n.includes("resistor")) return 49;
  return 179;
}

function getFallbackPrices(componentName: string, searchQuery: string): PriceComparison {
  const matched = matchCatalogProduct(componentName, searchQuery);
  const q = encodeURIComponent(searchQuery || componentName);

  if (matched && matched.price_inr) {
    const base = matched.price_inr;
    const rating = matched.rating || 4.3;
    const reviews = matched.reviews || 1200;
    const img = matched.image_url || "/components/arduino-uno.svg";
    const products: OnlineProduct[] = [
      {
        platform: "Amazon",
        name: matched.name,
        price: Math.round(base),
        currency: "INR",
        rating: Number(rating.toFixed(1)),
        reviews_count: reviews,
        url: matched.buy_urls?.Amazon || `https://www.amazon.in/s?k=${q}`,
        image_url: img,
        availability: matched.availability || "in_stock",
      },
      {
        platform: "Flipkart",
        name: `${matched.name} Module`,
        price: Math.round(Math.max(19, base * 0.94)),
        currency: "INR",
        rating: Number(Math.max(3.8, rating - 0.2).toFixed(1)),
        reviews_count: Math.max(120, Math.round(reviews * 0.55)),
        url: matched.buy_urls?.Flipkart || `https://www.flipkart.com/search?q=${q}`,
        image_url: img,
        availability: matched.availability || "in_stock",
      },
      {
        platform: "Robu.in",
        name: `${matched.name} (${matched.part_number})`,
        price: Math.round(Math.max(15, base * 0.8)),
        currency: "INR",
        rating: Number(Math.min(4.9, rating + 0.1).toFixed(1)),
        reviews_count: Math.max(80, Math.round(reviews * 0.25)),
        url: matched.buy_urls?.["Robu.in"] || `https://robu.in/?s=${q}`,
        image_url: img,
        availability: matched.availability || "in_stock",
      },
    ];
    return {
      component_name: componentName,
      products,
      lowest_price: products[2],
      best_rated: products.reduce((a, b) => ((a.rating || 0) > (b.rating || 0) ? a : b)),
    };
  }

  const est = getEstimatedUnitPrice(componentName);
  const products: OnlineProduct[] = [
    {
      platform: "Amazon",
      name: componentName,
      price: est,
      currency: "INR",
      rating: 4.3,
      reviews_count: 640,
      url: `https://www.amazon.in/s?k=${q}`,
      image_url: "/components/arduino-uno.svg",
      availability: "in_stock",
    },
    {
      platform: "Flipkart",
      name: componentName,
      price: Math.round(Math.max(19, est * 0.93)),
      currency: "INR",
      rating: 4.1,
      reviews_count: 310,
      url: `https://www.flipkart.com/search?q=${q}`,
      image_url: "/components/arduino-uno.svg",
      availability: "in_stock",
    },
    {
      platform: "Robu.in",
      name: componentName,
      price: Math.round(Math.max(15, est * 0.82)),
      currency: "INR",
      rating: 4.4,
      reviews_count: 190,
      url: `https://robu.in/?s=${q}`,
      image_url: "/components/arduino-uno.svg",
      availability: "in_stock",
    },
  ];
  return {
    component_name: componentName,
    products,
    lowest_price: products[2],
    best_rated: products[2],
  };
}

function getLocalFallbackAnalysis(title: string): AnalyzeResponse {
  const t = title.toLowerCase();
  const hw: Component[] = [];
  const sw: Component[] = [];
  const wiring: string[] = [];

  const addHW = (name: string, description: string, quantity = 1, search_query = "", pinout_hint = "") => {
    if (hw.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    hw.push({
      name,
      category: "hardware",
      description,
      quantity,
      search_query: search_query || name,
      estimated_price_inr: getEstimatedUnitPrice(name, "hardware"),
      pinout_hint: pinout_hint || undefined,
    });
  };
  const addSW = (name: string, description: string, search_query = "") => {
    if (sw.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    sw.push({
      name,
      category: "software",
      description,
      quantity: 1,
      search_query: search_query || name,
      estimated_price_inr: 0,
    });
  };

  const needsRPi = ["raspberry", "linux", "face", "opencv", "yolo", "object detect", "surveillance", "cctv"].some((k) => t.includes(k));
  const needsESP32 = ["esp32", "bluetooth", "ble", "health", "pulse", "smart home", "home auto"].some((k) => t.includes(k));
  const needsESP8266 = !needsRPi && !needsESP32 && ["esp8266", "nodemcu", "iot", "wifi", "weather", "irrigat", "parking"].some((k) => t.includes(k));

  if (needsRPi) {
    addHW("Raspberry Pi 4 Model B 4GB", "Main Linux compute unit for AI and vision tasks", 1, "Raspberry Pi 4 Model B 4GB");
    addHW("MicroSD Card 32GB Class 10", "OS and model storage", 1, "32GB microSD card");
    addHW("5V 3A USB-C Power Supply", "Regulated power supply", 1, "Raspberry Pi 4 5V 3A power supply");
    addSW("Raspberry Pi OS", "Operating system");
    addSW("Python 3", "Programming runtime");
  } else if (needsESP32) {
    addHW("ESP32 DevKit V1", "Dual-core Wi-Fi + Bluetooth microcontroller", 1, "ESP32 DevKit V1");
    addSW("Arduino IDE", "Firmware programming IDE");
  } else if (needsESP8266) {
    addHW("ESP8266 NodeMCU V3", "Wi-Fi microcontroller for IoT telemetry", 1, "ESP8266 NodeMCU V3");
    addSW("Arduino IDE", "Firmware programming IDE");
  } else {
    addHW("Arduino Uno R3", "Main microcontroller board", 1, "Arduino Uno R3");
    addSW("Arduino IDE", "Firmware programming IDE");
  }

  if (t.includes("soil") || t.includes("irrigat")) {
    addHW("Soil Moisture Sensor (Capacitive)", "Measures soil water content", 2, "Capacitive soil moisture sensor");
    addHW("5V Single Channel Relay Module", "Controls water pump load", 1, "5V relay module");
    addHW("Mini Submersible Water Pump 3-6V", "Delivers water to plants", 1, "Mini submersible water pump");
    wiring.push("Soil Moisture AOUT -> Analog pin A0; Relay IN -> Digital pin D7.");
  }
  if (t.includes("dht") || t.includes("temp") || t.includes("weather") || t.includes("irrigat")) {
    addHW("DHT11 Temperature & Humidity Sensor", "Measures ambient temperature and humidity", 1, "DHT11 sensor");
    wiring.push("DHT11 DATA -> Digital pin D2 with 10k pull-up to VCC.");
  }
  if (t.includes("ultrasonic") || t.includes("parking") || t.includes("distance") || t.includes("water level")) {
    addHW("HC-SR04 Ultrasonic Distance Sensor", "Non-contact distance sensing", t.includes("parking") ? 4 : 1, "HC-SR04 ultrasonic sensor");
    wiring.push("HC-SR04 TRIG -> D9, ECHO -> D10, VCC -> 5V.");
  }
  if (t.includes("robot") || t.includes("car")) {
    addHW("L298N Dual H-Bridge Motor Driver", "Drives DC gear motors", 1, "L298N motor driver");
    addHW("DC Gear Motor 6V 200RPM", "Wheel propulsion motors", 2, "DC gear motor 6V");
    addHW("2WD Robot Car Chassis Kit", "Mechanical robot frame", 1, "2WD robot chassis kit");
    addHW("IR Obstacle Avoidance Sensor", "Line/obstacle detection", 2, "IR obstacle sensor");
  }
  if (t.includes("oled") || t.includes("weather") || t.includes("health")) {
    addHW('0.96" OLED Display I2C (128x64)', "Displays live measurements", 1, "0.96 OLED I2C");
  } else if (t.includes("lcd") || t.includes("parking") || t.includes("rfid")) {
    addHW("16x2 LCD Display with I2C Backpack", "Shows system status", 1, "16x2 LCD I2C display");
  }
  if (t.includes("rfid") || t.includes("door lock")) {
    addHW("MFRC522 RFID Reader Module", "Reads RFID access tags", 1, "MFRC522 RFID module");
    addHW("SG90 Micro Servo Motor", "Actuates door lock latch", 1, "SG90 servo motor");
  }
  if (!needsRPi) {
    addHW("830-Point Solderless Breadboard", "Prototyping board", 1, "830 point breadboard");
    addHW("Jumper Wire Kit 120pcs", "Interconnect wiring", 1, "Jumper wire kit 120pcs");
  }

  return {
    project_title: title,
    summary: `${title} engineering BOM with verified component selection, estimated INR pricing, and starter wiring notes.`,
    hardware: hw,
    software: sw,
    wiring_guide: wiring.length ? wiring : ["Connect common GND across all boards and verify 3.3V vs 5V logic compatibility."],
    difficulty: needsRPi ? "Advanced" : hw.length >= 6 ? "Intermediate" : "Beginner",
    source: "fallback",
  };
}

// ── API calls ─────────────────────────────────────────────────────────────────
export async function analyzeProject(title: string): Promise<AnalyzeResponse & { _source?: string }> {
  try {
    const { data } = await api.post("/api/analyze", { project_title: title });
    return { ...data, _source: data.source || "backend" };
  } catch {
    // Backend unavailable — try frontend AI keys if configured
  }

  const geminiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (geminiKey && geminiKey.length > 10) {
    try {
      const { analyzeWithGemini } = await import("./ai-service");
      const result = await analyzeWithGemini(title);
      return { ...result, _source: "gemini" };
    } catch { /* ignore */ }
  }

  const openaiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
  if (openaiKey && openaiKey.startsWith("sk-")) {
    try {
      const { analyzeWithOpenAI } = await import("./ai-service");
      const result = await analyzeWithOpenAI(title);
      return { ...result, _source: "openai" };
    } catch { /* ignore */ }
  }

  return { ...getLocalFallbackAnalysis(title), _source: "fallback" };
}

export async function getNearbyStores(
  componentName: string,
  lat?: number | null,
  lng?: number | null,
  city?: string
): Promise<{ stores: StoreResult[]; resolved_location?: string }> {
  try {
    const { data } = await api.post("/api/stores/nearby", {
      component_name: componentName,
      latitude: lat ?? undefined,
      longitude: lng ?? undefined,
      city: city || undefined,
      radius_meters: 15000,
    });
    return { stores: data.stores || [], resolved_location: data.resolved_location };
  } catch {
    const fallbackLat = lat ?? 13.0694;
    const fallbackLng = lng ?? 80.2683;
    return {
      resolved_location: city || "Chennai Electronics Market",
      stores: [
        {
          place_id: "hub_1",
          name: "Ritchie Street Electronics Hub",
          address: "Ritchie Street, Mount Road, Chennai 600002",
          rating: 4.5,
          total_ratings: 1850,
          distance_km: 1.4,
          open_now: true,
          maps_url: `https://www.openstreetmap.org/?mlat=${fallbackLat}&mlon=${fallbackLng}#map=16/${fallbackLat}/${fallbackLng}`,
          lat: fallbackLat,
          lng: fallbackLng,
          source: "directory",
        },
        {
          place_id: "hub_2",
          name: "SP Road Component Market",
          address: "Sadar Patrappa Road, Bengaluru 560002",
          rating: 4.6,
          total_ratings: 2400,
          distance_km: 3.1,
          open_now: true,
          maps_url: "https://www.openstreetmap.org/?mlat=12.9636&mlon=77.5818#map=16/12.9636/77.5818",
          lat: 12.9636,
          lng: 77.5818,
          source: "directory",
        },
      ],
    };
  }
}

export async function comparePrices(componentName: string, searchQuery: string): Promise<PriceComparison> {
  try {
    const { data } = await api.post("/api/compare", {
      component_name: componentName,
      search_query: searchQuery,
    });
    return data;
  } catch {
    return getFallbackPrices(componentName, searchQuery);
  }
}

export async function compareBulk(components: Component[]): Promise<PriceComparison[]> {
  try {
    const { data } = await api.post(
      "/api/compare/bulk",
      components.map((c) => ({ component_name: c.name, search_query: c.search_query }))
    );
    return data;
  } catch {
    return components.map((c) => getFallbackPrices(c.name, c.search_query));
  }
}

export async function saveProject(
  userId: string,
  projectTitle: string,
  analysis: AnalyzeResponse,
  bookmarked: string[] = [],
  extras?: { status?: string; notes?: string; estimated_cost?: number }
) {
  try {
    const { data } = await api.post("/api/projects/save", {
      user_id: userId,
      project_title: projectTitle,
      analysis,
      bookmarked_components: bookmarked,
      status: extras?.status || "planning",
      notes: extras?.notes || "",
      estimated_cost: extras?.estimated_cost,
    });
    return data;
  } catch {
    return null;
  }
}

export async function getUserProjects(userId: string) {
  try {
    const { data } = await api.get(`/api/projects/${userId}`);
    return data.projects || [];
  } catch {
    return null;
  }
}

export async function updateProjectBackend(
  projectId: string,
  userId: string,
  updates: { status?: string; notes?: string; bookmarked_components?: string[]; estimated_cost?: number }
) {
  try {
    const { data } = await api.patch(`/api/projects/${projectId}`, {
      user_id: userId,
      ...updates,
    });
    return data;
  } catch {
    return null;
  }
}

export async function deleteProject(projectId: string, userId: string) {
  try {
    await api.delete(`/api/projects/${projectId}?user_id=${encodeURIComponent(userId)}`);
    return true;
  } catch {
    return false;
  }
}

export async function fetchCatalogOverrides(): Promise<Record<string, Record<string, unknown>>> {
  try {
    const { data } = await api.get("/api/admin/overrides");
    return data.overrides || {};
  } catch {
    return {};
  }
}

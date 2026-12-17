"use client";
import { useEffect, useState } from "react";
import { getNearbyStores, StoreResult } from "@/lib/api";
import {
  MapPin, Star, Navigation, ExternalLink, Loader2,
  AlertCircle, RefreshCw, Search, Phone, Compass,
} from "lucide-react";

interface Props {
  componentName?: string;
}

const QUICK_CITIES = ["Chennai", "Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune"];

export default function NearbyStoresPanel({ componentName }: Props) {
  const [stores, setStores] = useState<StoreResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [activeLocation, setActiveLocation] = useState<string>("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const searchByCoords = async (lat: number, lng: number, label = "Your GPS Location") => {
    setLoading(true);
    setError("");
    try {
      const res = await getNearbyStores(componentName || "electronics store", lat, lng);
      setStores(res.stores);
      setActiveLocation(res.resolved_location || label);
    } catch {
      setError("Could not load stores. Try entering your city name.");
    } finally {
      setLoading(false);
    }
  };

  const searchByCity = async (city: string) => {
    const clean = city.trim();
    if (!clean) return;
    setLoading(true);
    setError("");
    try {
      const res = await getNearbyStores(componentName || "electronics store", null, null, clean);
      setStores(res.stores);
      setActiveLocation(res.resolved_location || clean);
    } catch {
      setError("Could not locate stores for that city.");
    } finally {
      setLoading(false);
    }
  };

  const requestLocation = () => {
    if (!navigator.geolocation) {
      searchByCity("Chennai");
      return;
    }
    setLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setCoords({ lat: latitude, lng: longitude });
        searchByCoords(latitude, longitude);
      },
      () => {
        // Gracefully load major electronics market results instead of blocking the user
        searchByCity(cityInput || "Chennai");
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  useEffect(() => {
    requestLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchByCity(cityInput);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* City / Area Search Bar */}
      <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-4">
        <form onSubmit={handleCitySubmit} className="flex flex-col sm:flex-row gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="Enter city, area, or PIN code (e.g. Bengaluru, Ritchie Street, 600002)"
              className="w-full bg-gray-950 border border-gray-700 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !cityInput.trim()}
            className="bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-gray-950 font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-1.5"
          >
            <Search className="w-4 h-4" /> Find Stores
          </button>
          <button
            type="button"
            onClick={requestLocation}
            disabled={loading}
            className="bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 px-3.5 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-1.5"
            title="Use current GPS location"
          >
            <Compass className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline">Use GPS</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-gray-500 mr-1">Popular hubs:</span>
          {QUICK_CITIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCityInput(c);
                searchByCity(c);
              }}
              className="text-xs bg-gray-800 hover:bg-cyan-950 border border-gray-700 hover:border-cyan-700 text-gray-300 hover:text-cyan-300 px-2.5 py-1 rounded-full transition-colors"
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {activeLocation && !loading && (
        <div className="flex items-center justify-between text-xs px-1">
          <div className="flex items-center gap-2 text-emerald-400">
            <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span>Showing stores near: <strong className="text-white">{activeLocation}</strong></span>
          </div>
          {coords && (
            <button
              onClick={() => searchByCoords(coords.lat, coords.lng)}
              className="text-gray-400 hover:text-cyan-400 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Refresh GPS
            </button>
          )}
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center gap-3 py-10 text-gray-400">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
          <p className="text-sm">Searching real electronics & component stores...</p>
        </div>
      )}

      {error && !loading && (
        <div className="flex items-center gap-2 text-red-400 bg-red-950/30 border border-red-800/50 rounded-xl p-4 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
        </div>
      )}

      {!loading && stores.length === 0 && (
        <div className="text-center py-8 bg-gray-900/50 border border-gray-800 rounded-2xl">
          <p className="text-gray-400 text-sm mb-2">No stores found in this exact radius.</p>
          <p className="text-gray-500 text-xs">Try searching a broader city name like Chennai, Bengaluru, or Mumbai.</p>
        </div>
      )}

      {!loading && stores.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3">
          {stores.map((store) => (
            <div
              key={store.place_id}
              className="bg-gray-900 border border-gray-800 hover:border-cyan-800/60 rounded-2xl p-4 flex items-start gap-3 transition-all"
            >
              <div className="p-2.5 bg-cyan-950 border border-cyan-900/60 rounded-xl flex-shrink-0">
                <MapPin className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-white font-semibold text-sm truncate">{store.name}</h4>
                  {store.open_now !== undefined && store.open_now !== null ? (
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full flex-shrink-0 font-medium border ${
                        store.open_now
                          ? "bg-green-950 text-green-400 border-green-800/50"
                          : "bg-red-950 text-red-400 border-red-800/50"
                      }`}
                    >
                      {store.open_now ? "Open" : "Closed"}
                    </span>
                  ) : (
                    <span className="text-[11px] px-2 py-0.5 rounded-full flex-shrink-0 bg-gray-800 text-gray-400 border border-gray-700 capitalize">
                      {store.source || "Local"}
                    </span>
                  )}
                </div>

                <p className="text-gray-400 text-xs mt-1 line-clamp-2">{store.address}</p>

                <div className="flex items-center flex-wrap gap-3 mt-2.5">
                  {store.rating && (
                    <span className="flex items-center gap-1 text-yellow-400 text-xs font-medium">
                      <Star className="w-3 h-3 fill-yellow-400" />
                      {store.rating}
                      {store.total_ratings && (
                        <span className="text-gray-500 font-normal">({store.total_ratings})</span>
                      )}
                    </span>
                  )}
                  {store.distance_km !== undefined && store.distance_km !== null && (
                    <span className="flex items-center gap-1 text-gray-400 text-xs">
                      <Navigation className="w-3 h-3 text-cyan-400" /> {store.distance_km} km away
                    </span>
                  )}
                  {store.phone && (
                    <span className="flex items-center gap-1 text-gray-400 text-xs">
                      <Phone className="w-3 h-3" /> {store.phone}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex gap-2">
                  <a
                    href={store.maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs bg-gray-800 hover:bg-cyan-950 border border-gray-700 hover:border-cyan-700 text-cyan-400 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" /> View Map
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

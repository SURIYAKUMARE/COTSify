"use client";
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { Loader2, Cpu, ArrowRight, UserCheck, Lock } from "lucide-react";

export default function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, signInAsGuest } = useAuth();
  const [guestLoading, setGuestLoading] = useState(false);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4">
        <div className="flex items-center gap-2 text-2xl font-bold">
          <Cpu className="w-7 h-7 text-cyan-400" />
          <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
            COTsify
          </span>
        </div>
        <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
        <p className="text-gray-500 text-sm">Loading workspace...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-gray-900/70 border border-gray-800 rounded-2xl p-8 text-center shadow-2xl backdrop-blur-sm">
          <div className="w-14 h-14 rounded-2xl bg-cyan-950/80 border border-cyan-800/60 flex items-center justify-center mx-auto mb-5">
            <Lock className="w-6 h-6 text-cyan-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Sign in to access your workspace</h2>
          <p className="text-gray-400 text-sm mb-6 leading-relaxed">
            Save component lists, track project progress, and sync your Bill of Materials across sessions.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/auth/signin"
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold py-3 rounded-xl text-sm transition-all"
            >
              Sign In or Create Account
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              onClick={async () => {
                setGuestLoading(true);
                await signInAsGuest("Guest Builder");
                setGuestLoading(false);
              }}
              disabled={guestLoading}
              className="w-full flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-200 font-medium py-3 rounded-xl text-sm transition-all"
            >
              {guestLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4 text-cyan-400" />}
              Continue as Guest in 1 Click
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

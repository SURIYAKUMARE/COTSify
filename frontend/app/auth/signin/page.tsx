"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import {
  Loader2, Eye, EyeOff, ArrowRight, AlertCircle,
  Bookmark, TrendingUp, Cpu, Download, CheckCircle2, UserCheck,
} from "lucide-react";

const BENEFITS = [
  {
    icon: <Cpu className="w-5 h-5" />,
    title: "Instant BOM Extraction",
    desc: "Get itemized hardware, software, pinouts, and starter firmware in seconds.",
    color: "text-cyan-400",
    bg: "bg-cyan-950/40 border-cyan-800/40",
  },
  {
    icon: <TrendingUp className="w-5 h-5" />,
    title: "Verified Store Pricing",
    desc: "Compare real INR prices across Amazon.in, Flipkart, and Robu.in.",
    color: "text-blue-400",
    bg: "bg-blue-950/40 border-blue-800/40",
  },
  {
    icon: <Bookmark className="w-5 h-5" />,
    title: "Persistent Workspace",
    desc: "Save builds, edit component quantities, and track progress over time.",
    color: "text-emerald-400",
    bg: "bg-emerald-950/40 border-emerald-800/40",
  },
  {
    icon: <Download className="w-5 h-5" />,
    title: "Export Ready BOMs",
    desc: "Download clean CSV spreadsheets and build sheets for ordering.",
    color: "text-amber-400",
    bg: "bg-amber-950/40 border-amber-800/40",
  },
];

function AuthFormInner({ defaultMode = "signin" }: { defaultMode?: "signin" | "signup" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const { signIn, signUp, signInAsGuest, user, loading: authLoading } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">(defaultMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(nextPath);
    }
  }, [user, authLoading, router, nextPath]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    const res =
      mode === "signin"
        ? await signIn(email, password)
        : await signUp(email, password, fullName);

    if (res.error) {
      setError(res.error);
      setSubmitting(false);
    } else {
      router.replace(nextPath);
    }
  };

  const handleGuest = async () => {
    setError("");
    setGuestLoading(true);
    await signInAsGuest("Guest Builder");
    router.replace(nextPath);
  };

  if (authLoading) return null;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-5xl grid lg:grid-cols-2 gap-10 items-center">
        {/* Left: Simple Auth Card */}
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-7">
            <Link href="/" className="inline-flex flex-col items-center gap-2 mb-2">
              <img
                src="/cotsify-logo.svg"
                alt="COTsify"
                className="w-16 h-16 drop-shadow-[0_0_20px_rgba(6,182,212,0.4)]"
              />
              <span className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                COTsify
              </span>
            </Link>
            <p className="text-gray-400 text-sm">
              {mode === "signin"
                ? "Sign in to your engineering workspace"
                : "Create a free account in seconds"}
            </p>
          </div>

          <div className="bg-gray-900/75 border border-gray-800 rounded-2xl p-7 shadow-2xl backdrop-blur-md flex flex-col gap-5">
            {/* Simple Sign In / Sign Up Switcher */}
            <div className="grid grid-cols-2 bg-gray-950/70 border border-gray-800 rounded-xl p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError("");
                }}
                className={`py-2 rounded-lg text-sm font-medium transition-all ${
                  mode === "signin"
                    ? "bg-cyan-500 text-gray-950 font-semibold shadow-sm"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
                className={`py-2 rounded-lg text-sm font-medium transition-all ${
                  mode === "signup"
                    ? "bg-cyan-500 text-gray-950 font-semibold shadow-sm"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="bg-red-950/50 border border-red-800/70 text-red-300 text-sm rounded-xl px-4 py-3 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {mode === "signup" && (
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    placeholder="e.g. Aarav Sharma"
                    className="w-full bg-gray-950/70 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full bg-gray-950/70 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-cyan-500 transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-gray-400">
                    Password
                  </label>
                  {mode === "signin" && (
                    <Link
                      href="/auth/forgot-password"
                      className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    placeholder={mode === "signup" ? "Min. 6 characters" : "Enter your password"}
                    className="w-full bg-gray-950/70 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-cyan-500 transition-colors pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || guestLoading}
                className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                {mode === "signin" ? "Sign In" : "Create Account"}
              </button>
            </form>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-800" />
              <span className="text-gray-500 text-xs">or start right away</span>
              <div className="flex-1 h-px bg-gray-800" />
            </div>

            <button
              type="button"
              onClick={handleGuest}
              disabled={submitting || guestLoading}
              className="w-full flex items-center justify-center gap-2 bg-gray-800/80 hover:bg-gray-800 border border-gray-700 hover:border-cyan-700 text-gray-200 font-medium py-2.5 rounded-xl text-sm transition-all"
            >
              {guestLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
              ) : (
                <UserCheck className="w-4 h-4 text-cyan-400" />
              )}
              Continue as Guest
            </button>
          </div>
        </div>

        {/* Right: Highlights */}
        <div className="hidden lg:flex flex-col gap-5">
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-7 backdrop-blur-sm">
            <h3 className="text-white font-bold text-lg mb-2 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-cyan-400" />
              Built for Real Hardware Projects
            </h3>
            <p className="text-gray-400 text-sm mb-6 leading-relaxed">
              Source every microcontroller, sensor, actuator, and library with accurate Indian pricing and real local electronics store discovery.
            </p>
            <div className="flex flex-col gap-3">
              {BENEFITS.map((b) => (
                <div
                  key={b.title}
                  className={`flex items-start gap-3.5 p-3.5 rounded-xl border ${b.bg} transition-all hover:-translate-y-0.5`}
                >
                  <div className={`mt-0.5 flex-shrink-0 ${b.color}`}>{b.icon}</div>
                  <div>
                    <p className="text-white font-semibold text-sm">{b.title}</p>
                    <p className="text-gray-400 text-xs mt-0.5 leading-relaxed">{b.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
        </div>
      }
    >
      <AuthFormInner defaultMode="signin" />
    </Suspense>
  );
}

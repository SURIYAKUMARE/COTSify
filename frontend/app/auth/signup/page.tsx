"use client";
import { Suspense, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import {
  Loader2, Eye, EyeOff, ArrowRight, AlertCircle, Users, Package, Globe, CheckCircle2, UserCheck,
} from "lucide-react";

const STATS = [
  { icon: <Users className="w-5 h-5" />, value: "88+", label: "Catalog Parts", color: "text-cyan-400", bg: "bg-cyan-950/40 border-cyan-800/40" },
  { icon: <Package className="w-5 h-5" />, value: "20+", label: "Templates", color: "text-blue-400", bg: "bg-blue-950/40 border-blue-800/40" },
  { icon: <Globe className="w-5 h-5" />, value: "Live", label: "Store Finder", color: "text-emerald-400", bg: "bg-emerald-950/40 border-emerald-800/40" },
];

function SignUpInner() {
  const router = useRouter();
  const { signUp, signInAsGuest, user, loading: authLoading } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) router.replace("/dashboard");
  }, [user, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await signUp(email, password, fullName);
    if (res.error) {
      setError(res.error);
      setSubmitting(false);
    } else {
      router.replace("/dashboard");
    }
  };

  if (authLoading) return null;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-5xl grid lg:grid-cols-2 gap-10 items-center">
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-7">
            <Link href="/" className="inline-flex flex-col items-center gap-2 mb-2">
              <img src="/cotsify-logo.svg" alt="COTsify" className="w-16 h-16 drop-shadow-[0_0_20px_rgba(6,182,212,0.4)]" />
              <span className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">COTsify</span>
            </Link>
            <p className="text-gray-400 text-sm">Create your free engineering account</p>
          </div>

          <div className="bg-gray-900/75 border border-gray-800 rounded-2xl p-7 shadow-2xl backdrop-blur-md flex flex-col gap-5">
            {error && (
              <div className="bg-red-950/50 border border-red-800/70 text-red-300 text-sm rounded-xl px-4 py-3 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  placeholder="e.g. Priya Nair"
                  className="w-full bg-gray-950/70 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-cyan-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Email Address</label>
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
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Min. 6 characters"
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
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                Create Account
              </button>
            </form>

            <button
              type="button"
              onClick={async () => {
                setGuestLoading(true);
                await signInAsGuest("Guest Builder");
                router.replace("/dashboard");
              }}
              disabled={submitting || guestLoading}
              className="w-full flex items-center justify-center gap-2 bg-gray-800/80 hover:bg-gray-800 border border-gray-700 hover:border-cyan-700 text-gray-200 font-medium py-2.5 rounded-xl text-sm transition-all"
            >
              {guestLoading ? <Loader2 className="w-4 h-4 animate-spin text-cyan-400" /> : <UserCheck className="w-4 h-4 text-cyan-400" />}
              Continue as Guest
            </button>

            <p className="text-center text-gray-400 text-sm">
              Already have an account?{" "}
              <Link href="/auth/signin" className="text-cyan-400 hover:text-cyan-300 font-medium">
                Sign in
              </Link>
            </p>
          </div>
        </div>

        <div className="hidden lg:flex flex-col gap-5">
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-7 backdrop-blur-sm">
            <h3 className="text-white font-bold text-lg mb-2 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-cyan-400" />
              Start Building Smarter
            </h3>
            <p className="text-gray-400 text-sm mb-5 leading-relaxed">
              Plan projects, verify pinouts, compare vendor prices, and locate real electronics shops nearby.
            </p>
            <div className="grid grid-cols-3 gap-3">
              {STATS.map((s) => (
                <div key={s.label} className={`flex flex-col items-center p-4 rounded-xl border ${s.bg} text-center`}>
                  <div className={`mb-1.5 ${s.color}`}>{s.icon}</div>
                  <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
                  <div className="text-gray-500 text-xs mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="w-6 h-6 text-cyan-400 animate-spin" /></div>}>
      <SignUpInner />
    </Suspense>
  );
}

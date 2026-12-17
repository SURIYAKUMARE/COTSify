"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import {
  Search, LayoutDashboard, User, LogOut, BookOpen,
  Compass, Globe, Menu, X, ChevronRight, Keyboard, GitCompare,
  GraduationCap, Shield, Users, ChevronDown,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import KeyboardShortcutsModal from "@/components/KeyboardShortcutsModal";

const NAV_LINKS = [
  { href: "/search", icon: <Search className="w-4 h-4" />, label: "Analyze" },
  { href: "/explore", icon: <Compass className="w-4 h-4" />, label: "Explore" },
  { href: "/catalog", icon: <BookOpen className="w-4 h-4" />, label: "Catalog" },
  { href: "/compare", icon: <GitCompare className="w-4 h-4" />, label: "Compare" },
  { href: "/gsearch", icon: <Globe className="w-4 h-4" />, label: "Market" },
  { href: "/learn", icon: <GraduationCap className="w-4 h-4" />, label: "Learn" },
  { href: "/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, label: "Workspace" },
] as const;

export default function Navbar() {
  const path = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showShortcut, setShowShortcut] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const gPressedRef = useRef<number>(0);

  useEffect(() => {
    const syncAdmin = () => setIsAdmin(localStorage.getItem("cotsify_admin_session") === "1");
    syncAdmin();
    window.addEventListener("storage", syncAdmin);
    return () => window.removeEventListener("storage", syncAdmin);
  }, [path]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const active = (href: string) =>
    path.startsWith(href)
      ? "text-cyan-400 bg-cyan-950/50 border border-cyan-800/50"
      : "text-gray-400 hover:text-white hover:bg-gray-800/60 border border-transparent";

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const isInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        router.push("/search");
        setShowShortcut(true);
        setTimeout(() => setShowShortcut(false), 1500);
        return;
      }

      if (isInput) return;

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (e.key === "Escape") {
        setMobileOpen(false);
        setShortcutsOpen(false);
        setMenuOpen(false);
        return;
      }

      const now = Date.now();
      if (e.key.toLowerCase() === "g") {
        gPressedRef.current = now;
        return;
      }
      if (now - gPressedRef.current < 1000) {
        const k = e.key.toLowerCase();
        const routeMap: Record<string, string> = {
          d: "/dashboard",
          e: "/explore",
          c: "/catalog",
          l: "/learn",
          p: "/compare",
        };
        if (routeMap[k]) {
          e.preventDefault();
          gPressedRef.current = 0;
          router.push(routeMap[k]);
        }
      }
    },
    [router]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [path]);

  const displayName = user?.full_name || user?.email?.split("@")[0] || "User";

  return (
    <>
      <nav className="sticky top-0 z-50 bg-gray-950/90 backdrop-blur-md border-b border-gray-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 font-bold text-xl flex-shrink-0 group">
            <img
              src="/cotsify-logo.svg"
              alt="COTsify"
              className="w-8 h-8 group-hover:scale-105 transition-transform"
            />
            <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent tracking-tight">
              COTsify
            </span>
          </Link>

          {/* Desktop nav links */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-xl transition-all ${active(
                  link.href
                )}`}
                title={link.label}
              >
                {link.icon}
                <span className="hidden lg:inline font-medium">{link.label}</span>
              </Link>
            ))}
          </div>

          {/* Desktop right controls */}
          <div className="hidden md:flex items-center gap-2">
            <button
              onClick={() => router.push("/search")}
              className="hidden xl:flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 bg-gray-900 border border-gray-800 hover:border-gray-700 px-2.5 py-1.5 rounded-lg transition-colors"
              title="Go to Analyze (Ctrl+K)"
            >
              <Keyboard className="w-3 h-3" />
              <span>Ctrl+K</span>
            </button>

            <button
              onClick={() => setShortcutsOpen(true)}
              className="hidden lg:flex items-center justify-center w-8 h-8 text-gray-400 hover:text-white bg-gray-900 border border-gray-800 hover:border-gray-700 rounded-lg transition-colors"
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
            >
              <span className="text-xs font-bold">?</span>
            </button>

            <ThemeToggle />

            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex items-center gap-2 text-sm text-gray-200 bg-gray-900 hover:bg-gray-800 border border-gray-700/80 pl-2 pr-3 py-1.5 rounded-full transition-colors"
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-gray-950 text-xs font-bold">
                    {displayName[0].toUpperCase()}
                  </div>
                  <span className="max-w-[100px] truncate text-xs font-medium">{displayName}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-gray-950 border border-gray-800 rounded-2xl shadow-2xl py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-gray-800">
                      <p className="text-white text-sm font-semibold truncate">{displayName}</p>
                      <p className="text-gray-500 text-xs truncate">{user.email}</p>
                    </div>
                    <div className="py-1">
                      <Link
                        href="/profile"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-300 hover:text-white hover:bg-gray-800/60 transition-colors"
                      >
                        <User className="w-4 h-4 text-cyan-400" /> Profile & Badges
                      </Link>
                      <Link
                        href="/dashboard"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-300 hover:text-white hover:bg-gray-800/60 transition-colors"
                      >
                        <LayoutDashboard className="w-4 h-4 text-blue-400" /> Saved Projects
                      </Link>
                      <Link
                        href="/team"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-300 hover:text-white hover:bg-gray-800/60 transition-colors"
                      >
                        <Users className="w-4 h-4 text-purple-400" /> Team
                      </Link>
                      {isAdmin && (
                        <Link
                          href="/admin"
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-red-400 hover:bg-red-950/30 transition-colors"
                        >
                          <Shield className="w-4 h-4" /> Admin Console
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-gray-800 pt-1">
                      <button
                        onClick={signOut}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-400 hover:bg-red-950/30 transition-colors"
                      >
                        <LogOut className="w-4 h-4" /> Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/auth/signin"
                className="text-sm bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold px-4 py-1.5 rounded-full transition-all shadow-md shadow-cyan-500/20"
              >
                Sign in
              </Link>
            )}
          </div>

          {/* Mobile controls */}
          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle />
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Cmd+K toast */}
        {showShortcut && (
          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 bg-cyan-500 text-gray-950 text-xs font-semibold px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 z-50">
            <Keyboard className="w-3.5 h-3.5" />
            <span>Navigating to Search</span>
          </div>
        )}
      </nav>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute top-0 right-0 h-full w-72 bg-gray-950 border-l border-gray-800 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
              <div className="flex items-center gap-2">
                <img src="/cotsify-logo.svg" alt="COTsify" className="w-7 h-7" />
                <span className="font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                  COTsify
                </span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="text-gray-500 hover:text-white p-1.5 hover:bg-gray-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {user && (
              <div className="px-5 py-4 border-b border-gray-800 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-gray-950 font-bold">
                  {displayName[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-white font-medium text-sm truncate">{displayName}</p>
                  <p className="text-gray-500 text-xs truncate">{user.email}</p>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto py-3 px-3">
              {[
                ...NAV_LINKS,
                { href: "/profile", icon: <User className="w-4 h-4" />, label: "Profile" },
                { href: "/team", icon: <Users className="w-4 h-4" />, label: "Team" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl mb-1 transition-colors ${
                    path.startsWith(link.href)
                      ? "bg-cyan-950/60 text-cyan-400 border border-cyan-800/50"
                      : "text-gray-400 hover:text-white hover:bg-gray-800"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {link.icon}
                    <span className="font-medium text-sm">{link.label}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 opacity-50" />
                </Link>
              ))}
            </div>

            <div className="px-5 py-4 border-t border-gray-800">
              {user ? (
                <button
                  onClick={signOut}
                  className="w-full flex items-center justify-center gap-2 text-sm text-red-400 hover:text-red-300 bg-red-950/30 border border-red-900/50 py-2.5 rounded-xl transition-colors"
                >
                  <LogOut className="w-4 h-4" /> Sign out
                </button>
              ) : (
                <Link
                  href="/auth/signin"
                  className="w-full flex items-center justify-center bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold py-2.5 rounded-xl text-sm"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </>
  );
}

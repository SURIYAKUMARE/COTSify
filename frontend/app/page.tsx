"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Cpu, Search, MapPin, BarChart3, Zap, ArrowRight,
  BookOpen, Bot, Star, Users, Package, TrendingUp,
  Compass, ChevronRight, Play, CheckCircle2, Globe, Layers,
  PenLine, ShieldCheck, Wrench,
} from "lucide-react";

const FEATURES = [
  {
    icon: <Cpu className="w-6 h-6" />,
    title: "Automated BOM Extraction",
    desc: "Describe any embedded, IoT, or robotics project and get an itemized hardware, software, and pinout list instantly.",
    color: "from-cyan-500 to-blue-600",
    detail: "88+ catalog components mapped",
  },
  {
    icon: <MapPin className="w-6 h-6" />,
    title: "Real Store Locator",
    desc: "Find real electronics and component shops in your city using live GPS or city search powered by OpenStreetMap.",
    color: "from-blue-500 to-indigo-600",
    detail: "City search & live GPS",
  },
  {
    icon: <BarChart3 className="w-6 h-6" />,
    title: "Multi-Store Price Compare",
    desc: "Compare verified Indian pricing across Amazon.in, Flipkart, and Robu.in to minimize your build budget.",
    color: "from-emerald-500 to-teal-600",
    detail: "INR budget breakdown & CSV export",
  },
  {
    icon: <Bot className="w-6 h-6" />,
    title: "Engineering Chat Assistant",
    desc: "Ask about pin wiring, microcontroller trade-offs, voltage compatibility, and component pricing anytime.",
    color: "from-violet-500 to-purple-600",
    detail: "Tables, code blocks & pinouts",
  },
  {
    icon: <BookOpen className="w-6 h-6" />,
    title: "Interactive Spec Catalog",
    desc: "Filter 88 verified modules, sensors, actuators, and tools, then compare up to 3 parts side-by-side.",
    color: "from-amber-500 to-orange-600",
    detail: "Side-by-side spec matrix",
  },
  {
    icon: <Compass className="w-6 h-6" />,
    title: "Curated Project Templates",
    desc: "Browse 20 tested student and maker blueprints with realistic cost estimates, difficulty tags, and learning paths.",
    color: "from-rose-500 to-pink-600",
    detail: "IoT, Robotics, AI/ML & Security",
  },
];

const STATS = [
  { value: "88+", label: "Verified Parts", icon: <Package className="w-5 h-5" /> },
  { value: "20+", label: "Project Blueprints", icon: <Layers className="w-5 h-5" /> },
  { value: "3+", label: "Vendor Platforms", icon: <TrendingUp className="w-5 h-5" /> },
  { value: "100%", label: "Instant Export", icon: <Zap className="w-5 h-5" /> },
];

const EXAMPLES = [
  "Smart Irrigation System using IoT",
  "Line Following Robot",
  "Home Automation with ESP32",
  "Face Recognition Attendance System",
  "Smart Parking System",
  "Weather Monitoring Station",
];

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: <PenLine className="w-6 h-6 text-cyan-400" />,
    title: "Describe your project",
    desc: "Enter any build idea — from a soil moisture controller to an autonomous line follower.",
  },
  {
    step: "02",
    icon: <Cpu className="w-6 h-6 text-blue-400" />,
    title: "Generate full BOM",
    desc: "Get required microcontrollers, sensors, power supplies, software tools, wiring, and starter code.",
  },
  {
    step: "03",
    icon: <BarChart3 className="w-6 h-6 text-emerald-400" />,
    title: "Compare & customize",
    desc: "Adjust quantities, add custom parts, and compare prices across Amazon, Flipkart, and Robu.in.",
  },
  {
    step: "04",
    icon: <MapPin className="w-6 h-6 text-amber-400" />,
    title: "Source & build",
    desc: "Locate nearby electronics markets or export a clean CSV Bill of Materials to start building.",
  },
];

const TESTIMONIALS = [
  {
    name: "SURIYAKUMAR E",
    role: "AIML Department",
    text: "COTsify cut our lab prototyping prep time dramatically. We got the exact sensor list and wiring pins in seconds.",
    avatar: "S",
  },
  {
    name: "JEFFREYNICKALAS M",
    role: "AIML Department",
    text: "Comparing prices between Amazon and Robu.in saved nearly 35% on our capstone robotics hardware.",
    avatar: "J",
  },
  {
    name: "JOVITA D",
    role: "AIML Department",
    text: "Having voltage compatibility hints, starter firmware, and CSV BOM export in one place makes planning effortless.",
    avatar: "J",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [heroInput, setHeroInput] = useState("");
  const [typingIdx, setTypingIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [typedPlaceholder, setTypedPlaceholder] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = EXAMPLES[typingIdx];
    const timeout = setTimeout(() => {
      if (!deleting) {
        if (charIdx < current.length) {
          setTypedPlaceholder(current.slice(0, charIdx + 1));
          setCharIdx((c) => c + 1);
        } else {
          setTimeout(() => setDeleting(true), 1800);
        }
      } else {
        if (charIdx > 0) {
          setTypedPlaceholder(current.slice(0, charIdx - 1));
          setCharIdx((c) => c - 1);
        } else {
          setDeleting(false);
          setTypingIdx((i) => (i + 1) % EXAMPLES.length);
        }
      }
    }, deleting ? 30 : 55);
    return () => clearTimeout(timeout);
  }, [charIdx, deleting, typingIdx]);

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = heroInput.trim() || typedPlaceholder || EXAMPLES[0];
    router.push(`/search?q=${encodeURIComponent(target)}`);
  };

  return (
    <div className="flex flex-col">
      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section className="relative min-h-[86vh] flex items-center justify-center overflow-hidden px-4 py-16">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_50%_-10%,rgba(6,182,212,0.18),transparent)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_40%_at_85%_85%,rgba(59,130,246,0.12),transparent)]" />
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(6,182,212,1) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,1) 1px, transparent 1px)",
              backgroundSize: "56px 56px",
            }}
          />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-cyan-950/60 border border-cyan-800/60 text-cyan-400 text-xs font-medium px-4 py-2 rounded-full mb-7 backdrop-blur-sm">
            <ShieldCheck className="w-3.5 h-3.5" />
            Smart Electronics Sourcing & Bill of Materials Platform
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight mb-6 leading-[1.1]">
            <span className="text-white">Design faster,</span>
            <br />
            <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent">
              source smarter
            </span>
          </h1>

          <p className="text-gray-400 text-base sm:text-xl max-w-2xl mx-auto mb-9 leading-relaxed">
            Type any hardware or IoT project idea. COTsify generates a complete Bill of Materials, compares real vendor prices, maps pin wiring, and finds electronics stores near you.
          </p>

          {/* Interactive Hero Search Input */}
          <form onSubmit={handleHeroSubmit} className="max-w-2xl mx-auto mb-8">
            <div className="bg-gray-900/90 border border-gray-700 focus-within:border-cyan-500 rounded-2xl p-2 flex items-center gap-2 backdrop-blur-md shadow-2xl shadow-cyan-950/30 transition-colors">
              <Search className="w-5 h-5 text-gray-500 ml-3 flex-shrink-0" />
              <input
                type="text"
                value={heroInput}
                onChange={(e) => setHeroInput(e.target.value)}
                placeholder={`Try "${typedPlaceholder}"`}
                aria-label="Enter project title"
                className="flex-1 bg-transparent text-white placeholder-gray-500 text-sm sm:text-base px-2 py-2.5 focus:outline-none min-w-0"
              />
              <button
                type="submit"
                className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-all flex items-center gap-1.5 flex-shrink-0 shadow-lg shadow-cyan-500/20"
              >
                Analyze
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="flex flex-col sm:flex-row gap-3.5 justify-center mb-14">
            <Link
              href="/explore"
              className="inline-flex items-center justify-center gap-2 bg-gray-900/80 hover:bg-gray-800 text-white px-7 py-3.5 rounded-full transition-all border border-gray-700 hover:border-cyan-600 text-sm font-medium backdrop-blur-sm"
            >
              <Compass className="w-4 h-4 text-cyan-400" /> Explore 20 Project Templates
            </Link>
            <Link
              href="/catalog"
              className="inline-flex items-center justify-center gap-2 bg-gray-900/80 hover:bg-gray-800 text-white px-7 py-3.5 rounded-full transition-all border border-gray-700 hover:border-blue-600 text-sm font-medium backdrop-blur-sm"
            >
              <BookOpen className="w-4 h-4 text-blue-400" /> Browse 88+ Components
            </Link>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {STATS.map((s) => (
              <div
                key={s.label}
                className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4 text-center backdrop-blur-sm hover:border-cyan-800/50 transition-colors"
              >
                <div className="flex justify-center mb-2 text-cyan-400">{s.icon}</div>
                <div className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                  {s.value}
                </div>
                <div className="text-gray-500 text-xs mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────────────────── */}
      <section className="px-4 py-20 relative z-10 border-t border-gray-900/80">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 bg-blue-950/60 border border-blue-800/50 text-blue-400 text-xs px-4 py-1.5 rounded-full mb-4">
              <Play className="w-3 h-3" /> Workflow
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              From idea to ready-to-order BOM
            </h2>
            <p className="text-gray-400 max-w-xl mx-auto text-sm sm:text-base">
              Built for engineering students, robotics teams, and hardware makers.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="bg-gray-900/65 border border-gray-800 hover:border-cyan-800/60 rounded-2xl p-6 text-center transition-all hover:-translate-y-1 group"
              >
                <div className="w-12 h-12 rounded-2xl bg-gray-950 border border-gray-800 flex items-center justify-center mx-auto mb-4 group-hover:scale-105 transition-transform">
                  {item.icon}
                </div>
                <div className="text-xs font-bold text-cyan-500 tracking-widest mb-2">
                  STEP {item.step}
                </div>
                <h3 className="text-white font-semibold mb-2 group-hover:text-cyan-300 transition-colors">
                  {item.title}
                </h3>
                <p className="text-gray-400 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ──────────────────────────────────────────────────────── */}
      <section className="px-4 py-20 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 bg-cyan-950/60 border border-cyan-800/50 text-cyan-400 text-xs px-4 py-1.5 rounded-full mb-4">
              <Wrench className="w-3 h-3" /> Capabilities
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              Everything you need to plan & source
            </h2>
            <p className="text-gray-400 max-w-xl mx-auto text-sm sm:text-base">
              No dead ends — every analysis includes live editable BOMs, pinouts, pricing, and store lookup.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="group bg-gray-900/65 border border-gray-800 hover:border-gray-600 rounded-2xl p-6 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20"
              >
                <div
                  className={`p-3 bg-gradient-to-br ${f.color} rounded-2xl w-fit mb-5 shadow-lg group-hover:scale-105 transition-transform`}
                >
                  <div className="text-white">{f.icon}</div>
                </div>
                <h3 className="text-white font-bold text-lg mb-2 group-hover:text-cyan-300 transition-colors">
                  {f.title}
                </h3>
                <p className="text-gray-400 text-sm leading-relaxed mb-4">{f.desc}</p>
                <div className="flex items-center gap-1.5 text-xs text-gray-500">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />
                  {f.detail}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── EXAMPLE PROJECTS ──────────────────────────────────────────────── */}
      <section className="px-4 py-16 relative z-10">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-white mb-2">Popular Starter Builds</h2>
          <p className="text-gray-500 text-sm mb-7">
            Click any project to generate its full Bill of Materials and wiring guide
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            {EXAMPLES.map((ex) => (
              <Link
                key={ex}
                href={`/search?q=${encodeURIComponent(ex)}`}
                className="group flex items-center gap-2 bg-gray-900/70 hover:bg-gray-800 border border-gray-800 hover:border-cyan-700 text-gray-300 hover:text-cyan-300 px-4 py-2.5 rounded-full transition-all text-sm"
              >
                {ex}
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ──────────────────────────────────────────────────── */}
      <section className="px-4 py-20 relative z-10">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 bg-amber-950/60 border border-amber-800/50 text-amber-400 text-xs px-4 py-1.5 rounded-full mb-4">
              <Users className="w-3 h-3" /> Community Feedback
            </div>
            <h2 className="text-3xl font-bold text-white mb-3">Built for students & makers</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all"
              >
                <div className="flex items-center gap-1 mb-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className="w-4 h-4 text-amber-400 fill-amber-400" />
                  ))}
                </div>
                <p className="text-gray-300 text-sm leading-relaxed mb-5 italic">
                  &ldquo;{t.text}&rdquo;
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-gray-950 font-bold text-sm">
                    {t.avatar}
                  </div>
                  <div>
                    <p className="text-white text-sm font-semibold">{t.name}</p>
                    <p className="text-gray-500 text-xs">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────────── */}
      <section className="px-4 py-20 text-center relative z-10">
        <div className="max-w-2xl mx-auto bg-gradient-to-br from-cyan-950/50 via-gray-900/80 to-blue-950/50 border border-cyan-800/40 rounded-3xl p-10">
          <div className="w-14 h-14 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg shadow-cyan-500/25">
            <Globe className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-3">Ready to build?</h2>
          <p className="text-gray-400 text-base mb-8">
            Start analyzing your project right away — no sign-up barrier required.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/search"
              className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold px-8 py-3.5 rounded-full transition-all shadow-lg shadow-cyan-500/25"
            >
              Start Analyzing <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/auth/signin"
              className="inline-flex items-center justify-center gap-2 bg-gray-900 hover:bg-gray-800 text-white px-8 py-3.5 rounded-full transition-all border border-gray-700 hover:border-cyan-700"
            >
              Sign In / Save Projects
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-gray-900 px-4 py-10">
        <div className="max-w-6xl mx-auto">
          <div className="grid sm:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 font-bold text-lg mb-3">
                <Cpu className="w-5 h-5 text-cyan-400" />
                <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                  COTsify
                </span>
              </div>
              <p className="text-gray-500 text-sm leading-relaxed">
                Smart component sourcing & engineering BOM toolkit.
              </p>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-3">Tools</h4>
              <div className="flex flex-col gap-2 text-sm text-gray-500">
                <Link href="/search" className="hover:text-cyan-400 transition-colors">Project Analyzer</Link>
                <Link href="/gsearch" className="hover:text-cyan-400 transition-colors">Market Search</Link>
                <Link href="/compare" className="hover:text-cyan-400 transition-colors">Spec Compare</Link>
                <Link href="/learn" className="hover:text-cyan-400 transition-colors">Learning Hub</Link>
              </div>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-3">Browse</h4>
              <div className="flex flex-col gap-2 text-sm text-gray-500">
                <Link href="/explore" className="hover:text-cyan-400 transition-colors">Templates</Link>
                <Link href="/catalog" className="hover:text-cyan-400 transition-colors">Catalog</Link>
                <Link href="/dashboard" className="hover:text-cyan-400 transition-colors">Workspace</Link>
                <Link href="/team" className="hover:text-cyan-400 transition-colors">Team</Link>
              </div>
            </div>
            <div>
              <h4 className="text-white font-semibold text-sm mb-3">Platform</h4>
              <div className="flex flex-col gap-2 text-sm text-gray-500">
                <span>Next.js & Tailwind CSS</span>
                <span>FastAPI + SQLite</span>
                <span>OpenStreetMap Store Locator</span>
                <span>88-Component Catalog</span>
              </div>
            </div>
          </div>
          <div className="border-t border-gray-900 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-gray-600 text-sm">COTsify Engineering Sourcing Platform</p>
            <p className="text-gray-600 text-sm">
              Team: SURIYAKUMAR E · JEFFREYNICKALAS M · JOVITA D · PREDEEP KV
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

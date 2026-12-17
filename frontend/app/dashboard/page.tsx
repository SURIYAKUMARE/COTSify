"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RouteGuard from "@/components/RouteGuard";
import Navbar from "@/components/Navbar";
import StatCard from "@/components/StatCard";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/Toast";
import {
  getEstimatedUnitPrice,
  getUserProjects,
  updateProjectBackend,
  deleteProject,
  saveProject as saveProjectBackend,
} from "@/lib/api";
import {
  getProjects,
  saveProjectLocal,
  deleteProjectLocal,
  updateProjectLocal,
  exportProjectBOM,
  SavedProject,
} from "@/lib/local-storage";
import {
  Layers,
  CheckCircle2,
  Clock,
  Cpu,
  Code2,
  Bookmark,
  IndianRupee,
  Search,
  Trash2,
  Download,
  FileSpreadsheet,
  ExternalLink,
  Edit3,
  Save,
  X,
  RefreshCw,
  Plus,
  Wrench,
  Users,
  FolderOpen,
} from "lucide-react";

type StatusFilter = "all" | "planning" | "in_progress" | "completed";
type ProjectStatus = NonNullable<SavedProject["status"]>;

const STATUS_META: Record<
  ProjectStatus,
  { label: string; badgeClass: string }
> = {
  planning: {
    label: "Planning",
    badgeClass: "bg-blue-950/70 text-blue-400 border-blue-800/60",
  },
  in_progress: {
    label: "In Progress",
    badgeClass: "bg-amber-950/70 text-amber-400 border-amber-800/60",
  },
  completed: {
    label: "Completed",
    badgeClass: "bg-emerald-950/70 text-emerald-400 border-emerald-800/60",
  },
};

function computeProjectCost(project: SavedProject & { estimated_cost?: number }): number {
  if (typeof project.estimated_cost === "number" && project.estimated_cost > 0) {
    return Math.round(project.estimated_cost);
  }
  const hw = project.analysis?.hardware || [];
  return hw.reduce((sum, item) => {
    const unit = item.estimated_price_inr ?? getEstimatedUnitPrice(item.name, "hardware");
    return sum + unit * (item.quantity || 1);
  }, 0);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportProjectTXT(project: SavedProject) {
  const slug = project.project_title.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  downloadFile(`${slug}_bom.txt`, exportProjectBOM(project), "text/plain;charset=utf-8;");
}

function exportProjectCSV(project: SavedProject) {
  const rows: string[] = [
    "Component,Category,Quantity,Est_Unit_INR,Est_Total_INR,Bookmarked,Description,Search_Query",
  ];
  const bookmarked = new Set(project.bookmarked_components || []);
  const allItems = [
    ...(project.analysis?.hardware || []),
    ...(project.analysis?.software || []),
  ];

  for (const item of allItems) {
    const qty = item.quantity || 1;
    const unitPrice =
      item.category === "hardware"
        ? item.estimated_price_inr ?? getEstimatedUnitPrice(item.name, "hardware")
        : 0;
    rows.push(
      [
        escapeCsvCell(item.name),
        escapeCsvCell(item.category),
        escapeCsvCell(qty),
        escapeCsvCell(unitPrice),
        escapeCsvCell(unitPrice * qty),
        escapeCsvCell(bookmarked.has(item.name) ? "Yes" : "No"),
        escapeCsvCell(item.description || ""),
        escapeCsvCell(item.search_query || item.name),
      ].join(",")
    );
  }

  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${project.project_title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_bom.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function DashboardContent() {
  const { user } = useAuth();
  const { success, error, info } = useToast();

  const [projects, setProjects] = useState<(SavedProject & { estimated_cost?: number })[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [syncing, setSyncing] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadProjects = async (withBackendSync = true) => {
    const localList = getProjects();
    setProjects(localList);

    if (!withBackendSync || !user?.id) return;

    setSyncing(true);
    try {
      const remote = await getUserProjects(user.id);
      if (Array.isArray(remote)) {
        const mergedMap = new Map<string, SavedProject & { estimated_cost?: number }>();
        for (const p of localList) {
          mergedMap.set(p.id, p);
        }
        for (const rp of remote) {
          const normalized: SavedProject & { estimated_cost?: number } = {
            id: rp.id,
            project_title: rp.project_title,
            analysis: rp.analysis,
            bookmarked_components: rp.bookmarked_components || [],
            status: (rp.status as SavedProject["status"]) || "planning",
            notes: rp.notes || "",
            created_at: rp.created_at || new Date().toISOString(),
            estimated_cost: rp.estimated_cost,
          };
          mergedMap.set(rp.id, normalized);
          if (!localList.some((lp) => lp.id === rp.id)) {
            const saved = saveProjectLocal(
              normalized.project_title,
              normalized.analysis,
              normalized.bookmarked_components
            );
            updateProjectLocal(saved.id, {
              status: normalized.status,
              notes: normalized.notes,
              estimated_cost: normalized.estimated_cost,
            });
          }
        }
        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        setProjects(merged);
      }
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    loadProjects(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleStatusChange = async (id: string, status: ProjectStatus) => {
    updateProjectLocal(id, { status });
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    if (user?.id) {
      await updateProjectBackend(id, user.id, { status });
    }
    success(`Project marked as ${STATUS_META[status].label}`);
  };

  const startEditNote = (p: SavedProject) => {
    setEditingNoteId(p.id);
    setNoteDraft(p.notes || "");
  };

  const handleSaveNote = async (id: string) => {
    const trimmed = noteDraft.trim();
    updateProjectLocal(id, { notes: trimmed });
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, notes: trimmed } : p)));
    setEditingNoteId(null);
    if (user?.id) {
      await updateProjectBackend(id, user.id, { notes: trimmed });
    }
    success("Project notes saved");
  };

  const handleDelete = async (id: string) => {
    deleteProjectLocal(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setConfirmDeleteId(null);
    if (user?.id) {
      const ok = await deleteProject(id, user.id);
      if (!ok) {
        info("Removed from local workspace");
        return;
      }
    }
    success("Project removed from workspace");
  };

  const handleSyncMissingToCloud = async () => {
    if (!user?.id) return;
    setSyncing(true);
    try {
      const remote = await getUserProjects(user.id);
      const remoteTitles = new Set((remote || []).map((r: { project_title: string }) => r.project_title));
      let pushed = 0;
      for (const p of projects) {
        if (!remoteTitles.has(p.project_title)) {
          const cost = computeProjectCost(p);
          const res = await saveProjectBackend(
            user.id,
            p.project_title,
            p.analysis,
            p.bookmarked_components,
            { status: p.status, notes: p.notes, estimated_cost: cost }
          );
          if (res) pushed++;
        }
      }
      await loadProjects(true);
      success(pushed > 0 ? `Synced ${pushed} project(s) to workspace storage` : "Workspace is up to date");
    } catch {
      error("Could not reach backend storage");
    } finally {
      setSyncing(false);
    }
  };

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      const inTitle = p.project_title.toLowerCase().includes(q);
      const inSummary = (p.analysis?.summary || "").toLowerCase().includes(q);
      const inHardware = (p.analysis?.hardware || []).some((h) => h.name.toLowerCase().includes(q));
      return inTitle || inSummary || inHardware;
    });
  }, [projects, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const total = projects.length;
    const completed = projects.filter((p) => p.status === "completed").length;
    const active = projects.filter((p) => p.status === "in_progress").length;
    const totalComponents = projects.reduce(
      (sum, p) => sum + (p.analysis?.hardware?.length || 0),
      0
    );
    const totalEstimatedCost = projects.reduce((sum, p) => sum + computeProjectCost(p), 0);
    const avgCost = total > 0 ? Math.round(totalEstimatedCost / total) : 0;
    return { total, completed, active, totalComponents, avgCost, totalEstimatedCost };
  }, [projects]);

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Project Workspace
              </h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full border border-cyan-800/60 bg-cyan-950/60 text-cyan-400 font-medium">
                {user?.provider === "local" ? "Signed In" : "Guest Workspace"}
              </span>
            </div>
            <p className="text-gray-400 text-sm mt-1">
              Manage saved hardware builds, engineering notes, BOM cost estimates, and CSV exports.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={handleSyncMissingToCloud}
              disabled={syncing}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-800 bg-gray-900 hover:bg-gray-800 text-gray-300 hover:text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin text-cyan-400" : ""}`} />
              <span>{syncing ? "Syncing..." : "Sync Workspace"}</span>
            </button>

            <Link
              href="/team"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-800 bg-gray-900 hover:bg-gray-800 text-gray-300 hover:text-white text-sm font-medium transition-colors"
            >
              <Users className="w-4 h-4 text-cyan-400" />
              <span>Team Directory</span>
            </Link>

            <Link
              href="/search"
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-gray-950 text-sm font-semibold transition-colors shadow-lg shadow-cyan-500/20"
            >
              <Plus className="w-4 h-4" />
              <span>New Project BOM</span>
            </Link>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            label="Saved Projects"
            value={stats.total}
            sublabel={`${stats.active} in progress`}
            icon={<Layers className="w-5 h-5" />}
            gradient="from-cyan-500 to-blue-600"
            bg="bg-gray-900/70"
            border="border-gray-800"
            valueColor="text-white"
          />
          <StatCard
            label="Completed Builds"
            value={stats.completed}
            sublabel={
              stats.total > 0
                ? `${Math.round((stats.completed / stats.total) * 100)}% completion rate`
                : "Start your first build"
            }
            icon={<CheckCircle2 className="w-5 h-5" />}
            gradient="from-emerald-500 to-teal-600"
            bg="bg-gray-900/70"
            border="border-gray-800"
            valueColor="text-emerald-400"
          />
          <StatCard
            label="Hardware Modules"
            value={stats.totalComponents}
            sublabel="Tracked across all BOMs"
            icon={<Cpu className="w-5 h-5" />}
            gradient="from-purple-500 to-indigo-600"
            bg="bg-gray-900/70"
            border="border-gray-800"
            valueColor="text-purple-400"
          />
          <StatCard
            label="Avg Build Budget"
            value={`INR ${stats.avgCost.toLocaleString("en-IN")}`}
            sublabel={`Total INR ${stats.totalEstimatedCost.toLocaleString("en-IN")}`}
            icon={<IndianRupee className="w-5 h-5" />}
            gradient="from-amber-500 to-orange-600"
            bg="bg-gray-900/70"
            border="border-gray-800"
            valueColor="text-amber-400"
          />
        </div>

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-6 bg-gray-900/60 border border-gray-800 rounded-2xl p-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects by title, summary, or component..."
              className="w-full bg-gray-950 border border-gray-800 focus:border-cyan-500 rounded-xl pl-10 pr-4 py-2 text-sm text-white placeholder-gray-500 outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "all", label: "All" },
                { id: "planning", label: "Planning" },
                { id: "in_progress", label: "In Progress" },
                { id: "completed", label: "Completed" },
              ] as { id: StatusFilter; label: string }[]
            ).map((tab) => {
              const count =
                tab.id === "all"
                  ? projects.length
                  : projects.filter((p) => p.status === tab.id).length;
              return (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors border ${
                    statusFilter === tab.id
                      ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-300"
                      : "bg-gray-950 border-gray-800 text-gray-400 hover:text-white"
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Projects Grid */}
        {filteredProjects.length === 0 ? (
          <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-12 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-cyan-950/60 border border-cyan-800/50 flex items-center justify-center">
              <FolderOpen className="w-7 h-7 text-cyan-400" />
            </div>
            <h2 className="text-lg font-semibold text-white mb-1">
              {projects.length === 0 ? "No saved projects yet" : "No matching projects"}
            </h2>
            <p className="text-gray-400 text-sm max-w-md mx-auto mb-6">
              {projects.length === 0
                ? "Analyze any engineering project idea in the BOM Generator to save components, compare prices, and track progress."
                : "Try clearing your search filter or switching to All status."}
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Link
                href="/search"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-semibold text-sm transition-colors"
              >
                <Wrench className="w-4 h-4" />
                <span>Generate First BOM</span>
              </Link>
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 border border-gray-700 text-gray-200 font-medium text-sm transition-colors"
              >
                <span>Browse Project Ideas</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredProjects.map((project) => {
              const estCost = computeProjectCost(project);
              const hwCount = project.analysis?.hardware?.length || 0;
              const swCount = project.analysis?.software?.length || 0;
              const bmCount = project.bookmarked_components?.length || 0;
              const statusMeta = STATUS_META[(project.status as ProjectStatus) || "planning"] || STATUS_META.planning;

              return (
                <div
                  key={project.id}
                  className="bg-gray-900/70 border border-gray-800 hover:border-gray-700 rounded-2xl p-5 flex flex-col gap-4 transition-colors"
                >
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1.5">
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(project.created_at).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-white leading-snug truncate">
                        {project.project_title}
                      </h3>
                    </div>

                    <div className="text-right flex-shrink-0 bg-gray-950 border border-gray-800 rounded-xl px-3 py-1.5">
                      <p className="text-[11px] uppercase tracking-wider text-gray-500">
                        Est. BOM
                      </p>
                      <p className="text-sm font-bold text-amber-400">
                        INR {estCost.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  {/* Summary */}
                  <p className="text-gray-400 text-sm line-clamp-2 leading-relaxed">
                    {project.analysis?.summary || "Saved engineering bill of materials."}
                  </p>

                  {/* Metrics Pills */}
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/60 border border-cyan-800/50 text-cyan-300">
                      <Cpu className="w-3.5 h-3.5" />
                      {hwCount} Hardware
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-950/60 border border-purple-800/50 text-purple-300">
                      <Code2 className="w-3.5 h-3.5" />
                      {swCount} Software
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/50 border border-amber-800/40 text-amber-300">
                      <Bookmark className="w-3.5 h-3.5" />
                      {bmCount} Bookmarked
                    </span>
                  </div>

                  {/* Hardware Preview */}
                  {hwCount > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {project.analysis.hardware.slice(0, 5).map((item, idx) => (
                        <span
                          key={`${item.name}-${idx}`}
                          className="text-xs px-2 py-0.5 rounded-md bg-gray-950 border border-gray-800 text-gray-300"
                        >
                          {item.name}
                          {item.quantity > 1 ? ` x${item.quantity}` : ""}
                        </span>
                      ))}
                      {hwCount > 5 && (
                        <span className="text-xs px-2 py-0.5 rounded-md bg-gray-950 border border-gray-800 text-gray-500">
                          +{hwCount - 5} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* Status Switcher */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-800/80 flex-wrap">
                    <span className="text-xs text-gray-500 font-medium">Build Stage:</span>
                    <div className="flex items-center gap-1">
                      {(["planning", "in_progress", "completed"] as ProjectStatus[]).map(
                        (st) => (
                          <button
                            key={st}
                            onClick={() => handleStatusChange(project.id, st)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border ${
                              project.status === st
                                ? STATUS_META[st].badgeClass
                                : "bg-gray-950 border-gray-800 text-gray-500 hover:text-gray-300"
                            }`}
                          >
                            {STATUS_META[st].label}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Engineering Notes */}
                  <div className="bg-gray-950/70 border border-gray-800/80 rounded-xl p-3">
                    {editingNoteId === project.id ? (
                      <div className="flex flex-col gap-2">
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add wiring notes, power budget details, or vendor reminders..."
                          className="w-full bg-gray-900 border border-gray-700 focus:border-cyan-500 rounded-lg px-3 py-2 text-xs text-white outline-none resize-none"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setEditingNoteId(null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-800 text-gray-300 text-xs hover:bg-gray-700"
                          >
                            <X className="w-3 h-3" />
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSaveNote(project.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500 text-gray-950 font-semibold text-xs hover:bg-cyan-400"
                          >
                            <Save className="w-3 h-3" />
                            Save Note
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs text-gray-400 leading-relaxed">
                          {project.notes ? project.notes : "No engineering notes added yet."}
                        </p>
                        <button
                          onClick={() => startEditNote(project)}
                          className="text-gray-500 hover:text-cyan-400 p-1 rounded-lg transition-colors flex-shrink-0"
                          title="Edit project notes"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/search?q=${encodeURIComponent(project.project_title)}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-950/60 hover:bg-cyan-900/70 border border-cyan-800/60 text-cyan-300 text-xs font-medium transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open BOM</span>
                      </Link>
                      <button
                        onClick={() => exportProjectCSV(project)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-950 hover:bg-gray-800 border border-gray-800 text-gray-300 text-xs font-medium transition-colors"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                        <span>CSV</span>
                      </button>
                      <button
                        onClick={() => exportProjectTXT(project)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-950 hover:bg-gray-800 border border-gray-800 text-gray-300 text-xs font-medium transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-blue-400" />
                        <span>TXT</span>
                      </button>
                    </div>

                    {confirmDeleteId === project.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleDelete(project.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                        >
                          Confirm Delete
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg bg-gray-800 text-gray-300 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(project.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-gray-500 hover:text-red-400 hover:bg-red-950/30 text-xs transition-colors"
                        title="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RouteGuard>
      <DashboardContent />
    </RouteGuard>
  );
}

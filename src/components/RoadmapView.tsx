import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import type {
  LoadedDocument,
  ProjectRisk,
  RoadmapItem,
  RoadmapPriority,
  RoadmapStatus,
} from '../types/research';
import {
  generateRoadmapGitHubMarkdown,
  resolveSourceRefToDoc,
} from '../utils/githubCompat';
import {
  FINISH_PLAN_STORAGE_KEY,
  calculateFinishPlanProgress,
  generateFinishPlanMarkdown,
  getDefaultOwnedAssetIds,
} from '../utils/finishPlan';
import { FinishPlanSection } from './FinishPlanSection';
import { GameReferencesSection } from './GameReferencesSection';
import { GAME_REFERENCE_BOARDS } from '../utils/gameReferences';

interface RoadmapViewProps {
  items: RoadmapItem[];
  risks: ProjectRisk[];
  statuses: Record<string, RoadmapStatus>;
  docs: LoadedDocument[];
  onCycleStatus: (itemId: string) => void;
  onJumpToDoc: (docId: string) => void;
}

const PRIORITY_TEXT_CLASS: Record<RoadmapPriority, string> = {
  P0: 'text-red-700 dark:text-red-400 font-semibold',
  P1: 'text-amber-700 dark:text-amber-400 font-semibold',
  P2: 'text-blue-700 dark:text-blue-400 font-semibold',
  P3: 'text-neutral-600 dark:text-neutral-400 font-semibold',
};

const STATUS_META: Record<RoadmapStatus, { label: string; className: string }> = {
  open: {
    label: 'Open',
    className:
      'text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900',
  },
  in_progress: {
    label: 'In Progress',
    className:
      'text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/80 bg-amber-50/70 dark:bg-amber-950/40',
  },
  done: {
    label: 'Done',
    className:
      'text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/80 bg-emerald-50/70 dark:bg-emerald-950/40',
  },
};

export function RoadmapView({
  items,
  risks,
  statuses,
  docs,
  onCycleStatus,
  onJumpToDoc,
}: RoadmapViewProps) {
  const [activeTab, setActiveTab] = useState<'finish-plan' | 'references' | 'tasks' | 'risks'>('finish-plan');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | RoadmapPriority>('ALL');
  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RoadmapStatus>('ALL');
  const [query, setQuery] = useState('');
  const [copiedChecklist, setCopiedChecklist] = useState(false);

  const [finishPlanState, setFinishPlanState] = useState<{
    doneTaskIds: string[];
    doneAssetIds: string[];
  }>(() => {
    try {
      const raw = window.localStorage.getItem(FINISH_PLAN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          doneTaskIds?: unknown;
          doneAssetIds?: unknown;
        };
        return {
          doneTaskIds: Array.isArray(parsed.doneTaskIds)
            ? parsed.doneTaskIds.filter((id): id is string => typeof id === 'string')
            : [],
          doneAssetIds: Array.isArray(parsed.doneAssetIds)
            ? parsed.doneAssetIds.filter((id): id is string => typeof id === 'string')
            : [],
        };
      }
    } catch {
      // Ignore storage errors
    }
    return { doneTaskIds: [], doneAssetIds: getDefaultOwnedAssetIds() };
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(FINISH_PLAN_STORAGE_KEY, JSON.stringify(finishPlanState));
    } catch {
      // Ignore storage errors
    }
  }, [finishPlanState]);

  const finishProgress = useMemo(
    () => calculateFinishPlanProgress(finishPlanState.doneTaskIds, finishPlanState.doneAssetIds),
    [finishPlanState.doneTaskIds, finishPlanState.doneAssetIds],
  );

  const handleToggleFinishTask = (taskId: string) => {
    setFinishPlanState((prev) => {
      const exists = prev.doneTaskIds.includes(taskId);
      return {
        ...prev,
        doneTaskIds: exists
          ? prev.doneTaskIds.filter((id) => id !== taskId)
          : [...prev.doneTaskIds, taskId],
      };
    });
  };

  const handleToggleFinishAsset = (assetId: string) => {
    setFinishPlanState((prev) => {
      const exists = prev.doneAssetIds.includes(assetId);
      return {
        ...prev,
        doneAssetIds: exists
          ? prev.doneAssetIds.filter((id) => id !== assetId)
          : [...prev.doneAssetIds, assetId],
      };
    });
  };

  const handleResetFinishPlan = () => {
    setFinishPlanState({ doneTaskIds: [], doneAssetIds: getDefaultOwnedAssetIds() });
  };

  const domains = useMemo(
    () => Array.from(new Set(items.map((item) => item.domain))),
    [items],
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (priorityFilter !== 'ALL' && item.priority !== priorityFilter) return false;
      if (domainFilter !== 'ALL' && item.domain !== domainFilter) return false;
      const st = statuses[item.id] ?? 'open';
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (q) {
        const hay = `${item.recommendation} ${item.domain} ${item.affectedFiles.join(' ')} ${item.sourceRef}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, priorityFilter, domainFilter, statusFilter, query, statuses]);

  const counts = useMemo(() => {
    let p0 = 0;
    let done = 0;
    let inProgress = 0;
    for (const item of items) {
      if (item.priority === 'P0') p0++;
      const st = statuses[item.id] ?? 'open';
      if (st === 'done') done++;
      else if (st === 'in_progress') inProgress++;
    }
    return { total: items.length, p0, done, inProgress };
  }, [items, statuses]);

  const uniqueBenchmarkGamesCount = useMemo(() => {
    const names = new Set<string>();
    for (const board of GAME_REFERENCE_BOARDS) {
      for (const game of board.benchmarkGames) {
        names.add(game.title);
      }
    }
    return names.size;
  }, []);

  const handleCopyChecklist = async () => {
    const md =
      activeTab === 'finish-plan' || activeTab === 'references'
        ? generateFinishPlanMarkdown(finishPlanState.doneTaskIds, finishPlanState.doneAssetIds)
        : generateRoadmapGitHubMarkdown(filteredItems, statuses);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedChecklist(true);
      window.setTimeout(() => setCopiedChecklist(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadChecklist = () => {
    const isFinishPlan = activeTab === 'finish-plan' || activeTab === 'references';
    const md = isFinishPlan
      ? generateFinishPlanMarkdown(finishPlanState.doneTaskIds, finishPlanState.doneAssetIds)
      : generateRoadmapGitHubMarkdown(items, statuses);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isFinishPlan ? '14_DAY_FINISH_PLAN.md' : 'GITHUB_ROADMAP_CHECKLIST.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
            {activeTab === 'finish-plan'
              ? '31_14_Day_Finishable_Game_Plan.md'
              : activeTab === 'references'
                ? 'Visual Look-Dev · Unity 6 URP 17 Benchmarks'
                : '00_ZendaUnity_Synthesis_and_Roadmap.md'}
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 dark:text-white">
            {activeTab === 'finish-plan'
              ? '14-Day Solo Finish Plan (v1.0)'
              : activeTab === 'references'
                ? 'Visual Look-Dev & Game References'
                : 'Prioritized Engineering Roadmap'}
          </h1>
          <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
            {activeTab === 'finish-plan'
              ? 'The shortest obstacle-free path to a finished, playable Unity 6 game. Check off daily steps, grab 8 core assets, copy starter C# scripts, and ship v1.0.'
              : activeTab === 'references'
                ? 'Art-directed 16:9 visual targets matched to real benchmark games (with official Steam galleries) and exact Unity 6 URP recipes across Environment, Buildings, Monsters, and Hazard Biomes.'
                : 'Parsed directly from the synthesis document. Track P0–P3 milestones, jump to cited research sections, and export GitHub Issue checklists.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyChecklist}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            {copiedChecklist ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied Markdown</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {activeTab === 'finish-plan' || activeTab === 'references'
                    ? 'Copy 14-Day Plan'
                    : 'Copy GitHub Checklist'}
                </span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadChecklist}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {activeTab === 'finish-plan' || activeTab === 'references'
                ? 'Export 14-Day .md'
                : 'Export Roadmap .md'}
            </span>
          </button>
        </div>
      </div>

      {/* Compact single-row KPI strip (unboxed hairline dividers) */}
      {activeTab === 'finish-plan' ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-neutral-200 dark:border-neutral-800 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#0f1520]">
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Daily Steps Done</div>
            <div className="mt-1 text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums">
              {finishProgress.tasksDone}{' '}
              <span className="text-sm font-normal text-neutral-500 dark:text-neutral-400">
                / {finishProgress.tasksTotal} ({finishProgress.taskPercent}%)
              </span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">8-Item Asset Kit</div>
            <div className="mt-1 text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {finishProgress.assetsDone}{' '}
              <span className="text-sm font-normal text-neutral-500 dark:text-neutral-400">
                / {finishProgress.assetsTotal} ready
              </span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Est. Time Remaining</div>
            <div className="mt-1 text-2xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
              {finishProgress.estimatedDaysLeft}{' '}
              <span className="text-sm font-normal text-neutral-500 dark:text-neutral-400">
                {finishProgress.estimatedDaysLeft === 1 ? 'day' : 'days'} (~{finishProgress.remainingHours}h)
              </span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Current Focus</div>
            <div className="mt-1 text-base font-semibold text-neutral-950 dark:text-white truncate">
              {finishProgress.isComplete
                ? 'Ship v1.0!'
                : `${finishProgress.activePhase?.dayRange} · ${finishProgress.activePhase?.title}`}
            </div>
          </div>
        </div>
      ) : activeTab === 'references' ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-neutral-200 dark:border-neutral-800 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#0f1520]">
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Look-Dev Boards</div>
            <div className="mt-1 text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums">
              {GAME_REFERENCE_BOARDS.length}{' '}
              <span className="text-sm font-normal text-neutral-500 dark:text-neutral-400">
                16:9 targets
              </span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Benchmark Games</div>
            <div className="mt-1 text-2xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
              {uniqueBenchmarkGamesCount}{' '}
              <span className="text-sm font-normal text-neutral-500 dark:text-neutral-400">
                Steam galleries
              </span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Build Order Mapped</div>
            <div className="mt-1 text-base font-semibold text-emerald-700 dark:text-emerald-400 truncate">
              Env → Buildings → Boss
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Target Pipeline</div>
            <div className="mt-1 text-base font-semibold text-neutral-950 dark:text-white truncate">
              Unity 6 URP 17
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-neutral-200 dark:border-neutral-800 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#0f1520]">
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Total Engineering Tasks</div>
            <div className="mt-1 text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums">
              {counts.total}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">P0 Critical Blockers</div>
            <div className="mt-1 text-2xl font-semibold text-red-700 dark:text-red-400 tabular-nums">
              {counts.p0}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Completed / In Progress</div>
            <div className="mt-1 text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {counts.done} <span className="text-sm font-normal text-neutral-500 dark:text-neutral-400">/ {counts.inProgress} active</span>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-neutral-500 dark:text-neutral-400">Tracked Project Risks</div>
            <div className="mt-1 text-2xl font-semibold text-neutral-950 dark:text-white tabular-nums">
              {risks.length}
            </div>
          </div>
        </div>
      )}

      {/* View switcher + filters */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Roadmap sections"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'finish-plan'}
            onClick={() => setActiveTab('finish-plan')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'finish-plan'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            14-Day Finish Plan ({finishProgress.tasksDone}/{finishProgress.tasksTotal})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'references'}
            onClick={() => setActiveTab('references')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'references'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            Game References ({GAME_REFERENCE_BOARDS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tasks'}
            onClick={() => setActiveTab('tasks')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'tasks'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            Full AAA Tasks ({items.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'risks'}
            onClick={() => setActiveTab('risks')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'risks'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            Top {risks.length} Risks
          </button>
        </div>

        {activeTab === 'tasks' && (
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Priority segmented filter */}
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800">
              {(['ALL', 'P0', 'P1', 'P2', 'P3'] as const).map((prio) => (
                <button
                  key={prio}
                  type="button"
                  onClick={() => setPriorityFilter(prio)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    priorityFilter === prio
                      ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {prio === 'ALL' ? 'All Priorities' : prio}
                </button>
              ))}
            </div>

            <label htmlFor="roadmap-domain-filter" className="sr-only">
              Filter by domain
            </label>
            <select
              id="roadmap-domain-filter"
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200"
            >
              <option value="ALL">All Domains</option>
              {domains.map((domain) => (
                <option key={domain} value={domain}>
                  {domain}
                </option>
              ))}
            </select>

            <label htmlFor="roadmap-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="roadmap-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RoadmapStatus)}
              className="px-3 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200"
            >
              <option value="ALL">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>

            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Filter roadmap tasks"
                placeholder="Filter files or tasks..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 w-48 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
        )}
      </div>

      {/* Main content */}
      {activeTab === 'finish-plan' ? (
        <FinishPlanSection
          doneTaskIds={finishPlanState.doneTaskIds}
          doneAssetIds={finishPlanState.doneAssetIds}
          onToggleTask={handleToggleFinishTask}
          onToggleAsset={handleToggleFinishAsset}
          onResetProgress={handleResetFinishPlan}
          onJumpToDoc={onJumpToDoc}
        />
      ) : activeTab === 'references' ? (
        <GameReferencesSection onJumpToDoc={onJumpToDoc} />
      ) : activeTab === 'tasks' ? (
        <div className="mt-5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-x-auto">
          {filteredItems.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
              No roadmap tasks match the current filters.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  <th className="px-4 py-3 w-28">Status</th>
                  <th className="px-3 py-3 w-16">Priority</th>
                  <th className="px-4 py-3">Recommendation & Affected Files</th>
                  <th className="px-3 py-3 w-20 text-right">Effort</th>
                  <th className="px-4 py-3 w-40">Research Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
                {filteredItems.map((item) => {
                  const status = statuses[item.id] ?? 'open';
                  const statusMeta = STATUS_META[status];
                  const sourceTarget = resolveSourceRefToDoc(item.sourceRef, docs);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 align-top">
                        <button
                          type="button"
                          onClick={() => onCycleStatus(item.id)}
                          aria-label={`Change status for ${item.id} (currently ${statusMeta.label})`}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </button>
                      </td>
                      <td className="px-3 py-3 align-top font-mono text-xs tabular-nums">
                        <span className={PRIORITY_TEXT_CLASS[item.priority]}>{item.priority}</span>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                          {item.domain}
                        </div>
                        <p
                          className={`text-sm leading-relaxed ${
                            status === 'done'
                              ? 'line-through text-neutral-400 dark:text-neutral-500'
                              : 'text-neutral-900 dark:text-neutral-100'
                          }`}
                        >
                          {item.recommendation}
                        </p>
                        {item.affectedFiles.length > 0 && (
                          <div className="mt-1.5 text-xs font-mono text-neutral-500 dark:text-neutral-400">
                            {item.affectedFiles.join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 align-top text-right font-mono text-xs text-neutral-700 dark:text-neutral-300 tabular-nums whitespace-nowrap">
                        {item.effort}
                      </td>
                      <td className="px-4 py-3 align-top text-xs font-mono">
                        {sourceTarget ? (
                          <button
                            type="button"
                            onClick={() => onJumpToDoc(sourceTarget.docId)}
                            className="text-blue-700 dark:text-blue-400 hover:underline text-left"
                          >
                            {item.sourceRef}
                          </button>
                        ) : (
                          <span className="text-neutral-500 dark:text-neutral-400">
                            {item.sourceRef}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="mt-5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                <th className="px-4 py-3 w-12 text-right">#</th>
                <th className="px-4 py-3 w-64">Project Risk</th>
                <th className="px-4 py-3 w-72">Impact</th>
                <th className="px-4 py-3">Mitigation Plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
              {risks.map((risk) => {
                const sourceTarget = resolveSourceRefToDoc(risk.sourceRef, docs);
                return (
                  <tr
                    key={risk.rank}
                    className="hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5 align-top text-right font-mono text-xs font-semibold text-neutral-500 tabular-nums">
                      {risk.rank}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                        {risk.risk}
                      </div>
                      {risk.sourceRef && (
                        <div className="mt-1 text-xs font-mono">
                          {sourceTarget ? (
                            <button
                              type="button"
                              onClick={() => onJumpToDoc(sourceTarget.docId)}
                              className="text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              Source: {risk.sourceRef}
                            </button>
                          ) : (
                            <span className="text-neutral-500">{risk.sourceRef}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {risk.impact}
                    </td>
                    <td className="px-4 py-3.5 align-top text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {risk.mitigation}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

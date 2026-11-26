import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckSquare,
  Code2,
  Copy,
  Download,
  FileCode2,
  PackageCheck,
  RotateCcw,
  Scissors,
  Square,
  Trees,
} from 'lucide-react';
import {
  FINISH_PLAN_ASSETS,
  FINISH_PLAN_PHASES,
  FINISH_PLAN_TASKS,
  FOLIAGE_UPGRADE_LAYERS,
  FOLIAGE_UPGRADE_RULES,
  OBSTACLE_CUT_LIST,
  REQUIRED_BUILD_ORDER,
  STARTER_CS_SCRIPTS,
  calculateFinishPlanProgress,
  generateAntigravityRulesMarkdown,
  getBuildOrderWarnings,
} from '../utils/finishPlan';

interface FinishPlanSectionProps {
  doneTaskIds: string[];
  doneAssetIds: string[];
  onToggleTask: (taskId: string) => void;
  onToggleAsset: (assetId: string) => void;
  onResetProgress: () => void;
  onJumpToDoc: (docId: string) => void;
}

export function FinishPlanSection({
  doneTaskIds,
  doneAssetIds,
  onToggleTask,
  onToggleAsset,
  onResetProgress,
  onJumpToDoc,
}: FinishPlanSectionProps) {
  const [taskFilter, setTaskFilter] = useState<'all' | 'remaining' | 'done'>('all');
  const [activeScriptId, setActiveScriptId] = useState<string>(STARTER_CS_SCRIPTS[0].id);
  const [copiedScriptId, setCopiedScriptId] = useState<string | null>(null);
  const [copiedAgents, setCopiedAgents] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const doneTaskSet = useMemo(() => new Set(doneTaskIds), [doneTaskIds]);
  const doneAssetSet = useMemo(() => new Set(doneAssetIds), [doneAssetIds]);

  const progress = useMemo(
    () => calculateFinishPlanProgress(doneTaskIds, doneAssetIds),
    [doneTaskIds, doneAssetIds],
  );

  const buildOrderWarnings = useMemo(
    () => getBuildOrderWarnings(doneTaskIds),
    [doneTaskIds],
  );

  const envDone = useMemo(
    () =>
      FINISH_PLAN_TASKS.filter((t) => t.phaseId === 'phase-1').every((t) => doneTaskSet.has(t.id)),
    [doneTaskSet],
  );

  const bldgDone = useMemo(
    () =>
      FINISH_PLAN_TASKS.filter((t) => t.phaseId === 'phase-2').every((t) => doneTaskSet.has(t.id)),
    [doneTaskSet],
  );

  const activeScript = useMemo(
    () => STARTER_CS_SCRIPTS.find((s) => s.id === activeScriptId) ?? STARTER_CS_SCRIPTS[0],
    [activeScriptId],
  );

  const handleCopyScript = async (scriptId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedScriptId(scriptId);
      window.setTimeout(() => setCopiedScriptId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleCopyAntigravityRules = async () => {
    const md = generateAntigravityRulesMarkdown(doneTaskIds, doneAssetIds);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedAgents(true);
      window.setTimeout(() => setCopiedAgents(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadAntigravityRules = () => {
    const md = generateAntigravityRulesMarkdown(doneTaskIds, doneAssetIds);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AGENTS.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    onResetProgress();
    setConfirmReset(false);
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Mandatory Build Order Warning Banner */}
      <section
        role="region"
        aria-label="Required build order warning"
        className="rounded-lg border border-amber-300/90 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 p-5"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-300 uppercase tracking-wide">
                Strict Build Order Warning
              </span>
              <span className="text-sm font-bold text-neutral-950 dark:text-white inline-flex flex-wrap items-center gap-1.5">
                <span>1. Environment (World)</span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span>2. Buildings</span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span>3. Monsters / Bosses</span>
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
              Do not place buildings before your terrain and trees are finalized, and never place monsters, bosses, or bake your NavMesh until both Environment (World) and Buildings are locked—changing hills or walls later causes floating foundations, broken NavMesh paths, and trapped AI.
            </p>

            {/* 3-Stage Order Strip */}
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {REQUIRED_BUILD_ORDER.map((step) => {
                const stageComplete =
                  step.stage === 'environment'
                    ? envDone
                    : step.stage === 'buildings'
                      ? bldgDone
                      : FINISH_PLAN_TASKS.filter((t) => t.phaseId === 'phase-3').every((t) =>
                          doneTaskSet.has(t.id),
                        );
                return (
                  <div
                    key={step.stage}
                    className="rounded-md border border-amber-200/90 dark:border-amber-800/60 bg-white/85 dark:bg-[#0f1520]/85 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-neutral-950 dark:text-white">
                        {step.order}. {step.label}
                      </span>
                      <span
                        className={`text-[11px] font-mono ${
                          stageComplete
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {stageComplete ? 'Locked ✓' : `Stage ${step.order}`}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {step.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Live Out-of-Order Warning Alert */}
            {buildOrderWarnings.length > 0 && (
              <div
                role="alert"
                className="mt-3 rounded-md border border-red-300 dark:border-red-800/80 bg-red-50/90 dark:bg-red-950/50 px-3.5 py-2.5 space-y-1"
              >
                {buildOrderWarnings.map((warn) => (
                  <div
                    key={warn.stage}
                    className="text-xs text-red-800 dark:text-red-200 leading-relaxed"
                  >
                    <span className="font-semibold">Out-of-order warning: </span>
                    {warn.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Scope lock banner + Antigravity AGENTS.md export + thin overall progress bar */}
      <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
              V1.0 SCOPE LOCK · ZERO OBSTACLES · YOUR TREES & PLANTS UPGRADED
            </div>
            <h2 className="mt-1 text-base font-semibold text-neutral-950 dark:text-white">
              One 256×256 m Moonlit Forest · 3-Layer Foliage · 4 Blue Walls · 2 Enemies + Eye-Shine · 1 Axe
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Follow these 15 Unity 6 steps (~2.5 hrs/day). Your existing trees &amp; plants are pre-checked in the 8-item kit and integrated cleanly in 3 GPU-instanced layers. Drop <span className="font-mono text-xs text-neutral-800 dark:text-neutral-200">AGENTS.md</span> into your Unity project root so Google Antigravity enforces these exact guardrails.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyAntigravityRules}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              {copiedAgents ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied AGENTS.md</span>
                </>
              ) : (
                <>
                  <Bot className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Copy Antigravity AGENTS.md</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadAntigravityRules}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download AGENTS.md</span>
            </button>
            <button
              type="button"
              onClick={() => onJumpToDoc('31-finishable-14day-plan')}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              Read Plan Doc
            </button>
            {progress.tasksDone > 0 && (
              <button
                type="button"
                onClick={handleResetClick}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  confirmReset
                    ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                    : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{confirmReset ? 'Click again to reset' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean thin progress bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400 mb-1.5 tabular-nums">
            <span>
              {progress.isComplete
                ? 'All 15 steps complete — ready to publish v1.0!'
                : `Current milestone: ${progress.activePhase?.dayRange} · ${progress.activePhase?.title}`}
            </span>
            <span className="font-mono font-medium text-neutral-900 dark:text-neutral-100">
              {progress.tasksDone}/{progress.tasksTotal} steps ({progress.taskPercent}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-300"
              style={{ width: `${progress.taskPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main 2-column workspace: 15-Step Checklist (left) + 8 Assets & Cut List (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 5-Phase Interactive Checklist */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
                14-Day Daily Execution Steps
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Check off each step as you finish it in Unity 6. Progress saves automatically in your browser.
              </p>
            </div>
            <div
              role="group"
              aria-label="Filter daily steps"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
            >
              {([
                { id: 'all', label: `All (${progress.tasksTotal})` },
                { id: 'remaining', label: `Remaining (${progress.tasksTotal - progress.tasksDone})` },
                { id: 'done', label: `Done (${progress.tasksDone})` },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTaskFilter(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    taskFilter === opt.id
                      ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {FINISH_PLAN_PHASES.map((phase) => {
              const allPhaseTasks = FINISH_PLAN_TASKS.filter((t) => t.phaseId === phase.id);
              const phaseDoneCount = allPhaseTasks.filter((t) => doneTaskSet.has(t.id)).length;
              const visibleTasks = allPhaseTasks.filter((t) => {
                const isDone = doneTaskSet.has(t.id);
                if (taskFilter === 'remaining') return !isDone;
                if (taskFilter === 'done') return isDone;
                return true;
              });

              if (visibleTasks.length === 0) return null;

              const phaseComplete = phaseDoneCount === allPhaseTasks.length;
              const prereqWarning =
                phase.stage === 'buildings' && !envDone
                  ? 'Finish Step 1 (Environment) first'
                  : phase.stage === 'monsters' && (!envDone || !bldgDone)
                    ? 'Finish Step 1 (Environment) & Step 2 (Buildings) first'
                    : null;

              return (
                <div
                  key={phase.id}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">
                          {phase.dayRange}
                        </span>
                        <span className="text-sm font-semibold text-neutral-950 dark:text-white">
                          {phase.title}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                        {phase.goal}
                      </p>
                      {prereqWarning && (
                        <div className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                          Order note: {prereqWarning}
                        </div>
                      )}
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        phaseComplete
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {phaseDoneCount}/{allPhaseTasks.length} done
                    </span>
                  </div>

                  <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
                    {visibleTasks.map((task) => {
                      const isDone = doneTaskSet.has(task.id);
                      return (
                        <div
                          key={task.id}
                          className="p-4 flex items-start gap-3 hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleTask(task.id)}
                            aria-pressed={isDone}
                            aria-label={`Toggle ${task.title}`}
                            className="mt-0.5 shrink-0 text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                          >
                            {isDone ? (
                              <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Square className="w-5 h-5" />
                            )}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onToggleTask(task.id)}
                                className={`text-left text-sm font-semibold transition-colors ${
                                  isDone
                                    ? 'line-through text-neutral-400 dark:text-neutral-500'
                                    : 'text-neutral-950 dark:text-white hover:text-blue-700 dark:hover:text-blue-400'
                                }`}
                              >
                                <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400 mr-2">
                                  {task.dayLabel}
                                </span>
                                {task.title}
                              </button>
                              <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                                ~{task.estimatedHours}h
                              </span>
                            </div>

                            <p className="mt-1.5 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                              {task.howTo}
                            </p>

                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="text-neutral-600 dark:text-neutral-400">
                                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                                  Done check:{' '}
                                </span>
                                {task.doneCheck}
                              </span>
                              {task.linkedDocId && (
                                <button
                                  type="button"
                                  onClick={() => onJumpToDoc(task.linkedDocId!)}
                                  className="font-mono text-blue-700 dark:text-blue-400 hover:underline shrink-0"
                                >
                                  Ref doc →
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {taskFilter === 'done' && progress.tasksDone === 0 && (
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] py-10 px-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
                No steps checked off yet. Start with Day 1 above — it only takes ~2 hours!
              </div>
            )}

            {taskFilter === 'remaining' && progress.isComplete && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 py-8 px-6 text-center text-sm text-emerald-800 dark:text-emerald-300">
                Every step in the 14-day plan is checked off. Ship your build!
              </div>
            )}
          </div>
        </section>

        {/* Right: 8-Asset Shopping List + Obstacle Cut List */}
        <aside className="lg:col-span-5 space-y-6">
          {/* 8-Item Asset Shopping List */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  8-Item Asset Kit
                </h3>
              </div>
              <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400 tabular-nums">
                {progress.assetsDone}/{progress.assetsTotal} ready
              </span>
            </div>

            <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
              {FINISH_PLAN_ASSETS.map((asset) => {
                const isDone = doneAssetSet.has(asset.id);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => onToggleAsset(asset.id)}
                    aria-pressed={isDone}
                    className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 transition-colors"
                  >
                    <span className="mt-0.5 shrink-0 text-neutral-400">
                      {isDone ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            isDone
                              ? 'line-through text-neutral-400 dark:text-neutral-500'
                              : 'text-neutral-900 dark:text-neutral-100'
                          }`}
                        >
                          {asset.name}
                        </span>
                        <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 shrink-0">
                          {asset.quantity}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                        {asset.sourceTip}
                      </div>
                      <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-500">
                        {asset.unityUsage}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ruthless Obstacle Cut List */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 flex items-center gap-2">
              <Scissors className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Intentionally Cut Until v2.0
              </h3>
            </div>

            <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
              {OBSTACLE_CUT_LIST.map((cut) => (
                <div key={cut.id} className="px-4 py-3">
                  <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    Skip: {cut.skippedFeature}
                  </div>
                  <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      5-min replacement:{' '}
                    </span>
                    {cut.fiveMinReplacement}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Upgraded Existing Trees & Plants 3-Layer Integration Playbook */}
      <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trees className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Upgrading Your Existing Trees &amp; Plants (3-Layer Nocturnal Forest)
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Use the beautiful foliage you already own without FPS drops, leaf-snagging, or crushed black silhouettes at night.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveScriptId('script-foliage-upgrade')}
            className="text-xs font-mono text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Jump to SimpleFoliageUpgrade.cs ↓
          </button>
        </div>

        {/* 3 Forest Layers */}
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-neutral-200 dark:divide-neutral-800 border-b border-neutral-200 dark:border-neutral-800">
          {FOLIAGE_UPGRADE_LAYERS.map((layer) => (
            <div key={layer.id} className="p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-xs font-semibold text-neutral-950 dark:text-white">
                  {layer.layerLabel}
                </h4>
                <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                  {layer.heightBand}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {layer.role}
              </p>
              <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">Setup: </span>
                {layer.unitySetup}
              </p>
              <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/80 text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                {layer.perfRule}
              </div>
            </div>
          ))}
        </div>

        {/* 4 Instant Unity 6 URP Upgrades */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-neutral-50/40 dark:bg-neutral-900/30">
          {FOLIAGE_UPGRADE_RULES.map((rule) => (
            <div key={rule.id} className="p-4">
              <div className="text-xs font-semibold text-neutral-950 dark:text-white">
                {rule.title}
              </div>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {rule.exactAction}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom full-width Copy-Paste Unity 6 C# Starter Scripts */}
      <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Zero-Dependency Unity 6 Starter Scripts (Copy-Paste Ready)
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Drop these 4 tiny C# files into Assets/Scripts/ to upgrade your trees/plants and wire combat, AI, and eye-shine.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Unity starter scripts"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
            >
              {STARTER_CS_SCRIPTS.map((script) => (
                <button
                  key={script.id}
                  type="button"
                  role="tab"
                  aria-selected={activeScript.id === script.id}
                  onClick={() => setActiveScriptId(script.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap ${
                    activeScript.id === script.id
                      ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{script.filename}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleCopyScript(activeScript.id, activeScript.code)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
            >
              {copiedScriptId === activeScript.id ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copied C#</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy {activeScript.filename}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-neutral-700 dark:text-neutral-300">{activeScript.summary}</span>
          <span className="font-mono text-neutral-500 dark:text-neutral-400">
            Attach to: {activeScript.attachTo}
          </span>
        </div>

        <pre className="p-5 text-xs font-mono leading-relaxed max-h-[420px] overflow-auto bg-neutral-950 text-neutral-100">
          <code>{activeScript.code}</code>
        </pre>
      </section>
    </div>
  );
}

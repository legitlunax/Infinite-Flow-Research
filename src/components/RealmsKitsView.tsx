import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Copy, Download } from 'lucide-react';
import {
  ARCHITECTURAL_ERA_KITS,
  ASSET_PIPELINE_MANIFEST,
  INFINITE_FLOW_REALMS,
  WORLD_SEED_AXES,
} from '../data/researchCatalog';
import type { AssetGenTool } from '../types/research';
import { MATRIX_REALM_PRESETS } from '../utils/spatialMatrix';
import {
  evaluatePerfBudget,
  type PerformanceTargetTier,
} from '../utils/perfBudget';

interface RealmsKitsViewProps {
  onLoadRealmInMatrix: (presetId: string, seed: number) => void;
}

const METRIC_SPECS = [
  { parameter: 'Wall Module Footprint', value: '4.0 m wide × 3.0 m tall × 0.4 m thick' },
  { parameter: 'Doorway Clear Opening', value: '1.4 m wide × 2.3 m tall (standardized door prefabs)' },
  { parameter: 'Window Cutout Opening', value: '1.6 m × 1.6 m (starts 0.9 m above floor)' },
  { parameter: 'Pivot Placement', value: 'Bottom-left-back corner (0, 0, 0) for 90° grid snapping' },
  { parameter: 'Texel Density Target', value: '512 px/m (2048×2048 covers 4m × 4m) via trim sheets' },
  { parameter: 'Foundation Skirt Sink', value: '2.0 m vertical stone plinth skirt below floor Y=0' },
];

export function RealmsKitsView({ onLoadRealmInMatrix }: RealmsKitsViewProps) {
  const [seedName, setSeedName] = useState('Realm of Sunken Ash');
  const [seedNumeric, setSeedNumeric] = useState('40771');
  const [selectedAxes, setSelectedAxes] = useState<string[]>(() =>
    WORLD_SEED_AXES.map((a) => a.options[0]),
  );
  const [milestoneFilter, setMilestoneFilter] = useState<'ALL' | 1 | 2 | 3>('ALL');
  const [toolFilter, setToolFilter] = useState<'ALL' | AssetGenTool>('ALL');
  const [manifestMilestone, setManifestMilestone] = useState<'ALL' | 1 | 2 | 3>('ALL');
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [copiedManifest, setCopiedManifest] = useState(false);

  // Unity 6 Performance & VRAM Budget Simulator state
  const [perfTier, setPerfTier] = useState<PerformanceTargetTier>('120fps-pc');
  const [simCamps, setSimCamps] = useState(4);
  const [simEnemies, setSimEnemies] = useState(80);
  const [optKtx2, setOptKtx2] = useState(true);
  const [optGrdTrim, setOptGrdTrim] = useState(true);
  const [optAnimVat, setOptAnimVat] = useState(true);
  const [optHlodPool, setOptHlodPool] = useState(true);

  const perfResult = useMemo(
    () =>
      evaluatePerfBudget({
        targetTier: perfTier,
        activeCamps: simCamps,
        activeEnemies: simEnemies,
        useKtx2Meshopt: optKtx2,
        useGrdAndTrimSheets: optGrdTrim,
        useAnimLodAndVat: optAnimVat,
        useHlodAndAsyncPool: optHlodPool,
      }),
    [perfTier, simCamps, simEnemies, optKtx2, optGrdTrim, optAnimVat, optHlodPool],
  );

  const worldSeedJson = useMemo(() => {
    const parsedSeed = Number.parseInt(seedNumeric, 10);
    const payload = {
      schemaVersion: 'infinite-flow-world-seed/v1',
      realmName: seedName.trim() || 'Untitled Infinite Flow Realm',
      seed: Number.isFinite(parsedSeed) && parsedSeed >= 0 ? parsedSeed : 40771,
      axes: {
        terrainAndTopology: selectedAxes[0],
        biomeAndAtmosphere: selectedAxes[1],
        architecturalEraKit: selectedAxes[2],
        surfaceAndShaderOverride: selectedAxes[3],
        ecologyAndThreatRoster: selectedAxes[4],
        mainGodMissionRules: selectedAxes[5],
      },
      modularMetricEnvelope: {
        cellMeters: 4.0,
        floorHeightMeters: 3.0,
        wallThicknessMeters: 0.4,
        texelDensityPxPerMeter: 512,
      },
    };
    return JSON.stringify(payload, null, 2);
  }, [seedName, seedNumeric, selectedAxes]);

  const filteredEras = useMemo(() => {
    if (milestoneFilter === 'ALL') return ARCHITECTURAL_ERA_KITS;
    return ARCHITECTURAL_ERA_KITS.filter((era) => era.milestone === milestoneFilter);
  }, [milestoneFilter]);

  const totalKitModels = useMemo(
    () => ARCHITECTURAL_ERA_KITS.reduce((sum, era) => sum + era.totalModels, 0),
    [],
  );

  const manifestTotals = useMemo(() => {
    let trellis = 0;
    let tripo = 0;
    let trim = 0;
    for (const pack of ASSET_PIPELINE_MANIFEST) {
      if (pack.tool === 'TRELLIS.2') trellis += pack.modelCount;
      else if (pack.tool === 'Tripo3D') tripo += pack.modelCount;
      else trim += pack.modelCount;
    }
    return { trellis, tripo, trim, total: trellis + tripo + trim };
  }, []);

  const filteredAssetPacks = useMemo(() => {
    return ASSET_PIPELINE_MANIFEST.filter((pack) => {
      if (toolFilter !== 'ALL' && pack.tool !== toolFilter) return false;
      if (manifestMilestone !== 'ALL' && pack.milestone !== manifestMilestone) return false;
      return true;
    });
  }, [toolFilter, manifestMilestone]);

  const handleCopyManifestJson = async () => {
    const payload = {
      schemaVersion: 'zendaunity-ai-3d-manifest/v1',
      totals: manifestTotals,
      packs: filteredAssetPacks,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedManifest(true);
      window.setTimeout(() => setCopiedManifest(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleAxisChange = (idx: number, value: string) => {
    setSelectedAxes((prev) => prev.map((v, i) => (i === idx ? value : v)));
  };

  const handleCopySeedJson = async () => {
    try {
      await navigator.clipboard.writeText(worldSeedJson);
      setCopiedSeed(true);
      window.setTimeout(() => setCopiedSeed(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadSeedJson = () => {
    const slug = (seedName.trim() || 'world-seed')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const blob = new Blob([worldSeedJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.worldseed.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resolveMatrixPresetForRealm = (realmId: string): string => {
    if (MATRIX_REALM_PRESETS.some((p) => p.id === realmId)) return realmId;
    if (realmId === 'ghost-world' || realmId === 'undead-world') return 'sunken-ash';
    if (realmId === 'orc-world' || realmId === 'primeval-jungle') return 'netherworld';
    if (realmId === 'rule-horror-tower') return 'zombie-megacity';
    if (realmId === 'orbital-derelict') return 'cyberpunk-spire';
    if (realmId === 'frost-clockwork') return 'eldritch-harbor';
    return 'elf-world';
  };

  return (
    <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* Header */}
      <div className="pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
          ProjectTips.md + Doc 11 · {INFINITE_FLOW_REALMS.length} Realm Profiles · {manifestTotals.total} Total 3D Models ({manifestTotals.trellis} TRELLIS.2 · {manifestTotals.tripo} Tripo3D · {manifestTotals.trim} Trim Shells)
        </div>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 dark:text-white">
          Infinite Flow Realms &amp; 3D Asset Kits
        </h1>
        <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400 max-w-3xl">
          Compose 6-axis World Seeds, plan TRELLIS.2 vs. Tripo3D 3D model generation across all milestones, compare realm shader overrides, and audit the 5 architectural era kits locked to a 4m × 3m metric envelope.
        </p>
      </div>

      {/* Section 1: 6-Axis World Seed Composer */}
      <section aria-labelledby="world-seed-composer-heading">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <h2
              id="world-seed-composer-heading"
              className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white"
            >
              6-Axis World Seed Composer
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Mix terrain topology, atmosphere, architectural era, shader override, threat roster, and mission rules into a GitHub-ready JSON seed.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySeedJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              {copiedSeed ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied Seed JSON</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Seed JSON</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadSeedJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download .json</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-6 items-start">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="seed-realm-name"
                  className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                >
                  Realm Name
                </label>
                <input
                  id="seed-realm-name"
                  type="text"
                  value={seedName}
                  onChange={(e) => setSeedName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="seed-numeric-id"
                  className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                >
                  Numeric Seed
                </label>
                <input
                  id="seed-numeric-id"
                  type="text"
                  inputMode="numeric"
                  value={seedNumeric}
                  onChange={(e) => setSeedNumeric(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm tabular-nums rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              {WORLD_SEED_AXES.map((axisDef, idx) => (
                <div key={axisDef.axis}>
                  <label
                    htmlFor={`world-axis-${idx}`}
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                  >
                    {axisDef.axis}
                  </label>
                  <select
                    id={`world-axis-${idx}`}
                    value={selectedAxes[idx]}
                    onChange={(e) => handleAxisChange(idx, e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
                  >
                    {axisDef.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0d121c] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs font-mono text-neutral-500 dark:text-neutral-400">
              <span>worldseed.json</span>
              <span>GitHub Data Asset</span>
            </div>
            <pre className="p-4 overflow-x-auto text-xs font-mono leading-relaxed text-neutral-800 dark:text-neutral-200">
              <code>{worldSeedJson}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Section 2: TRELLIS.2 vs. Tripo3D 3D Asset Generation Manifest */}
      <section aria-labelledby="ai-3d-manifest-heading">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <h2
              id="ai-3d-manifest-heading"
              className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white"
            >
              AI 3D Model Generation Manifest (TRELLIS.2 vs. Tripo3D)
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400 max-w-3xl">
              Route static faction camps, hollow props, melee weapons, and architectural heroes to <strong className="font-semibold text-neutral-900 dark:text-neutral-100">TRELLIS.2</strong> (.glb), rigged Orc/Goblin/Wolf/Boss/T6 creatures and hard-surface firearms to <strong className="font-semibold text-neutral-900 dark:text-neutral-100">Tripo3D</strong> (Quad + Auto-Rig .fbx), and flat walls to shared trim-sheet shells.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyManifestJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            {copiedManifest ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied AssetManifest.json</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy AssetManifest.json</span>
              </>
            )}
          </button>
        </div>

        {/* Summary strip + filter controls */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] p-4 mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div>
              <span className="text-neutral-500 dark:text-neutral-400">TRELLIS.2 (.glb): </span>
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                {manifestTotals.trellis} models
              </span>
            </div>
            <div>
              <span className="text-neutral-500 dark:text-neutral-400">Tripo3D Rigged (.fbx): </span>
              <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                {manifestTotals.tripo} models
              </span>
            </div>
            <div>
              <span className="text-neutral-500 dark:text-neutral-400">Procedural + Trim: </span>
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {manifestTotals.trim} shells
              </span>
            </div>
            <div>
              <span className="text-neutral-500 dark:text-neutral-400">Filtered Total: </span>
              <span className="font-mono font-semibold text-neutral-950 dark:text-white tabular-nums">
                {filteredAssetPacks.reduce((acc, p) => acc + p.modelCount, 0)} models ({filteredAssetPacks.length} packs)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter 3D asset packs by generator tool"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
            >
              {(['ALL', 'TRELLIS.2', 'Tripo3D', 'Procedural + Trim'] as const).map((tool) => (
                <button
                  key={tool}
                  type="button"
                  aria-pressed={toolFilter === tool}
                  onClick={() => setToolFilter(tool)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    toolFilter === tool
                      ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {tool === 'ALL' ? 'All Tools' : tool}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter 3D asset packs by milestone"
              value={String(manifestMilestone)}
              onChange={(e) => {
                const v = e.target.value;
                setManifestMilestone(v === 'ALL' ? 'ALL' : (Number(v) as 1 | 2 | 3));
              }}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200"
            >
              <option value="ALL">All Milestones</option>
              <option value="1">Milestone 1 (Vertical Slice)</option>
              <option value="2">Milestone 2 (Realms Expansion)</option>
              <option value="3">Milestone 3 (Full 5-Era)</option>
            </select>
          </div>
        </div>

        {/* Manifest table */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                <th className="px-4 py-3 w-56">Asset Pack &amp; Bucket</th>
                <th className="px-3 py-3 w-36">Generator &amp; Format</th>
                <th className="px-3 py-3 w-24 text-right">Count / M#</th>
                <th className="px-4 py-3">Models to Generate &amp; Tool Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
              {filteredAssetPacks.map((pack) => {
                const toolTextClass =
                  pack.tool === 'TRELLIS.2'
                    ? 'text-blue-700 dark:text-blue-400'
                    : pack.tool === 'Tripo3D'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400';

                return (
                  <tr
                    key={pack.id}
                    className="hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-neutral-950 dark:text-white">
                        {pack.name}
                      </div>
                      <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                        {pack.bucket}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-top">
                      <div className={`text-xs font-mono font-semibold ${toolTextClass}`}>
                        {pack.tool}
                      </div>
                      <div className="mt-1 text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {pack.exportFormat} · {pack.lod0Budget}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 align-top text-right font-mono text-xs tabular-nums">
                      <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                        {pack.modelCount}
                      </div>
                      <div className="mt-0.5 text-neutral-500 dark:text-neutral-400">
                        M{pack.milestone}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs leading-relaxed">
                      <div className="font-mono text-[11px] text-neutral-800 dark:text-neutral-200">
                        {pack.models.join(' · ')}
                      </div>
                      <div className="mt-1.5 text-neutral-500 dark:text-neutral-400">
                        {pack.rationale}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {/* Interactive Unity 6 Performance & VRAM Budget Simulator */}
        <div
          id="perf-budget-simulator"
          className="mt-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
            <div>
              <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                Doc 12 · Unity 6000.6.7f1 URP Forward+ Performance Simulator
              </div>
              <h3 className="mt-0.5 text-base font-semibold text-neutral-950 dark:text-white">
                Zero-Sacrifice Frame-Time, Crowd &amp; VRAM Budget Estimator
              </h3>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400 max-w-2xl">
                Toggle the four Unity 6 optimizations on or off to compare naive raw AI asset imports against the production KTX2, GPU Resident Drawer, 3-Tier Animation/VAT, and Zero-Hitch Streaming stack.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setOptKtx2(false);
                  setOptGrdTrim(false);
                  setOptAnimVat(false);
                  setOptHlodPool(false);
                }}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
              >
                Naive Raw AI
              </button>
              <button
                type="button"
                onClick={() => {
                  setOptKtx2(true);
                  setOptGrdTrim(true);
                  setOptAnimVat(true);
                  setOptHlodPool(true);
                }}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
              >
                Unity 6 Full Stack
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6 items-start">
            {/* Left: Scene load sliders & 4 optimization switches */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="perf-target-tier"
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                  >
                    Hardware Profile
                  </label>
                  <select
                    id="perf-target-tier"
                    value={perfTier}
                    onChange={(e) => setPerfTier(e.target.value as PerformanceTargetTier)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
                  >
                    <option value="120fps-pc">PC Desktop (120 FPS / 8.3ms)</option>
                    <option value="60fps-mid">Mid-Tier PC (60 FPS / 16.7ms)</option>
                    <option value="60fps-handheld">Handheld / Deck (60 FPS)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="perf-active-camps"
                    className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                  >
                    <span>Active Camps</span>
                    <span className="font-mono text-neutral-900 dark:text-neutral-100 tabular-nums">
                      {simCamps}
                    </span>
                  </label>
                  <input
                    id="perf-active-camps"
                    type="range"
                    min={1}
                    max={8}
                    value={simCamps}
                    onChange={(e) => setSimCamps(Number(e.target.value))}
                    className="w-full accent-blue-600 mt-1"
                  />
                </div>

                <div>
                  <label
                    htmlFor="perf-active-enemies"
                    className="flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
                  >
                    <span>Active Enemies</span>
                    <span className="font-mono text-neutral-900 dark:text-neutral-100 tabular-nums">
                      {simEnemies}
                    </span>
                  </label>
                  <input
                    id="perf-active-enemies"
                    type="range"
                    min={10}
                    max={150}
                    step={5}
                    value={simEnemies}
                    onChange={(e) => setSimEnemies(Number(e.target.value))}
                    className="w-full accent-blue-600 mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    id: 'opt-ktx2',
                    label: 'KTX2 UASTC + Meshopt + Mipmap Stream',
                    detail: 'Cuts AI texture & mesh VRAM by ~75%',
                    active: optKtx2,
                    toggle: () => setOptKtx2((v) => !v),
                  },
                  {
                    id: 'opt-grd',
                    label: 'GPU Resident Drawer + Occlusion + Trim',
                    detail: 'Faction atlases & single-material BRG instancing',
                    active: optGrdTrim,
                    toggle: () => setOptGrdTrim((v) => !v),
                  },
                  {
                    id: 'opt-vat',
                    label: '3-Tier Anim LOD + GPU Skin + VAT Crowds',
                    detail: 'Band 0 <=16 rigged, Band 1 25Hz, Band 2 VAT',
                    active: optAnimVat,
                    toggle: () => setOptAnimVat((v) => !v),
                  },
                  {
                    id: 'opt-hlod',
                    label: 'Camp HLOD + IDeferAgent + BakeMesh Jobs',
                    detail: '1-draw distant camps & <=1.5ms async spawning',
                    active: optHlodPool,
                    toggle: () => setOptHlodPool((v) => !v),
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={opt.active}
                    onClick={opt.toggle}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      opt.active
                        ? 'border-blue-500/60 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        {opt.label}
                      </span>
                      <span
                        className={`text-[11px] font-mono font-semibold shrink-0 ${
                          opt.active
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-neutral-400 dark:text-neutral-500'
                        }`}
                      >
                        {opt.active ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                      {opt.detail}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Live budget KPIs & diagnosis */}
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0d121c] p-4 space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                <div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    Projected Steady Frame Rate
                  </div>
                  <div className="mt-0.5 text-2xl font-mono font-bold tabular-nums text-neutral-950 dark:text-white">
                    {perfResult.projectedFps} FPS{' '}
                    <span className="text-xs font-normal text-neutral-500 dark:text-neutral-400">
                      (target {perfResult.targetFps} FPS · {perfResult.targetFrameMs} ms)
                    </span>
                  </div>
                </div>
                <div
                  className={`text-xs font-mono font-semibold uppercase tracking-wide ${
                    perfResult.status === 'on-budget'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : perfResult.status === 'warning'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {perfResult.status === 'on-budget'
                    ? 'On Budget'
                    : perfResult.status === 'warning'
                      ? 'Near Ceiling'
                      : 'Over Budget'}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                <div>
                  <div className="font-sans text-[11px] text-neutral-500 dark:text-neutral-400">
                    CPU / GPU
                  </div>
                  <div className="mt-0.5 font-semibold text-neutral-900 dark:text-neutral-100">
                    {perfResult.estimatedCpuMs} / {perfResult.estimatedGpuMs} ms
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-neutral-500 dark:text-neutral-400">
                    Resident VRAM
                  </div>
                  <div
                    className={`mt-0.5 font-semibold ${
                      perfResult.estimatedVramMb > perfResult.vramCapMb
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-neutral-900 dark:text-neutral-100'
                    }`}
                  >
                    {perfResult.estimatedVramMb} / {perfResult.vramCapMb} MB
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-neutral-500 dark:text-neutral-400">
                    SetPass / Batches
                  </div>
                  <div className="mt-0.5 font-semibold text-neutral-900 dark:text-neutral-100">
                    {perfResult.estimatedDrawCalls} calls
                  </div>
                </div>
                <div>
                  <div className="font-sans text-[11px] text-neutral-500 dark:text-neutral-400">
                    Max Spawn Hitch
                  </div>
                  <div
                    className={`mt-0.5 font-semibold ${
                      perfResult.worstStreamSpikeMs > 6
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    +{perfResult.worstStreamSpikeMs} ms
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-200/80 dark:border-neutral-800/80 text-xs">
                <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                  VRAM Split: Textures {perfResult.vramBreakdown.texturesMb} MB · Meshes {perfResult.vramBreakdown.meshesMb} MB · Anim/Audio {perfResult.vramBreakdown.animAndAudioMb} MB
                </div>
                <div className="mt-1.5 text-neutral-700 dark:text-neutral-300">
                  <strong className="font-semibold text-neutral-900 dark:text-neutral-100">Diagnosis: </strong>
                  {perfResult.primaryBottleneck}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: 8 Infinite Flow Realm Profiles */}
      <section aria-labelledby="realm-profiles-heading">
        <div className="mb-4">
          <h2
            id="realm-profiles-heading"
            className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white"
          >
            Infinite Flow Realm Profiles ({INFINITE_FLOW_REALMS.length})
          </h2>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Re-skin the 5 core architectural kits with cultural accent packs, shader overrides, and gravity rules. Launch any realm directly in the 24×24 Spatial Matrix Lab.
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                <th className="px-4 py-3 w-48">Realm &amp; Base Era</th>
                <th className="px-4 py-3 w-64">Signature Props</th>
                <th className="px-4 py-3">Shader Override &amp; Hazard Rule</th>
                <th className="px-3 py-3 w-20 text-right">Gravity</th>
                <th className="px-4 py-3 w-36 text-right">Matrix Lab</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
              {INFINITE_FLOW_REALMS.map((realm) => (
                <tr
                  key={realm.id}
                  className="hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 transition-colors"
                >
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-semibold text-neutral-950 dark:text-white">
                      {realm.name}
                    </div>
                    <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      {realm.baseEra}
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                      Seed {realm.recommendedSeed}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    <div>{realm.signatureProps.join(' · ')}</div>
                    <div className="mt-1.5 text-neutral-500 dark:text-neutral-400">
                      Resources: {realm.resourcePool.join(', ')}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top text-xs leading-relaxed">
                    <div className="text-neutral-800 dark:text-neutral-200">{realm.shaderOverride}</div>
                    <div className="mt-1 text-neutral-500 dark:text-neutral-400">{realm.hazardRule}</div>
                  </td>
                  <td className="px-3 py-3.5 align-top text-right font-mono text-xs font-medium text-neutral-800 dark:text-neutral-200 tabular-nums whitespace-nowrap">
                    {realm.gravityScale.toFixed(2)}×
                  </td>
                  <td className="px-4 py-3.5 align-top text-right">
                    <button
                      type="button"
                      onClick={() =>
                        onLoadRealmInMatrix(
                          resolveMatrixPresetForRealm(realm.id),
                          realm.recommendedSeed,
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-md hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap"
                    >
                      <span>Open Matrix</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: 5 Architectural Eras & Metric Envelope */}
      <section aria-labelledby="era-kits-heading">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <h2
              id="era-kits-heading"
              className="text-xl font-semibold tracking-tight text-neutral-950 dark:text-white"
            >
              5 Architectural Era Kits ({totalKitModels} TRELLIS.2 Modular Models)
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Staggered production schedule across 3 milestones. Every module conforms to the shared metric envelope so walls, seam-hiders, roofs, and doors snap cleanly across eras.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter architectural kits by milestone"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
          >
            {(['ALL', 1, 2, 3] as const).map((ms) => (
              <button
                key={String(ms)}
                type="button"
                aria-pressed={milestoneFilter === ms}
                onClick={() => setMilestoneFilter(ms)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  milestoneFilter === ms
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                {ms === 'ALL' ? 'All Milestones' : `Milestone ${ms}`}
              </button>
            ))}
          </div>
        </div>

        {/* Era kit cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredEras.map((era) => (
            <article
              key={era.id}
              className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] p-5"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                <div>
                  <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
                    {era.name}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    {era.useCases}
                  </p>
                </div>
                <div className="text-right text-xs font-mono text-neutral-600 dark:text-neutral-300 tabular-nums shrink-0">
                  <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                    {era.totalModels} models
                  </div>
                  <div className="text-neutral-500 dark:text-neutral-400">
                    Milestone {era.milestone}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {era.categories.map((cat) => (
                  <div key={cat.label}>
                    <div className="flex items-center justify-between text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      <span>{cat.label}</span>
                      <span className="font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {cat.count}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {cat.items.join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>

        {/* Locked Metric Envelope Spec */}
        <div className="mt-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70">
            <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Locked Modular Metric Envelope (All 5 Architectural Eras)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200/80 dark:divide-neutral-800/80">
            {METRIC_SPECS.map((spec) => (
              <div key={spec.parameter} className="px-5 py-3.5">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  {spec.parameter}
                </div>
                <div className="mt-1 text-xs font-mono font-medium text-neutral-900 dark:text-neutral-100 tabular-nums">
                  {spec.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

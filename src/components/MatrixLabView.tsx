import { useMemo, useState } from 'react';
import { Check, Copy, Dices, Download, RotateCcw } from 'lucide-react';
import {
  BIOME_NAMES,
  ERA_NAMES,
  FACING_LABELS,
  FACTION_NAMES,
  MATRIX_CELL_SIZE,
  MATRIX_FLOOR_HEIGHT,
  MATRIX_GRID_SIZE,
  MATRIX_LAYER0_Y,
  MATRIX_REALM_PRESETS,
  MATRIX_SEA_LEVEL,
  StratumFlags,
  ZONE_NAMES,
  ZoneCode,
  buildWorldConfigJson,
  encodeSurfaceCellHex,
  formatStratumFlags,
  generateRealmQuestSites,
  generateWorldMatrix,
  resolveCellObjects,
  unpackStyle,
  unpackSubCell,
  type MatrixViewLayer,
  type RealmQuestSite,
  type SurfaceCell,
} from '../utils/spatialMatrix';

interface MatrixLabViewProps {
  presetId: string;
  worldSeed: number;
  onSelectPreset: (presetId: string) => void;
  onChangeSeed: (seed: number) => void;
}

const LAYER_OPTIONS: { id: MatrixViewLayer; label: string }[] = [
  { id: 'all', label: 'All Strata' },
  { id: 'surface', label: 'Surface' },
  { id: 'underwater', label: 'Underwater' },
  { id: 'underground', label: 'Underground' },
  { id: 'foliage', label: 'Foliage Mask' },
];

const QUICK_POINTS: { label: string; x: number; z: number }[] = [
  { label: 'Dry City Lot (4,5)', x: 4, z: 5 },
  { label: 'River Bridge (12,8)', x: 12, z: 8 },
  { label: 'Sunken City (17,16)', x: 17, z: 16 },
  { label: 'Cave Entry (7,15)', x: 7, z: 15 },
  { label: 'Layer 0 Boss (9,17)', x: 9, z: 17 },
];

function getCellVisual(cell: SurfaceCell, layer: MatrixViewLayer): {
  bgClass: string;
  symbol: string;
  dimmed: boolean;
} {
  const hasBridge = (cell.stratum & StratumFlags.HasBridge) !== 0;
  const hasEntrance = (cell.stratum & StratumFlags.HasEntrance) !== 0;
  const hasUnderground = (cell.stratum & StratumFlags.HasUnderground) !== 0;
  const isUnderwater = (cell.stratum & StratumFlags.IsUnderwater) !== 0;

  let dimmed = false;
  if (layer === 'surface' && isUnderwater && !hasBridge) dimmed = true;
  if (layer === 'underwater' && !isUnderwater) dimmed = true;
  if (layer === 'underground' && !hasUnderground) dimmed = true;
  if (layer === 'foliage' && cell.foliageMask < 0.5) dimmed = true;

  if (layer === 'foliage') {
    return {
      bgClass:
        cell.foliageMask > 0.5
          ? 'bg-emerald-600 dark:bg-emerald-500 text-white'
          : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500',
      symbol: cell.foliageMask > 0.5 && (cell.cellSeed >>> 0) % 5 === 0 ? 'T' : '',
      dimmed: false,
    };
  }

  if (layer === 'underground') {
    if (hasEntrance) {
      return { bgClass: 'bg-purple-700 text-white', symbol: 'E', dimmed: false };
    }
    if (hasUnderground) {
      const sub = unpackSubCell(cell.subLayer0);
      return {
        bgClass: sub.specialTag === 3 ? 'bg-red-700 text-white' : 'bg-purple-500 text-white',
        symbol: sub.specialTag === 3 ? 'X' : 'U',
        dimmed: false,
      };
    }
    return { bgClass: 'bg-neutral-200/70 dark:bg-neutral-800/60 text-transparent', symbol: '', dimmed: true };
  }

  if (hasBridge) {
    return { bgClass: 'bg-amber-600 dark:bg-amber-500 text-white', symbol: 'B', dimmed };
  }
  if (hasEntrance) {
    return { bgClass: 'bg-purple-700 dark:bg-purple-600 text-white', symbol: 'E', dimmed };
  }
  if (cell.zone === ZoneCode.CityLot) {
    return isUnderwater
      ? { bgClass: 'bg-teal-700 dark:bg-teal-600 text-white', symbol: 'S', dimmed }
      : { bgClass: 'bg-slate-700 dark:bg-slate-500 text-white', symbol: 'L', dimmed };
  }
  if (cell.zone === ZoneCode.Road) {
    return { bgClass: 'bg-amber-200 dark:bg-amber-700/80 text-amber-950 dark:text-amber-100', symbol: '·', dimmed };
  }
  if (isUnderwater) {
    return { bgClass: 'bg-sky-600 dark:bg-sky-700 text-sky-50', symbol: hasUnderground ? 'U' : '', dimmed };
  }
  if (hasUnderground) {
    return { bgClass: 'bg-purple-500/85 dark:bg-purple-500 text-white', symbol: 'U', dimmed };
  }
  if (cell.zone === ZoneCode.Buffer) {
    return { bgClass: 'bg-stone-300 dark:bg-stone-700 text-stone-700 dark:text-stone-300', symbol: '', dimmed };
  }

  // Elevation shading for wilderness
  if (cell.elevation >= 20) {
    return { bgClass: 'bg-emerald-800/80 dark:bg-emerald-800 text-emerald-100', symbol: '', dimmed };
  }
  if (cell.elevation >= 14) {
    return { bgClass: 'bg-emerald-600/70 dark:bg-emerald-700/80 text-emerald-950 dark:text-emerald-100', symbol: '', dimmed };
  }
  return { bgClass: 'bg-emerald-500/45 dark:bg-emerald-900/80 text-emerald-950 dark:text-emerald-100', symbol: '', dimmed };
}

export function MatrixLabView({
  presetId,
  worldSeed,
  onSelectPreset,
  onChangeSeed,
}: MatrixLabViewProps) {
  const [layer, setLayer] = useState<MatrixViewLayer>('all');
  const [selectedCoord, setSelectedCoord] = useState<{ x: number; z: number }>({ x: 4, z: 5 });
  const [seedInput, setSeedInput] = useState(String(worldSeed));
  const [seedError, setSeedError] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);
  const [clearedSites, setClearedSites] = useState<Record<string, boolean>>({});

  const preset = useMemo(
    () => MATRIX_REALM_PRESETS.find((p) => p.id === presetId) ?? MATRIX_REALM_PRESETS[0],
    [presetId],
  );

  // Keep text field synced when preset/external seed changes
  const activeSeedText = seedInput;

  const cells = useMemo(() => generateWorldMatrix(worldSeed, preset), [worldSeed, preset]);
  const questSites = useMemo(
    () => generateRealmQuestSites(worldSeed, cells, preset),
    [worldSeed, cells, preset],
  );
  const questSiteByCoord = useMemo(() => {
    const map = new Map<string, RealmQuestSite>();
    for (const site of questSites) {
      map.set(`${site.x}-${site.z}`, site);
    }
    return map;
  }, [questSites]);

  const selectedQuestSite = useMemo(
    () => questSiteByCoord.get(`${selectedCoord.x}-${selectedCoord.z}`) ?? null,
    [questSiteByCoord, selectedCoord],
  );

  const earnedRewardPoints = useMemo(
    () =>
      questSites.reduce(
        (sum, site) => (clearedSites[site.id] ? sum + site.rewardPoints : sum),
        0,
      ),
    [questSites, clearedSites],
  );

  const toggleSiteCleared = (siteId: string) => {
    setClearedSites((prev) => ({ ...prev, [siteId]: !prev[siteId] }));
  };

  const selectedCell = useMemo(
    () => cells[selectedCoord.z * MATRIX_GRID_SIZE + selectedCoord.x] ?? cells[0],
    [cells, selectedCoord],
  );

  const summaryStats = useMemo(() => {
    let dryLots = 0;
    let sunkenLots = 0;
    let bridges = 0;
    let underground = 0;
    let foliageEligible = 0;

    for (const c of cells) {
      const submerged = (c.stratum & StratumFlags.IsUnderwater) !== 0;
      if (c.zone === ZoneCode.CityLot) {
        if (submerged) sunkenLots++;
        else dryLots++;
      }
      if ((c.stratum & StratumFlags.HasBridge) !== 0) bridges++;
      if ((c.stratum & StratumFlags.HasUnderground) !== 0) underground++;
      if (c.foliageMask > 0.5) foliageEligible++;
    }

    return { dryLots, sunkenLots, bridges, underground, foliageEligible };
  }, [cells]);

  const decodedStyle = useMemo(
    () => unpackStyle(selectedCell.biomeAndStyle),
    [selectedCell.biomeAndStyle],
  );

  const decodedSub = useMemo(
    () => unpackSubCell(selectedCell.subLayer0),
    [selectedCell.subLayer0],
  );

  const cellHex = useMemo(() => encodeSurfaceCellHex(selectedCell), [selectedCell]);
  const hexBytes = useMemo(() => cellHex.split(' '), [cellHex]);

  const resolvedObjects = useMemo(
    () => resolveCellObjects(selectedCell, preset),
    [selectedCell, preset],
  );

  const handlePresetChange = (nextId: string) => {
    onSelectPreset(nextId);
    const nextPreset = MATRIX_REALM_PRESETS.find((p) => p.id === nextId);
    if (nextPreset) {
      onChangeSeed(nextPreset.defaultSeed);
      setSeedInput(String(nextPreset.defaultSeed));
      setSeedError('');
    }
  };

  const handleSeedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = activeSeedText.trim();
    if (!trimmed || !/^\d+$/.test(trimmed)) {
      setSeedError('Enter a valid non-negative integer seed.');
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 4294967295) {
      setSeedError('Seed must be a 32-bit unsigned integer (0 to 4294967295).');
      return;
    }
    setSeedError('');
    onChangeSeed(parsed);
  };

  const handleRandomSeed = () => {
    const next = Math.floor(Math.random() * 900000) + 10000;
    onChangeSeed(next);
    setSeedInput(String(next));
    setSeedError('');
  };

  const handleResetPreset = () => {
    onChangeSeed(preset.defaultSeed);
    setSeedInput(String(preset.defaultSeed));
    setSeedError('');
    setLayer('all');
    setSelectedCoord({ x: 4, z: 5 });
    setClearedSites({});
  };

  const handleCopyWorldConfig = async () => {
    const json = buildWorldConfigJson(worldSeed, preset);
    try {
      await navigator.clipboard.writeText(json);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadWorldConfig = () => {
    const json = buildWorldConfigJson(worldSeed, preset);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `WorldConfig_${preset.id}_${worldSeed}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
            ProjectTips.md · 24×24 Local World ({MATRIX_GRID_SIZE * MATRIX_CELL_SIZE}m × {MATRIX_GRID_SIZE * MATRIX_CELL_SIZE}m) · 16-Byte SurfaceCell + 1-Byte SubLayer0
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-950 dark:text-white">
            Spatial Matrix Lab
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyWorldConfig}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            {copiedJson ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied JSON</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy WorldConfig</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadWorldConfig}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download WorldConfig JSON</span>
          </button>
        </div>
      </div>

      {/* Controls bar */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="matrix-realm-preset"
              className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
            >
              Realm Preset
            </label>
            <select
              id="matrix-realm-preset"
              value={preset.id}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
            >
              {MATRIX_REALM_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleSeedSubmit} className="flex items-end gap-2">
            <div>
              <label
                htmlFor="matrix-world-seed"
                className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
              >
                World Seed (uint32)
              </label>
              <input
                id="matrix-world-seed"
                type="text"
                inputMode="numeric"
                value={activeSeedText}
                onChange={(e) => {
                  setSeedInput(e.target.value);
                  if (seedError) setSeedError('');
                }}
                className="w-32 px-3 py-2 font-mono text-xs sm:text-sm tabular-nums rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={handleRandomSeed}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              <Dices className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Random</span>
            </button>
            <button
              type="button"
              onClick={handleResetPreset}
              aria-label="Reset matrix lab"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </form>
        </div>

        {/* Stratum filter */}
        <div>
          <div className="text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
            Stratum Layer Filter
          </div>
          <div
            role="group"
            aria-label="Stratum layer filter"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
          >
            {LAYER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={layer === opt.id}
                onClick={() => setLayer(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  layer === opt.id
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {seedError && (
        <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
          {seedError}
        </p>
      )}

      {/* Main 2-column workspace: Grid + Inspector */}
      <div className="mt-6 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] gap-8 items-start">
        {/* Left: Interactive 24x24 Matrix */}
        <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                {preset.label} — {preset.dryCityName} &amp; {preset.sunkenCityName}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5">
                Dry Lots: {summaryStats.dryLots} · Sunken Lots: {summaryStats.sunkenLots} · Bridges: {summaryStats.bridges} · Layer 0 Cells: {summaryStats.underground} · Foliage Eligible: {summaryStats.foliageEligible}
              </p>
            </div>
            <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
              Sea Level {MATRIX_SEA_LEVEL.toFixed(1)}m · Cell {MATRIX_CELL_SIZE.toFixed(0)}m
            </div>
          </div>

          {/* Quick Jump Coordinates */}
          <div className="flex flex-wrap items-center gap-1.5 mb-4">
            <span className="text-xs text-neutral-500 dark:text-neutral-400 mr-1">Inspect sample:</span>
            {QUICK_POINTS.map((pt) => {
              const active = selectedCoord.x === pt.x && selectedCoord.z === pt.z;
              return (
                <button
                  key={pt.label}
                  type="button"
                  onClick={() => setSelectedCoord({ x: pt.x, z: pt.z })}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    active
                      ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  {pt.label}
                </button>
              );
            })}
          </div>

          {/* 24x24 grid */}
          <div className="overflow-x-auto pb-1">
            <div
              role="grid"
              aria-label="24 by 24 spatial world matrix"
              className="grid gap-[2px] min-w-[480px] max-w-[536px] mx-auto"
              style={{ gridTemplateColumns: `repeat(${MATRIX_GRID_SIZE}, minmax(0, 1fr))` }}
            >
              {cells.map((cell) => {
                const isSelected = cell.x === selectedCoord.x && cell.z === selectedCoord.z;
                const { bgClass, symbol, dimmed } = getCellVisual(cell, layer);
                const questSite = questSiteByCoord.get(`${cell.x}-${cell.z}`);
                const isCleared = questSite ? Boolean(clearedSites[questSite.id]) : false;
                const zoneName = ZONE_NAMES[cell.zone];
                const cellBg =
                  questSite && !dimmed
                    ? isCleared
                      ? 'bg-emerald-700 text-white'
                      : questSite.tier === 'Main Quest'
                        ? 'bg-red-700 text-white'
                        : questSite.tier === 'Hidden Quest'
                          ? 'bg-indigo-700 text-white'
                          : 'bg-orange-600 text-white'
                    : bgClass;
                const displaySymbol = questSite ? questSite.code : symbol;
                return (
                  <button
                    key={`${cell.x}-${cell.z}`}
                    type="button"
                    onClick={() => setSelectedCoord({ x: cell.x, z: cell.z })}
                    aria-label={`Cell (${cell.x}, ${cell.z}) ${questSite ? `${questSite.name}, ` : ''}${zoneName}, elevation ${cell.elevation.toFixed(1)}m`}
                    aria-pressed={isSelected}
                    className={`aspect-square rounded-[2px] flex items-center justify-center font-mono text-[9px] font-semibold leading-none transition-transform focus-visible:outline-2 focus-visible:outline-blue-600 ${cellBg} ${
                      dimmed ? 'opacity-20' : 'opacity-100'
                    } ${
                      isSelected
                        ? 'ring-2 ring-blue-600 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-[#0f1520] scale-110 z-10'
                        : 'hover:opacity-90'
                    }`}
                  >
                    {displaySymbol}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Crisp Legend */}
          <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-neutral-600 dark:text-neutral-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-slate-700 inline-block" aria-hidden="true" />
              Dry City Lot (L)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-teal-700 inline-block" aria-hidden="true" />
              Sunken City (S)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-amber-600 inline-block" aria-hidden="true" />
              River Bridge (B)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-amber-200 border border-amber-400 inline-block" aria-hidden="true" />
              Road
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-sky-600 inline-block" aria-hidden="true" />
              Underwater Basin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-purple-700 inline-block" aria-hidden="true" />
              Cave Entry (E) / Layer 0 (U)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-emerald-600/75 inline-block" aria-hidden="true" />
              Wilderness
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-orange-600 inline-block" aria-hidden="true" />
              Branch Camp (O/G)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-red-700 inline-block" aria-hidden="true" />
              Main Boss Cave (W)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-indigo-700 inline-block" aria-hidden="true" />
              Hidden Shrine (H)
            </span>
          </div>

          {/* Main God Mission Graph & Faction Camps */}
          <div className="mt-5 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Main God Mission Graph &amp; Stamped Faction Camps
                </h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Click any camp to inspect its Jigsaw modules, or toggle clearance to preview dynamic world-state reactivity.
                </p>
              </div>
              <div className="text-xs font-mono text-neutral-700 dark:text-neutral-300 tabular-nums">
                Earned: {earnedRewardPoints.toLocaleString()} Reward Pts
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {questSites.map((site) => {
                const isSelected = selectedCoord.x === site.x && selectedCoord.z === site.z;
                const isCleared = Boolean(clearedSites[site.id]);
                return (
                  <div
                    key={site.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 dark:border-blue-500'
                        : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCoord({ x: site.x, z: site.z })}
                        className="text-left min-w-0"
                      >
                        <div className="text-xs font-semibold text-neutral-950 dark:text-white flex items-center gap-1.5">
                          <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                            [{site.code}]
                          </span>
                          <span className={isCleared ? 'line-through text-neutral-400 dark:text-neutral-500' : ''}>
                            {site.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                          {site.tier} · {site.plotGrade}-Rank · +{site.rewardPoints} Pts · ({site.x}, {site.z})
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSiteCleared(site.id)}
                        aria-pressed={isCleared}
                        className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                          isCleared
                            ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                            : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        {isCleared ? 'Cleared' : 'Mark Cleared'}
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {isCleared ? `Reactivity Active: ${site.clearEffect}` : site.objective}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: 16-Byte Cell & Pass 6 Inspector */}
        <aside
          aria-label="Selected cell inspector"
          className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] divide-y divide-neutral-200 dark:divide-neutral-800"
        >
          {/* Cell coordinate header */}
          <div className="p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-neutral-950 dark:text-white tabular-nums">
                Cell ({selectedCell.x}, {selectedCell.z})
              </h2>
              <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                World ({selectedCell.x * MATRIX_CELL_SIZE}m, {selectedCell.z * MATRIX_CELL_SIZE}m)
              </span>
            </div>
            <div className="mt-1.5 text-xs text-neutral-600 dark:text-neutral-300">
              {ZONE_NAMES[selectedCell.zone]} · {formatStratumFlags(selectedCell.stratum).join(' | ')}
            </div>
          </div>

          {/* 16-Byte Struct Hex Dump */}
          <div className="p-5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                16-Byte SurfaceCell Packed Hex (Little-Endian)
              </h3>
              <span className="text-[11px] font-mono text-neutral-500 tabular-nums">16 bytes</span>
            </div>
            <div className="grid grid-cols-8 gap-1 font-mono text-[11px] tabular-nums">
              {hexBytes.map((byte, idx) => (
                <div
                  key={idx}
                  title={`Byte offset ${idx}`}
                  className={`px-1.5 py-1 text-center rounded border ${
                    idx < 4
                      ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                      : idx < 8
                        ? 'border-sky-200 dark:border-sky-800/70 bg-sky-50/60 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                        : idx < 10
                          ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                          : idx < 12
                            ? 'border-purple-200 dark:border-purple-800/70 bg-purple-50/60 dark:bg-purple-950/30 text-purple-900 dark:text-purple-200'
                            : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200'
                  }`}
                >
                  {byte}
                </div>
              ))}
            </div>
            <div className="mt-2 text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
              0–3 Elevation · 4–7 Water · 8–9 Stratum/Zone · 10–11 Style · 12–15 Seed
            </div>
          </div>

          {/* Decoded Struct Fields */}
          <div className="p-5">
            <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-3">
              Decoded Struct Fields
            </h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Elevation (float32)</dt>
                <dd className="font-mono font-medium text-neutral-900 dark:text-neutral-100 tabular-nums">
                  {selectedCell.elevation.toFixed(2)} m
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">WaterLevel (float32)</dt>
                <dd className="font-mono font-medium text-neutral-900 dark:text-neutral-100 tabular-nums">
                  {selectedCell.waterLevel.toFixed(2)} m
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Biome (6-bit)</dt>
                <dd className="font-mono font-medium text-neutral-900 dark:text-neutral-100">
                  {BIOME_NAMES[decodedStyle.biome] ?? `Biome_${decodedStyle.biome}`} ({decodedStyle.biome})
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Era Kit (5-bit)</dt>
                <dd className="font-mono font-medium text-neutral-900 dark:text-neutral-100">
                  {ERA_NAMES[decodedStyle.era] ?? `Era_${decodedStyle.era}`} ({decodedStyle.era})
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">Faction (5-bit)</dt>
                <dd className="font-mono font-medium text-neutral-900 dark:text-neutral-100">
                  {FACTION_NAMES[decodedStyle.faction] ?? `Faction_${decodedStyle.faction}`}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500 dark:text-neutral-400">FoliageMask / Facing</dt>
                <dd className="font-mono font-medium text-neutral-900 dark:text-neutral-100 tabular-nums">
                  {selectedCell.foliageMask.toFixed(1)} · {FACING_LABELS[selectedCell.facing]}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-neutral-500 dark:text-neutral-400">CellSeed (uint32)</dt>
                <dd className="font-mono font-medium text-neutral-900 dark:text-neutral-100 tabular-nums">
                  0x{selectedCell.cellSeed.toString(16).padStart(8, '0').toUpperCase()} ({selectedCell.cellSeed})
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-neutral-500 dark:text-neutral-400">
                  SubLayer0 (1-byte @ Y={MATRIX_LAYER0_Y.toFixed(1)}m)
                </dt>
                <dd className="font-mono font-medium text-neutral-900 dark:text-neutral-100 tabular-nums">
                  0x{selectedCell.subLayer0.toString(16).padStart(2, '0').toUpperCase()} · {decodedSub.subTypeName} · Openings {decodedSub.openingsBinary} · {decodedSub.specialName}
                </dd>
              </div>
            </dl>
          </div>

          {/* Pass 6 Deterministic 3D Object Resolution */}
          <div className="p-5">
            <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2.5">
              Pass 6 Deterministic 3D Object Resolution
            </h3>
            <ul className="space-y-2">
              {resolvedObjects.map((obj, idx) => (
                <li
                  key={idx}
                  className="text-xs font-mono leading-relaxed text-neutral-800 dark:text-neutral-200 bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200/80 dark:border-neutral-800 rounded-md px-3 py-2"
                >
                  {obj}
                </li>
              ))}
            </ul>
            {selectedQuestSite && (
              <div className="mt-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Jigsaw Camp Blueprint: {selectedQuestSite.name} ({selectedQuestSite.plotGrade}-Rank)
                </div>
                <p className="mt-1 text-[11px] font-mono text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {selectedQuestSite.jigsawModules.join(' · ')}
                </p>
                <p className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  On Clear: {selectedQuestSite.clearEffect}
                </p>
              </div>
            )}
            <p className="mt-3 text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
              Floor height {MATRIX_FLOOR_HEIGHT.toFixed(1)}m · Gravity scale {preset.gravityScale.toFixed(2)}× · Weathering: {preset.weatheringPreset}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}

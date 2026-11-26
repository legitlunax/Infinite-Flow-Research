import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Dices, RotateCcw } from 'lucide-react';
import {
  BIOME_TERRAIN_DEFINITIONS,
  evaluateBiomeGameplayImpact,
  generateBiomeBasinPreview,
  getBiomeTerrainById,
  isBiomeModified,
  serializeBiomeProfileJson,
  type BasinPreviewCellKind,
  type BiomeCategoryFilter,
  type BiomeEnvironmentalModifiers,
  type BiomeTerrainId,
} from '../utils/biomeModifiers';

interface MatrixBiomesSectionProps {
  worldSeed: number;
  activeMatrixBiomeId: BiomeTerrainId;
  modifierMap: Record<BiomeTerrainId, BiomeEnvironmentalModifiers>;
  onChangeModifiers: (
    biomeId: BiomeTerrainId,
    patch: Partial<BiomeEnvironmentalModifiers>,
  ) => void;
  onResetBiome: (biomeId: BiomeTerrainId) => void;
  onApplyToMatrix: (biomeId: BiomeTerrainId) => void;
  onRandomSeed: () => void;
}

const PREVIEW_GRID_SIZE = 12;

export function MatrixBiomesSection({
  worldSeed,
  activeMatrixBiomeId,
  modifierMap,
  onChangeModifiers,
  onResetBiome,
  onApplyToMatrix,
  onRandomSeed,
}: MatrixBiomesSectionProps) {
  const [selectedBiomeId, setSelectedBiomeId] = useState<BiomeTerrainId>('mud-lakes');
  const [filterGroup, setFilterGroup] = useState<BiomeCategoryFilter>('all');
  const [copiedProfile, setCopiedProfile] = useState(false);

  const visibleBiomes = useMemo(() => {
    if (filterGroup === 'all') return BIOME_TERRAIN_DEFINITIONS;
    return BIOME_TERRAIN_DEFINITIONS.filter((b) => b.filterGroup === filterGroup);
  }, [filterGroup]);

  const selectedBiome = useMemo(
    () => getBiomeTerrainById(selectedBiomeId),
    [selectedBiomeId],
  );

  const currentMods = modifierMap[selectedBiome.id] ?? selectedBiome.defaults;
  const modified = useMemo(
    () => isBiomeModified(selectedBiome, currentMods),
    [selectedBiome, currentMods],
  );
  const impact = useMemo(
    () => evaluateBiomeGameplayImpact(currentMods),
    [currentMods],
  );

  const previewCells = useMemo(
    () => generateBiomeBasinPreview(worldSeed, selectedBiome.id, currentMods, PREVIEW_GRID_SIZE),
    [worldSeed, selectedBiome.id, currentMods],
  );

  const previewCounts = useMemo(() => {
    const counts: Record<BasinPreviewCellKind, number> = {
      deep: 0,
      shallow: 0,
      stepping: 0,
      shore: 0,
      canopy: 0,
    };
    for (const c of previewCells) {
      counts[c.kind] += 1;
    }
    return counts;
  }, [previewCells]);

  const handleCopyBiomeJson = async () => {
    const json = serializeBiomeProfileJson(selectedBiome, currentMods, worldSeed);
    try {
      await navigator.clipboard.writeText(json);
      setCopiedProfile(true);
      window.setTimeout(() => setCopiedProfile(false), 1800);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const isAppliedToMatrix = activeMatrixBiomeId === selectedBiome.id;

  const getPreviewCellStyle = (kind: BasinPreviewCellKind): { backgroundColor: string; opacity?: number } => {
    switch (kind) {
      case 'deep':
        return { backgroundColor: selectedBiome.deepColorHex };
      case 'shallow':
        return { backgroundColor: selectedBiome.surfaceColorHex };
      case 'stepping':
        return { backgroundColor: '#D97706' };
      case 'canopy':
        return { backgroundColor: '#166534' };
      case 'shore':
      default:
        return { backgroundColor: '#A8A29E', opacity: 0.45 };
    }
  };

  return (
    <section
      aria-label="Procedural biomes and environmental modifiers"
      className="mt-6 grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[270px_minmax(0,1fr)_320px] gap-6 items-start"
    >
      {/* Left Rail: Biome Terrain Catalog */}
      <aside
        aria-label="Procedural terrain catalog"
        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] overflow-hidden"
      >
        <div className="p-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="text-xs font-semibold text-neutral-900 dark:text-white">
            Procedural Terrain Types
          </div>
          <div
            role="group"
            aria-label="Filter terrain types"
            className="mt-2.5 grid grid-cols-3 gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
          >
            {(
              [
                { id: 'all', label: 'All (6)' },
                { id: 'traversal', label: 'Traversal' },
                { id: 'hazard', label: 'Hazards' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={filterGroup === opt.id}
                onClick={() => setFilterGroup(opt.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  filterGroup === opt.id
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <nav aria-label="Biome terrain definitions" className="divide-y divide-neutral-200/70 dark:divide-neutral-800/70">
          {visibleBiomes.map((biome) => {
            const isSelected = biome.id === selectedBiome.id;
            const isActive = biome.id === activeMatrixBiomeId;
            const isTuned = isBiomeModified(biome, modifierMap[biome.id] ?? biome.defaults);
            return (
              <button
                key={biome.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedBiomeId(biome.id)}
                className={`w-full text-left px-4 py-3 transition-colors ${
                  isSelected
                    ? 'bg-blue-50/70 dark:bg-blue-500/15'
                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: biome.surfaceColorHex }}
                      aria-hidden="true"
                    />
                    <span
                      className={`text-sm font-semibold truncate ${
                        isSelected
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-neutral-900 dark:text-neutral-100'
                      }`}
                    >
                      {biome.name}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">
                    [{biome.matrixSymbol}]
                  </span>
                </div>
                <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 truncate">
                  {biome.biomeRegion} · {biome.releaseTier}
                </div>
                {(isActive || isTuned) && (
                  <div className="mt-1 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                    {[isActive ? 'Applied on Matrix' : null, isTuned ? 'Custom Modifiers' : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Center Column: Definition + Interactive Environmental Modifiers */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] divide-y divide-neutral-200 dark:divide-neutral-800">
        {/* Biome Header & Actions */}
        <div className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                {selectedBiome.biomeRegion} · {impact.traversalClass} · Sources: {selectedBiome.sourceDocs.join(', ')}
              </div>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-neutral-950 dark:text-white flex items-center gap-2.5">
                <span
                  className="w-3.5 h-3.5 rounded-[3px] shrink-0"
                  style={{ backgroundColor: selectedBiome.surfaceColorHex }}
                  aria-hidden="true"
                />
                <span>{selectedBiome.name}</span>
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300 max-w-2xl">
                {selectedBiome.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyBiomeJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
              >
                {copiedProfile ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Copied JSON</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Biome JSON</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onResetBiome(selectedBiome.id)}
                disabled={!modified}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyToMatrix(selectedBiome.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
              >
                <span>{isAppliedToMatrix ? 'Inspect on Spatial Matrix' : 'Apply to Spatial Matrix'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Unboxed Quantitative Gameplay Impact Strip */}
          <div className="mt-5 pt-4 border-t border-neutral-200/80 dark:border-neutral-800/80 grid grid-cols-2 sm:grid-cols-5 gap-y-3 divide-x divide-neutral-200/80 dark:divide-neutral-800/80">
            <div className="pr-3">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Walk Speed</div>
              <div className="mt-0.5 text-base font-semibold font-mono tabular-nums text-neutral-950 dark:text-white">
                {impact.effectiveWalkSpeedMs.toFixed(2)} m/s
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                {impact.effectiveSprintSpeedMs !== null
                  ? `Sprint ${impact.effectiveSprintSpeedMs.toFixed(1)} m/s`
                  : 'Sprint disabled'}
              </div>
            </div>
            <div className="px-3">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Alert Radius</div>
              <div className="mt-0.5 text-base font-semibold font-mono tabular-nums text-neutral-950 dark:text-white">
                {impact.alertSoundRadiusM} m
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                +{currentMods.audioRadiusDeltaM} m surface noise
              </div>
            </div>
            <div className="px-3">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Track Lifetime</div>
              <div className="mt-0.5 text-base font-semibold font-mono tabular-nums text-neutral-950 dark:text-white">
                {impact.footprintLifetimeSec} s
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                {currentMods.footprintPersistenceMultiplier.toFixed(1)}× baseline
              </div>
            </div>
            <div className="px-3">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Sightline Cap</div>
              <div className="mt-0.5 text-base font-semibold font-mono tabular-nums text-neutral-950 dark:text-white">
                {impact.sightlineCeilingM} m
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                Fog {currentMods.fogCutoffMeters} m
              </div>
            </div>
            <div className="pl-3">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {selectedBiome.statusEffectName === 'None' ? 'Exposure' : selectedBiome.statusEffectName}
              </div>
              <div className="mt-0.5 text-base font-semibold font-mono tabular-nums text-neutral-950 dark:text-white">
                {impact.timeToStatusTriggerSec !== null
                  ? `${impact.timeToStatusTriggerSec} s`
                  : impact.timeToLethalSec !== null
                    ? `${impact.timeToLethalSec} s`
                    : 'Non-lethal'}
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                {currentMods.hazardDps > 0 ? `${currentMods.hazardDps.toFixed(1)} HP/s` : '0.0 HP/s'}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Environmental Modifiers Controls */}
        <div className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Environmental &amp; Procedural Modifiers
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Tune movement drag, acoustics, fog cutoff, toxicity, and basin generation density in real time.
              </p>
            </div>
            {modified && (
              <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                Modified from research defaults
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            {/* Movement Speed */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-move-speed" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Movement Speed Multiplier
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {currentMods.moveSpeedMultiplier.toFixed(2)}×
                </span>
              </div>
              <input
                id="mod-move-speed"
                type="range"
                min={0.3}
                max={1.25}
                step={0.05}
                value={currentMods.moveSpeedMultiplier}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    moveSpeedMultiplier: Number.parseFloat(e.target.value),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Audio Alert Delta */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-audio-delta" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Audio Alert Radius Delta
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  +{currentMods.audioRadiusDeltaM} m
                </span>
              </div>
              <input
                id="mod-audio-delta"
                type="range"
                min={0}
                max={45}
                step={1}
                value={currentMods.audioRadiusDeltaM}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    audioRadiusDeltaM: Number.parseInt(e.target.value, 10),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Fog Cutoff */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-fog-cutoff" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Exponential Fog Cutoff
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {currentMods.fogCutoffMeters} m
                </span>
              </div>
              <input
                id="mod-fog-cutoff"
                type="range"
                min={60}
                max={200}
                step={5}
                value={currentMods.fogCutoffMeters}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    fogCutoffMeters: Number.parseInt(e.target.value, 10),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Footprint Persistence */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-footprints" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Footprint Tracking Persistence
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {currentMods.footprintPersistenceMultiplier.toFixed(1)}× ({impact.footprintLifetimeSec} s)
                </span>
              </div>
              <input
                id="mod-footprints"
                type="range"
                min={0}
                max={3}
                step={0.1}
                value={currentMods.footprintPersistenceMultiplier}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    footprintPersistenceMultiplier: Number.parseFloat(e.target.value),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Hazard DPS */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-hazard-dps" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Hazard Damage per Second
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {currentMods.hazardDps.toFixed(1)} HP/s
                </span>
              </div>
              <input
                id="mod-hazard-dps"
                type="range"
                min={0}
                max={40}
                step={0.5}
                value={currentMods.hazardDps}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    hazardDps: Number.parseFloat(e.target.value),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Status Buildup */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-status-buildup" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Status Meter Buildup
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {currentMods.statusBuildupPerSec} %/s
                </span>
              </div>
              <input
                id="mod-status-buildup"
                type="range"
                min={0}
                max={50}
                step={1}
                value={currentMods.statusBuildupPerSec}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    statusBuildupPerSec: Number.parseInt(e.target.value, 10),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Basin Coverage */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-basin-coverage" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Procedural Basin Coverage
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {currentMods.basinCoveragePct}%
                </span>
              </div>
              <input
                id="mod-basin-coverage"
                type="range"
                min={15}
                max={70}
                step={1}
                value={currentMods.basinCoveragePct}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    basinCoveragePct: Number.parseInt(e.target.value, 10),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Stepping Features Density */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-stepping-density" className="font-medium text-neutral-700 dark:text-neutral-200">
                  {selectedBiome.steppingFeatureLabel}
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {currentMods.steppingFeatureDensityPct}%
                </span>
              </div>
              <input
                id="mod-stepping-density"
                type="range"
                min={0}
                max={100}
                step={5}
                value={currentMods.steppingFeatureDensityPct}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    steppingFeatureDensityPct: Number.parseInt(e.target.value, 10),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Canopy Density */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-canopy-density" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Anti-Vista Canopy Density
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {Math.round(currentMods.canopyDensity * 100)}%
                </span>
              </div>
              <input
                id="mod-canopy-density"
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={currentMods.canopyDensity}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    canopyDensity: Number.parseFloat(e.target.value),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Surface Friction */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mod-friction" className="font-medium text-neutral-700 dark:text-neutral-200">
                  Surface Traction / Friction
                </label>
                <span className="font-mono tabular-nums text-neutral-900 dark:text-white">
                  {currentMods.frictionMultiplier.toFixed(2)}
                </span>
              </div>
              <input
                id="mod-friction"
                type="range"
                min={0.1}
                max={1.0}
                step={0.02}
                value={currentMods.frictionMultiplier}
                onChange={(e) =>
                  onChangeModifiers(selectedBiome.id, {
                    frictionMultiplier: Number.parseFloat(e.target.value),
                  })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          {/* Traversal Capabilities Row */}
          <div className="mt-5 pt-4 border-t border-neutral-200/80 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Player Traversal Capabilities Inside Basin
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'sprintAllowed', label: 'Sprint' },
                  { key: 'dodgeAllowed', label: 'Dodge Roll' },
                  { key: 'jumpAllowed', label: 'Jump' },
                ] as const
              ).map((cap) => {
                const enabled = currentMods[cap.key];
                return (
                  <button
                    key={cap.key}
                    type="button"
                    aria-pressed={enabled}
                    onClick={() =>
                      onChangeModifiers(selectedBiome.id, { [cap.key]: !enabled })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      enabled
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                    }`}
                  >
                    {cap.label}: {enabled ? 'Allowed' : 'Blocked'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Procedural Definition & Unity 6 URP Spec */}
        <div className="p-5">
          <h3 className="text-sm font-semibold text-neutral-950 dark:text-white mb-3">
            Procedural Definition &amp; Unity 6 URP Architecture
          </h3>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-xs">
            <div>
              <dt className="font-semibold text-neutral-700 dark:text-neutral-300">
                Traversal &amp; Tactical Role
              </dt>
              <dd className="mt-1 leading-relaxed text-neutral-600 dark:text-neutral-400">
                {selectedBiome.traversalRole}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-neutral-700 dark:text-neutral-300">
                Procedural Generation Pass
              </dt>
              <dd className="mt-1 leading-relaxed text-neutral-600 dark:text-neutral-400">
                {selectedBiome.proceduralRule}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-neutral-700 dark:text-neutral-300">
                Counterplay &amp; Survival Cure
              </dt>
              <dd className="mt-1 leading-relaxed text-neutral-600 dark:text-neutral-400">
                {selectedBiome.cureOrCounterplay}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-neutral-700 dark:text-neutral-300">
                Atmosphere, Fog &amp; Canopy
              </dt>
              <dd className="mt-1 leading-relaxed text-neutral-600 dark:text-neutral-400">
                {selectedBiome.fogIdentity} ({selectedBiome.fogColorHex}) · {selectedBiome.canopyElements.join(' · ')}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-neutral-700 dark:text-neutral-300">
                Nocturnal Bioluminescence
              </dt>
              <dd className="mt-1 leading-relaxed text-neutral-600 dark:text-neutral-400">
                {selectedBiome.bioluminescenceNote}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-neutral-700 dark:text-neutral-300">
                Unity 6 URP 17 Implementation Hook
              </dt>
              <dd className="mt-1 font-mono text-[11px] leading-relaxed text-neutral-700 dark:text-neutral-300">
                {selectedBiome.unityUrpHook}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Right Column: Live 12x12 Seeded Procedural Basin Preview */}
      <aside
        aria-label="Procedural basin micro-preview"
        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] divide-y divide-neutral-200 dark:divide-neutral-800"
      >
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Seeded Basin Preview
              </h3>
              <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap">
                Seed {worldSeed} · 48×48m
              </p>
            </div>
            <button
              type="button"
              onClick={onRandomSeed}
              aria-label="Randomize basin preview seed"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              <Dices className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Re-roll</span>
            </button>
          </div>

          <div
            data-testid="biome-basin-preview-grid"
            className="mt-3.5 grid gap-[2px] p-2 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
            style={{ gridTemplateColumns: `repeat(${PREVIEW_GRID_SIZE}, minmax(0, 1fr))` }}
          >
            {previewCells.map((cell) => (
              <div
                key={`${cell.x}-${cell.z}`}
                title={`(${cell.x}, ${cell.z}) ${cell.kind}${cell.depthM > 0 ? ` · depth ${cell.depthM.toFixed(1)}m` : ''}`}
                className="aspect-square rounded-[2px]"
                style={getPreviewCellStyle(cell.kind)}
              />
            ))}
          </div>

          {/* Preview Breakdown */}
          <dl className="mt-3.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                <span
                  className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: selectedBiome.deepColorHex }}
                  aria-hidden="true"
                />
                <span>Deep {selectedBiome.name}</span>
              </dt>
              <dd className="font-mono tabular-nums text-neutral-900 dark:text-white">
                {previewCounts.deep} cells
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                <span
                  className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: selectedBiome.surfaceColorHex }}
                  aria-hidden="true"
                />
                <span>Shallow Margin</span>
              </dt>
              <dd className="font-mono tabular-nums text-neutral-900 dark:text-white">
                {previewCounts.shallow} cells
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-600 shrink-0" aria-hidden="true" />
                <span className="truncate">{selectedBiome.steppingFeatureLabel}</span>
              </dt>
              <dd className="font-mono tabular-nums text-neutral-900 dark:text-white">
                {previewCounts.stepping} cells
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-green-800 shrink-0" aria-hidden="true" />
                <span>Anti-Vista Canopy</span>
              </dt>
              <dd className="font-mono tabular-nums text-neutral-900 dark:text-white">
                {previewCounts.canopy} cells
              </dd>
            </div>
          </dl>
        </div>

        {/* Fog Swatch & Active Matrix Sync Summary */}
        <div className="p-4 text-xs">
          <div className="font-semibold text-neutral-800 dark:text-neutral-200">
            Atmosphere &amp; Matrix Sync
          </div>
          <div className="mt-2 flex items-center gap-2.5">
            <span
              className="w-8 h-8 rounded-md border border-neutral-200 dark:border-neutral-700 shrink-0"
              style={{ backgroundColor: selectedBiome.fogColorHex }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
                {selectedBiome.fogIdentity}
              </div>
              <div className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                {selectedBiome.fogColorHex} · Cutoff {currentMods.fogCutoffMeters} m
              </div>
            </div>
          </div>
          <p className="mt-3 leading-relaxed text-neutral-500 dark:text-neutral-400">
            Active on 24×24 Spatial Matrix:{' '}
            <strong className="font-semibold text-neutral-900 dark:text-neutral-100">
              {getBiomeTerrainById(activeMatrixBiomeId).name}
            </strong>
            . Applying a terrain type updates the basin stratum colors, cell inspector modifiers, and exported{' '}
            <code className="font-mono text-[11px]">WorldConfig.json</code>.
          </p>
        </div>
      </aside>
    </section>
  );
}

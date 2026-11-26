import { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { RefreshCw, Trees, X } from 'lucide-react';
import {
  MATRIX_CELL_SIZE,
  MATRIX_REALM_PRESETS,
  StratumFlags,
  ZONE_NAMES,
} from '../utils/spatialMatrix';
import {
  PLANT_TYPES,
  PLANT_TYPE_BY_ID,
  generatePlantDistributionMap,
  summarizePlantDistributionAcrossPresets,
  type PlantCellDistribution,
  type PlantTypeId,
} from '../utils/plantDistribution';

interface PlantDistributionOverlayProps {
  darkMode: boolean;
  onClose: () => void;
}

export function PlantDistributionOverlay({
  darkMode,
  onClose,
}: PlantDistributionOverlayProps) {
  const [presetId, setPresetId] = useState<string>('elf-world');
  const [seedOffset, setSeedOffset] = useState<number>(0);
  const [activePlantFilter, setActivePlantFilter] = useState<'all' | PlantTypeId>('all');
  const [selectedCoord, setSelectedCoord] = useState<{ x: number; z: number } | null>(null);
  const [hoveredCoord, setHoveredCoord] = useState<{ x: number; z: number } | null>(null);

  const activePreset = useMemo(
    () => MATRIX_REALM_PRESETS.find((p) => p.id === presetId) ?? MATRIX_REALM_PRESETS[0],
    [presetId],
  );

  const activeSeed = (activePreset.defaultSeed + seedOffset) >>> 0;

  const distributionMap = useMemo(
    () => generatePlantDistributionMap(activePreset, activeSeed),
    [activePreset, activeSeed],
  );

  const presetComparison = useMemo(() => summarizePlantDistributionAcrossPresets(), []);

  // Resolve inspected cell (hover takes priority, fallback to clicked or densest vegetated tile)
  const inspectedCell: PlantCellDistribution | null = useMemo(() => {
    const coord = hoveredCoord ?? selectedCoord;
    if (coord) {
      return (
        distributionMap.cells[coord.z * distributionMap.gridSize + coord.x] ?? null
      );
    }
    let best: PlantCellDistribution | null = null;
    for (const c of distributionMap.cells) {
      if (!best || c.totalDensity > best.totalDensity) {
        best = c;
      }
    }
    return best;
  }, [distributionMap, hoveredCoord, selectedCoord]);

  // D3 perceptual color interpolators per plant type
  const colorInterpolators = useMemo(() => {
    const baseEmpty = darkMode ? '#162032' : '#f1f5f9';
    const map = {} as Record<PlantTypeId, (t: number) => string>;
    for (const pt of PLANT_TYPES) {
      const target = darkMode ? pt.darkColor : pt.color;
      map[pt.id] = d3.interpolateRgb(baseEmpty, target);
    }
    return map;
  }, [darkMode]);

  const getCellFill = (cell: PlantCellDistribution): string => {
    if (cell.isWater) {
      return darkMode ? '#172a45' : '#dbeafe';
    }
    if (cell.isRoadOrCity) {
      return darkMode ? '#1f2937' : '#e2e8f0';
    }
    if (activePlantFilter !== 'all') {
      const val = cell.densities[activePlantFilter];
      if (val <= 0.04) {
        return darkMode ? '#131b2b' : '#f8fafc';
      }
      const scaled = Math.min(1, 0.16 + val * 0.84);
      return colorInterpolators[activePlantFilter](scaled);
    }
    if (!cell.dominantPlant || cell.totalDensity <= 0.04) {
      return darkMode ? '#131b2b' : '#f8fafc';
    }
    const scaled = Math.min(1, 0.22 + cell.totalDensity * 0.78);
    return colorInterpolators[cell.dominantPlant](scaled);
  };

  const handleSelectPreset = (nextId: string) => {
    setPresetId(nextId);
    setSeedOffset(0);
    setSelectedCoord(null);
    setHoveredCoord(null);
  };

  const cellPx = 22;
  const gridPx = distributionMap.gridSize * cellPx;

  return (
    <div
      role="region"
      aria-label="Plant density and distribution map overlay"
      className="relative z-20 rounded-xl border border-neutral-200 dark:border-neutral-700/80 bg-white/97 dark:bg-[#0f1520]/97 backdrop-blur-md shadow-xl overflow-hidden"
    >
      {/* Top Overlay Header Bar */}
      <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 bg-neutral-50/90 dark:bg-neutral-900/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <Trees className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
              Plant Density &amp; Distribution Map Overlay
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate tabular-nums">
              {distributionMap.climateTag} · Primary Tree: {activePreset.treeLabel} · Seed #{activeSeed}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="insights-plant-preset-select" className="sr-only">
            Terrain Preset
          </label>
          <select
            id="insights-plant-preset-select"
            value={presetId}
            onChange={(e) => handleSelectPreset(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
          >
            {MATRIX_REALM_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSeedOffset((prev) => prev + 137)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Seed</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close plant map overlay"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Plant Type Filter Bar */}
      <div className="px-5 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter plant type layer"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
        >
          <button
            type="button"
            onClick={() => setActivePlantFilter('all')}
            aria-pressed={activePlantFilter === 'all'}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activePlantFilter === 'all'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            All Plant Types
          </button>
          {PLANT_TYPES.map((pt) => {
            const active = activePlantFilter === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                onClick={() => setActivePlantFilter(active ? 'all' : pt.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: darkMode ? pt.darkColor : pt.color }}
                  aria-hidden="true"
                />
                <span>{pt.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
          24×24 Spatial Grid ({MATRIX_CELL_SIZE} m/cell) · Sightline: <strong className="text-neutral-800 dark:text-neutral-200 font-medium">{distributionMap.sightlineLabel}</strong>
        </span>
      </div>

      {/* Main 2-Column Overlay Content */}
      <div className="p-5 grid grid-cols-1 xl:grid-cols-[minmax(0,560px)_minmax(0,1fr)] gap-6 items-start">
        {/* Left: 24x24 D3-Colored Spatial Plant Distribution Map */}
        <div className="flex flex-col">
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 p-3 flex items-center justify-center">
            <svg
              viewBox={`0 0 ${gridPx} ${gridPx}`}
              role="img"
              aria-label={`Plant density map for ${activePreset.label} showing ${distributionMap.coveragePct}% vegetated coverage`}
              className="w-full max-w-[528px] aspect-square block select-none rounded"
            >
              {distributionMap.cells.map((cell) => {
                const px = cell.x * cellPx;
                const py = cell.z * cellPx;
                const isSelected =
                  selectedCoord?.x === cell.x && selectedCoord?.z === cell.z;
                const isHovered =
                  hoveredCoord?.x === cell.x && hoveredCoord?.z === cell.z;
                const hasEntrance = (cell.stratum & StratumFlags.HasEntrance) !== 0;
                const hasBridge = (cell.stratum & StratumFlags.HasBridge) !== 0;

                const showGlowDot =
                  activePlantFilter === 'all' &&
                  cell.densities['glow-flora'] >= 0.56 &&
                  !cell.isWater;
                const showCanopyMark =
                  activePlantFilter === 'all' &&
                  cell.dominantPlant === 'canopy-trees' &&
                  cell.densities['canopy-trees'] >= 0.58;

                return (
                  <g
                    key={`${cell.x}-${cell.z}`}
                    transform={`translate(${px}, ${py})`}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredCoord({ x: cell.x, z: cell.z })}
                    onMouseLeave={() => setHoveredCoord(null)}
                    onClick={() => setSelectedCoord({ x: cell.x, z: cell.z })}
                  >
                    <rect
                      width={cellPx - 0.8}
                      height={cellPx - 0.8}
                      x={0.4}
                      y={0.4}
                      rx={2}
                      fill={getCellFill(cell)}
                      stroke={
                        isSelected
                          ? darkMode
                            ? '#ffffff'
                            : '#0f172a'
                          : isHovered
                            ? darkMode
                              ? '#93c5fd'
                              : '#2563eb'
                            : darkMode
                              ? '#0f1520'
                              : '#ffffff'
                      }
                      strokeWidth={isSelected ? 1.8 : isHovered ? 1.3 : 0.6}
                    />
                    {showCanopyMark && (
                      <circle
                        cx={cellPx / 2}
                        cy={cellPx / 2}
                        r={2.5}
                        fill={darkMode ? '#dcfce7' : '#ffffff'}
                        opacity={0.7}
                        pointerEvents="none"
                      />
                    )}
                    {showGlowDot && (
                      <circle
                        cx={cellPx - 5.5}
                        cy={5.5}
                        r={2}
                        fill="#38bdf8"
                        pointerEvents="none"
                      />
                    )}
                    {hasBridge && (
                      <line
                        x1={3}
                        y1={cellPx / 2}
                        x2={cellPx - 3}
                        y2={cellPx / 2}
                        stroke={darkMode ? '#f8fafc' : '#475569'}
                        strokeWidth={2}
                        pointerEvents="none"
                      />
                    )}
                    {hasEntrance && (
                      <polygon
                        points={`${cellPx / 2},4 ${cellPx - 4},${cellPx / 2} ${cellPx / 2},${cellPx - 4} 4,${cellPx / 2}`}
                        fill="#f97316"
                        stroke="#ffffff"
                        strokeWidth={1}
                        pointerEvents="none"
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Map Legend Strip */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-100 dark:bg-[#172a45] border border-blue-300/60 dark:border-blue-900" />
                <span>Water / Basin</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700" />
                <span>Road / City</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                <span>Glow Pocket</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rotate-45 bg-orange-500 inline-block" />
                <span>Cave Entry</span>
              </span>
            </div>
            <span className="font-mono">Hover or click any cell</span>
          </div>
        </div>

        {/* Right: Metrics, Plant Breakdown, Cell Inspector & Cross-Preset Comparison */}
        <div className="space-y-5 min-w-0">
          {/* Unboxed 3-column summary strip */}
          <div className="grid grid-cols-3 divide-x divide-neutral-200 dark:divide-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40 py-3">
            <div className="px-3.5">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Avg Foliage Density</div>
              <div className="mt-0.5 text-lg font-semibold text-neutral-950 dark:text-white tabular-nums">
                {distributionMap.avgFoliageDensityPct}%
              </div>
            </div>
            <div className="px-3.5">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Vegetated Terrain</div>
              <div className="mt-0.5 text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {distributionMap.coveragePct}%
                <span className="text-xs font-normal text-neutral-500 dark:text-neutral-400 ml-1">
                  ({distributionMap.vegetatedCells} cells)
                </span>
              </div>
            </div>
            <div className="px-3.5">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Est. Plant Instances</div>
              <div className="mt-0.5 text-lg font-semibold text-neutral-950 dark:text-white tabular-nums">
                {distributionMap.totalEstimatedInstances.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Active Preset Plant-Type Breakdown */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Plant Type Distribution · {activePreset.label}
              </h3>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Click row to isolate layer
              </span>
            </div>
            <div className="space-y-2.5">
              {distributionMap.plantSummaries.map((item) => {
                const isIsolated = activePlantFilter === item.id;
                const pt = PLANT_TYPE_BY_ID[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePlantFilter(isIsolated ? 'all' : item.id)}
                    className={`w-full text-left p-1.5 -mx-1.5 rounded-md transition-colors ${
                      isIsolated
                        ? 'bg-blue-50 dark:bg-blue-500/15'
                        : 'hover:bg-neutral-100/80 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: darkMode ? pt.darkColor : pt.color }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
                          {item.label}
                        </span>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400 hidden sm:inline">
                          {pt.layer}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300 tabular-nums whitespace-nowrap shrink-0">
                        {item.avgDensityPct}% avg · {item.estimatedInstances.toLocaleString()} inst
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(4, item.avgDensityPct)}%`,
                          backgroundColor: darkMode ? pt.darkColor : pt.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Cell Inspector */}
          {inspectedCell && (
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3.5 bg-neutral-50/40 dark:bg-neutral-900/40">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-neutral-950 dark:text-white font-mono tabular-nums">
                  Cell ({inspectedCell.x}, {inspectedCell.z}) · {inspectedCell.x * MATRIX_CELL_SIZE}m, {inspectedCell.z * MATRIX_CELL_SIZE}m
                </span>
                <span className="text-neutral-600 dark:text-neutral-400 tabular-nums">
                  Elev {inspectedCell.elevation.toFixed(1)} m · {ZONE_NAMES[inspectedCell.zone]} · {inspectedCell.estimatedStems} stems
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-5 gap-2">
                {PLANT_TYPES.map((pt) => {
                  const pct = Math.round(inspectedCell.densities[pt.id] * 100);
                  return (
                    <div key={pt.id} className="text-center">
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                        {pt.shortLabel}
                      </div>
                      <div className="text-xs font-mono font-semibold text-neutral-900 dark:text-neutral-100 tabular-nums">
                        {pct}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Cross-Preset Density & Composition Comparison (All 8 Terrain Presets) */}
          <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Distribution Across All {presetComparison.length} Terrain Presets
              </h3>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Click any preset to map
              </span>
            </div>

            <div className="space-y-2">
              {presetComparison.map((row) => {
                const isActive = row.presetId === activePreset.id;
                return (
                  <button
                    key={row.presetId}
                    type="button"
                    onClick={() => handleSelectPreset(row.presetId)}
                    className={`w-full text-left px-2 py-1.5 -mx-2 rounded-md transition-colors ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-500/15'
                        : 'hover:bg-neutral-100/80 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span
                        className={`truncate ${
                          isActive
                            ? 'font-semibold text-blue-700 dark:text-blue-400'
                            : 'font-medium text-neutral-800 dark:text-neutral-200'
                        }`}
                      >
                        {row.label}
                      </span>
                      <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap shrink-0">
                        {row.avgFoliageDensityPct}% density · {row.totalEstimatedInstances.toLocaleString()} inst
                      </span>
                    </div>
                    {/* Stacked bar proportional to overall density */}
                    <div className="h-2 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden flex">
                      {PLANT_TYPES.map((pt) => {
                        const segWidth = (row.shares[pt.id] / 100) * row.avgFoliageDensityPct;
                        return (
                          <div
                            key={pt.id}
                            title={`${row.label} · ${pt.label}: ${row.shares[pt.id]}% share`}
                            style={{
                              width: `${segWidth}%`,
                              backgroundColor: darkMode ? pt.darkColor : pt.color,
                            }}
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

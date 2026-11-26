import {
  MATRIX_GRID_SIZE,
  MATRIX_REALM_PRESETS,
  MATRIX_SEA_LEVEL,
  StratumFlags,
  ZoneCode,
  generateWorldMatrix,
  hash32,
  type MatrixRealmPreset,
  type SurfaceCell,
} from './spatialMatrix';

export type PlantTypeId =
  | 'canopy-trees'
  | 'mid-shrubs'
  | 'ground-ferns'
  | 'glow-flora'
  | 'marsh-reeds';

export interface PlantTypeMeta {
  id: PlantTypeId;
  label: string;
  shortLabel: string;
  layer: string;
  color: string;
  darkColor: string;
  description: string;
}

export interface PresetPlantEcology {
  presetId: string;
  climateTag: string;
  densityMultiplier: number;
  weights: Record<PlantTypeId, number>;
}

export interface PlantCellDistribution {
  x: number;
  z: number;
  elevation: number;
  zone: SurfaceCell['zone'];
  stratum: number;
  foliageAllowed: boolean;
  isWater: boolean;
  isShoreline: boolean;
  isRoadOrCity: boolean;
  totalDensity: number; // 0..1
  densities: Record<PlantTypeId, number>; // 0..1 each
  dominantPlant: PlantTypeId | null;
  estimatedStems: number;
}

export interface PlantTypeSummary {
  id: PlantTypeId;
  label: string;
  shortLabel: string;
  color: string;
  dominantCells: number;
  avgDensityPct: number;
  sharePct: number;
  estimatedInstances: number;
}

export interface PlantDistributionMap {
  preset: MatrixRealmPreset;
  seed: number;
  climateTag: string;
  gridSize: number;
  cells: PlantCellDistribution[];
  vegetatedCells: number;
  totalCells: number;
  coveragePct: number;
  avgFoliageDensityPct: number;
  totalEstimatedInstances: number;
  sightlineLabel: string;
  plantSummaries: PlantTypeSummary[];
}

export interface PresetPlantComparisonRow {
  presetId: string;
  label: string;
  treeLabel: string;
  climateTag: string;
  coveragePct: number;
  avgFoliageDensityPct: number;
  totalEstimatedInstances: number;
  dominantPlant: PlantTypeId;
  shares: Record<PlantTypeId, number>; // percentages summing to ~100
}

export const PLANT_TYPES: PlantTypeMeta[] = [
  {
    id: 'canopy-trees',
    label: 'Canopy Trees',
    shortLabel: 'Canopy',
    layer: 'Layer 1 · 6–16 m',
    color: '#15803d',
    darkColor: '#22c55e',
    description: 'Tall overstory trees casting moonlit shafts with trunk-only colliders.',
  },
  {
    id: 'mid-shrubs',
    label: 'Mid-Story Shrubs',
    shortLabel: 'Shrubs',
    layer: 'Layer 2 · 1.1–2.6 m',
    color: '#65a30d',
    darkColor: '#84cc16',
    description: 'Eye-level brush clustered near trunks to naturally cap sightlines at 25–35 m.',
  },
  {
    id: 'ground-ferns',
    label: 'Ground Ferns & Moss',
    shortLabel: 'Ferns',
    layer: 'Layer 3 · 0.2–0.8 m',
    color: '#0d9488',
    darkColor: '#14b8a6',
    description: 'Forest-floor cover softening bare soil and terrain transitions (shadow-free).',
  },
  {
    id: 'glow-flora',
    label: 'Bioluminescent Flora',
    shortLabel: 'Glow Flora',
    layer: 'Layer 3 · Trail Accents',
    color: '#0284c7',
    darkColor: '#38bdf8',
    description: 'Subtle glowing mushrooms & spore pods framing dark trails and cave entries.',
  },
  {
    id: 'marsh-reeds',
    label: 'Marsh & Basin Reeds',
    shortLabel: 'Marsh Reeds',
    layer: 'Shoreline · Hazard Edge',
    color: '#d97706',
    darkColor: '#f59e0b',
    description: 'Mud-bank sedges, poison swamp reeds, and shoreline scrub hugging waterlines.',
  },
];

export const PLANT_TYPE_BY_ID: Record<PlantTypeId, PlantTypeMeta> = PLANT_TYPES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PlantTypeId, PlantTypeMeta>,
);

export const PRESET_PLANT_ECOLOGY: Record<string, PresetPlantEcology> = {
  'sunken-ash': {
    presetId: 'sunken-ash',
    climateTag: 'Nocturnal Ash Woodland',
    densityMultiplier: 0.88,
    weights: {
      'canopy-trees': 0.92,
      'mid-shrubs': 0.84,
      'ground-ferns': 0.72,
      'glow-flora': 0.68,
      'marsh-reeds': 0.76,
    },
  },
  'elf-world': {
    presetId: 'elf-world',
    climateTag: 'Dense Starleaf Canopy',
    densityMultiplier: 1.0,
    weights: {
      'canopy-trees': 1.0,
      'mid-shrubs': 0.95,
      'ground-ferns': 0.96,
      'glow-flora': 0.88,
      'marsh-reeds': 0.54,
    },
  },
  netherworld: {
    presetId: 'netherworld',
    climateTag: 'Charred Volcanic Scrub',
    densityMultiplier: 0.42,
    weights: {
      'canopy-trees': 0.32,
      'mid-shrubs': 0.46,
      'ground-ferns': 0.24,
      'glow-flora': 0.74,
      'marsh-reeds': 0.58,
    },
  },
  heavenworld: {
    presetId: 'heavenworld',
    climateTag: 'Alpine Cloud Terrace',
    densityMultiplier: 0.74,
    weights: {
      'canopy-trees': 0.82,
      'mid-shrubs': 0.52,
      'ground-ferns': 0.66,
      'glow-flora': 0.92,
      'marsh-reeds': 0.34,
    },
  },
  'zombie-megacity': {
    presetId: 'zombie-megacity',
    climateTag: 'Overgrown Ruin Sprawl',
    densityMultiplier: 0.64,
    weights: {
      'canopy-trees': 0.56,
      'mid-shrubs': 0.88,
      'ground-ferns': 0.76,
      'glow-flora': 0.28,
      'marsh-reeds': 0.64,
    },
  },
  'cyberpunk-spire': {
    presetId: 'cyberpunk-spire',
    climateTag: 'Sparse Acid-Rain Moss',
    densityMultiplier: 0.34,
    weights: {
      'canopy-trees': 0.22,
      'mid-shrubs': 0.36,
      'ground-ferns': 0.58,
      'glow-flora': 0.64,
      'marsh-reeds': 0.48,
    },
  },
  'xianxia-sect': {
    presetId: 'xianxia-sect',
    climateTag: 'Mist-Peak Spirit Grove',
    densityMultiplier: 0.86,
    weights: {
      'canopy-trees': 0.96,
      'mid-shrubs': 0.68,
      'ground-ferns': 0.78,
      'glow-flora': 0.94,
      'marsh-reeds': 0.46,
    },
  },
  'eldritch-harbor': {
    presetId: 'eldritch-harbor',
    climateTag: 'Salt-Fog Marsh & Cypress',
    densityMultiplier: 0.76,
    weights: {
      'canopy-trees': 0.7,
      'mid-shrubs': 0.74,
      'ground-ferns': 0.68,
      'glow-flora': 0.62,
      'marsh-reeds': 0.98,
    },
  },
};

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function hashUnit(seed: number, x: number, z: number, salt: number): number {
  return (hash32(seed, x, z, salt) % 10000) / 10000;
}

/**
 * Generates a deterministic 24x24 spatial plant density and plant-type distribution map
 * layered directly onto the Spatial Matrix terrain preset.
 */
export function generatePlantDistributionMap(
  preset: MatrixRealmPreset = MATRIX_REALM_PRESETS[0],
  seedOverride?: number,
): PlantDistributionMap {
  const seed = (seedOverride ?? preset.defaultSeed) >>> 0;
  const surfaceCells = generateWorldMatrix(seed, preset);
  const ecology = PRESET_PLANT_ECOLOGY[preset.id] ?? PRESET_PLANT_ECOLOGY['sunken-ash'];
  const N = MATRIX_GRID_SIZE;
  const idx = (x: number, z: number) => z * N + x;

  const isNearWater = (x: number, z: number): boolean => {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nx >= N || nz < 0 || nz >= N) continue;
        if ((surfaceCells[idx(nx, nz)].stratum & StratumFlags.IsUnderwater) !== 0) {
          return true;
        }
      }
    }
    return false;
  };

  const isNearTrailOrEntrance = (x: number, z: number): boolean => {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nx >= N || nz < 0 || nz >= N) continue;
        const neighbor = surfaceCells[idx(nx, nz)];
        if (
          neighbor.zone === ZoneCode.Road ||
          neighbor.zone === ZoneCode.Buffer ||
          (neighbor.stratum & StratumFlags.HasEntrance) !== 0
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const cells: PlantCellDistribution[] = [];
  const typeDensitySum: Record<PlantTypeId, number> = {
    'canopy-trees': 0,
    'mid-shrubs': 0,
    'ground-ferns': 0,
    'glow-flora': 0,
    'marsh-reeds': 0,
  };
  const typeDominantCount: Record<PlantTypeId, number> = {
    'canopy-trees': 0,
    'mid-shrubs': 0,
    'ground-ferns': 0,
    'glow-flora': 0,
    'marsh-reeds': 0,
  };
  const typeInstances: Record<PlantTypeId, number> = {
    'canopy-trees': 0,
    'mid-shrubs': 0,
    'ground-ferns': 0,
    'glow-flora': 0,
    'marsh-reeds': 0,
  };

  let vegetatedCells = 0;
  let foliageDensitySum = 0;
  let totalEstimatedInstances = 0;
  let canopyPlusShrubAvg = 0;

  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const sc = surfaceCells[idx(x, z)];
      const isWater = (sc.stratum & StratumFlags.IsUnderwater) !== 0;
      const isRoadOrCity =
        sc.zone === ZoneCode.Road ||
        sc.zone === ZoneCode.CampShack ||
        sc.zone === ZoneCode.CampBossAltar ||
        sc.zone === ZoneCode.CampYard ||
        (sc.stratum & StratumFlags.HasBridge) !== 0;
      const nearWater = isNearWater(x, z);
      const isShoreline = !isWater && nearWater && sc.elevation <= MATRIX_SEA_LEVEL + 3.8;
      const nearTrail = isNearTrailOrEntrance(x, z);
      const foliageAllowed = sc.foliageMask > 0.5 || (isShoreline && !isRoadOrCity);

      // Smooth organic spatial patchiness so plants form realistic groves & clearings
      const groveWave =
        0.5 +
        0.5 *
          Math.sin(x * 0.42 + ((seed % 31) * 0.17)) *
          Math.cos(z * 0.39 - ((seed % 23) * 0.19));
      const microNoise = hashUnit(seed, x, z, 11);
      const elevNorm = clamp01((sc.elevation - MATRIX_SEA_LEVEL) / 14.0);

      const densities: Record<PlantTypeId, number> = {
        'canopy-trees': 0,
        'mid-shrubs': 0,
        'ground-ferns': 0,
        'glow-flora': 0,
        'marsh-reeds': 0,
      };

      if (!isWater && !isRoadOrCity && foliageAllowed) {
        const mult = ecology.densityMultiplier;
        const elevCanopyFactor = 0.65 + 0.35 * clamp01(1 - Math.abs(elevNorm - 0.5) * 0.9);
        const canopyRaw =
          (0.38 + 0.44 * groveWave + 0.22 * hashUnit(seed, x, z, 21)) *
          elevCanopyFactor *
          ecology.weights['canopy-trees'] *
          mult;

        const shrubRaw =
          (0.28 + 0.42 * (1 - Math.abs(groveWave - 0.58)) + 0.3 * hashUnit(seed, x, z, 31)) *
          (sc.zone === ZoneCode.Buffer ? 0.65 : 1.0) *
          ecology.weights['mid-shrubs'] *
          mult;

        const fernMoisture = nearWater ? 1.18 : 0.85 + 0.25 * (1 - elevNorm);
        const fernRaw =
          (0.26 + 0.44 * groveWave + 0.3 * hashUnit(seed, x, z, 41)) *
          fernMoisture *
          ecology.weights['ground-ferns'] *
          mult;

        const glowAffinity = nearTrail || nearWater ? 1.15 : 0.42;
        const glowRaw =
          (0.18 + 0.52 * hashUnit(seed, x, z, 51) + 0.3 * (1 - groveWave)) *
          glowAffinity *
          ecology.weights['glow-flora'] *
          mult;

        const marshAffinity = isShoreline ? 1.25 : nearWater ? 0.82 : elevNorm < 0.22 ? 0.45 : 0.08;
        const marshRaw =
          (0.25 + 0.45 * microNoise + 0.3 * (1 - elevNorm)) *
          marshAffinity *
          ecology.weights['marsh-reeds'] *
          mult;

        densities['canopy-trees'] = Math.round(clamp01(canopyRaw) * 100) / 100;
        densities['mid-shrubs'] = Math.round(clamp01(shrubRaw) * 100) / 100;
        densities['ground-ferns'] = Math.round(clamp01(fernRaw) * 100) / 100;
        densities['glow-flora'] = Math.round(clamp01(glowRaw) * 100) / 100;
        densities['marsh-reeds'] = Math.round(clamp01(marshRaw) * 100) / 100;
      } else if (!isWater && sc.zone === ZoneCode.Buffer) {
        // Road shoulder allows sparse glow flora & low ferns without blocking path
        const mult = ecology.densityMultiplier;
        densities['ground-ferns'] =
          Math.round(clamp01((0.2 + 0.3 * microNoise) * ecology.weights['ground-ferns'] * mult) * 100) / 100;
        densities['glow-flora'] =
          Math.round(clamp01((0.28 + 0.38 * hashUnit(seed, x, z, 61)) * ecology.weights['glow-flora'] * mult) * 100) / 100;
      }

      let dominantPlant: PlantTypeId | null = null;
      let maxTypeDensity = 0.08;
      for (const pt of PLANT_TYPES) {
        const d = densities[pt.id];
        if (d > maxTypeDensity) {
          maxTypeDensity = d;
          dominantPlant = pt.id;
        }
      }

      // Weighted overall density (0..1)
      const totalDensity =
        dominantPlant === null
          ? 0
          : Math.round(
              clamp01(
                densities['canopy-trees'] * 0.3 +
                  densities['mid-shrubs'] * 0.28 +
                  densities['ground-ferns'] * 0.2 +
                  densities['glow-flora'] * 0.1 +
                  densities['marsh-reeds'] * 0.12 +
                  maxTypeDensity * 0.22,
              ) * 100,
            ) / 100;

      // Estimate Unity prefab instances in a 4x4m cell
      const stemsByType: Record<PlantTypeId, number> = {
        'canopy-trees': densities['canopy-trees'] > 0.32 ? Math.round(densities['canopy-trees'] * 1.8) : 0,
        'mid-shrubs': densities['mid-shrubs'] > 0.2 ? Math.round(densities['mid-shrubs'] * 4.5) : 0,
        'ground-ferns': densities['ground-ferns'] > 0.15 ? Math.round(densities['ground-ferns'] * 8.0) : 0,
        'glow-flora': densities['glow-flora'] > 0.36 ? Math.round(densities['glow-flora'] * 2.5) : 0,
        'marsh-reeds': densities['marsh-reeds'] > 0.22 ? Math.round(densities['marsh-reeds'] * 6.5) : 0,
      };

      const estimatedStems =
        stemsByType['canopy-trees'] +
        stemsByType['mid-shrubs'] +
        stemsByType['ground-ferns'] +
        stemsByType['glow-flora'] +
        stemsByType['marsh-reeds'];

      if (dominantPlant !== null && totalDensity > 0) {
        vegetatedCells++;
        foliageDensitySum += totalDensity;
        canopyPlusShrubAvg += (densities['canopy-trees'] + densities['mid-shrubs']) * 0.5;
        typeDominantCount[dominantPlant]++;
        totalEstimatedInstances += estimatedStems;
        for (const pt of PLANT_TYPES) {
          typeDensitySum[pt.id] += densities[pt.id];
          typeInstances[pt.id] += stemsByType[pt.id];
        }
      }

      cells.push({
        x,
        z,
        elevation: sc.elevation,
        zone: sc.zone,
        stratum: sc.stratum,
        foliageAllowed,
        isWater,
        isShoreline,
        isRoadOrCity,
        totalDensity,
        densities,
        dominantPlant,
        estimatedStems,
      });
    }
  }

  const totalCells = N * N;
  const coveragePct = Math.round((vegetatedCells / totalCells) * 100);
  const avgFoliageDensityPct =
    vegetatedCells > 0 ? Math.round((foliageDensitySum / vegetatedCells) * 100) : 0;
  const avgOcclusion = vegetatedCells > 0 ? canopyPlusShrubAvg / vegetatedCells : 0;

  const sightlineLabel =
    avgOcclusion >= 0.52
      ? '25–35 m (Tight Hunt)'
      : avgOcclusion >= 0.34
        ? '40–60 m (Layered Woods)'
        : '70 m+ (Exposed Vista)';

  const sumAllTypeDensities = PLANT_TYPES.reduce((acc, pt) => acc + typeDensitySum[pt.id], 0);

  const plantSummaries: PlantTypeSummary[] = PLANT_TYPES.map((pt) => {
    const avgDensityPct =
      vegetatedCells > 0 ? Math.round((typeDensitySum[pt.id] / vegetatedCells) * 100) : 0;
    const sharePct =
      sumAllTypeDensities > 0 ? Math.round((typeDensitySum[pt.id] / sumAllTypeDensities) * 100) : 0;
    return {
      id: pt.id,
      label: pt.label,
      shortLabel: pt.shortLabel,
      color: pt.color,
      dominantCells: typeDominantCount[pt.id],
      avgDensityPct,
      sharePct,
      estimatedInstances: typeInstances[pt.id],
    };
  });

  return {
    preset,
    seed,
    climateTag: ecology.climateTag,
    gridSize: N,
    cells,
    vegetatedCells,
    totalCells,
    coveragePct,
    avgFoliageDensityPct,
    totalEstimatedInstances,
    sightlineLabel,
    plantSummaries,
  };
}

export function summarizePlantDistributionAcrossPresets(): PresetPlantComparisonRow[] {
  return MATRIX_REALM_PRESETS.map((preset) => {
    const map = generatePlantDistributionMap(preset, preset.defaultSeed);
    const shares: Record<PlantTypeId, number> = {
      'canopy-trees': 0,
      'mid-shrubs': 0,
      'ground-ferns': 0,
      'glow-flora': 0,
      'marsh-reeds': 0,
    };
    let topPlant: PlantTypeId = 'canopy-trees';
    let topShare = -1;

    for (const summary of map.plantSummaries) {
      shares[summary.id] = summary.sharePct;
      if (summary.sharePct > topShare) {
        topShare = summary.sharePct;
        topPlant = summary.id;
      }
    }

    return {
      presetId: preset.id,
      label: preset.label,
      treeLabel: preset.treeLabel,
      climateTag: map.climateTag,
      coveragePct: map.coveragePct,
      avgFoliageDensityPct: map.avgFoliageDensityPct,
      totalEstimatedInstances: map.totalEstimatedInstances,
      dominantPlant: topPlant,
      shares,
    };
  });
}

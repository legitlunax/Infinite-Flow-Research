import { hash32 } from './spatialMatrix';

export type BiomeTerrainId =
  | 'mud-lakes'
  | 'poison-swamps'
  | 'water-lakes'
  | 'slime-lakes'
  | 'lava-lakes'
  | 'ice-lakes';

export type BiomeCategoryFilter = 'all' | 'traversal' | 'hazard';

export interface BiomeEnvironmentalModifiers {
  moveSpeedMultiplier: number; // 0.30 to 1.25
  sprintAllowed: boolean;
  dodgeAllowed: boolean;
  jumpAllowed: boolean;
  audioRadiusDeltaM: number; // 0 to 45 m added to 14m base walk sound
  footprintPersistenceMultiplier: number; // 0.0 to 3.0x of 90s baseline
  fogCutoffMeters: number; // 60 to 200 m
  canopyDensity: number; // 0.1 to 1.0
  hazardDps: number; // 0 to 40 HP/s
  statusBuildupPerSec: number; // 0 to 50 %/s
  frictionMultiplier: number; // 0.1 to 1.0
  basinCoveragePct: number; // 15 to 70%
  steppingFeatureDensityPct: number; // 0 to 100% (driftwood, boardwalks, basalt stones)
}

export interface BiomeTerrainDefinition {
  id: BiomeTerrainId;
  name: string;
  biomeRegion: string;
  releaseTier: string;
  filterGroup: 'traversal' | 'hazard';
  matrixSymbol: string;
  summary: string;
  traversalRole: string;
  proceduralRule: string;
  steppingFeatureLabel: string;
  statusEffectName: string;
  cureOrCounterplay: string;
  fogIdentity: string;
  fogColorHex: string;
  surfaceColorHex: string;
  deepColorHex: string;
  accentColorHex: string;
  canopyElements: string[];
  bioluminescenceNote: string;
  unityUrpHook: string;
  sourceDocs: string[];
  defaults: BiomeEnvironmentalModifiers;
}

export interface BiomeGameplayImpact {
  effectiveWalkSpeedMs: number;
  effectiveSprintSpeedMs: number | null;
  alertSoundRadiusM: number;
  footprintLifetimeSec: number;
  sightlineCeilingM: number;
  timeToStatusTriggerSec: number | null;
  timeToLethalSec: number | null;
  traversalClass: string;
}

export type BasinPreviewCellKind = 'canopy' | 'shore' | 'shallow' | 'deep' | 'stepping';

export interface BasinPreviewCell {
  x: number;
  z: number;
  kind: BasinPreviewCellKind;
  depthM: number;
}

export const BASE_WALK_SPEED_MS = 4.5;
export const BASE_SPRINT_SPEED_MS = 7.2;
export const BASE_FOOTSTEP_AUDIO_M = 14;
export const BASE_FOOTPRINT_LIFETIME_SEC = 90;
export const BASE_PLAYER_HP = 100;

export const BIOME_TERRAIN_DEFINITIONS: BiomeTerrainDefinition[] = [
  {
    id: 'mud-lakes',
    name: 'Mud Lakes',
    biomeRegion: 'Flooded Bog / Basin',
    releaseTier: 'v1.1 Expansion',
    filterGroup: 'traversal',
    matrixSymbol: 'M',
    summary:
      'Sinking silt basins that disable sprinting and dodge-rolls, broadcast loud squelching footsteps, and preserve crisp hunting tracks twice as long.',
    traversalRole:
      'High-drag basin with driftwood stepping islands; forces deliberate pathing and turns ambushes into close-quarters standoffs.',
    proceduralRule:
      'Stamps recessed silt shelves below seaLevel + 1.5 m, clusters driftwood islands via deterministic xxHash32 Poisson masks, and rings banks with dense reeds and overhanging willows.',
    steppingFeatureLabel: 'Driftwood Islands',
    statusEffectName: 'Mired Silt',
    cureOrCounterplay:
      'Hop across driftwood logs, skirt reed banks, or lure heavy predators into deep silt to slow their charge.',
    fogIdentity: 'Overcast sepia-brown mist',
    fogColorHex: '#6B5E4F',
    surfaceColorHex: '#785A3C',
    deepColorHex: '#4A3520',
    accentColorHex: '#A16207',
    canopyElements: ['Tall Marsh Reeds (0–2 m)', 'Tangled Willow Trunks', 'Low Overcast Mist'],
    bioluminescenceNote: 'Faint pale-amber marsh-gas wisps hover 1–2 m above deep silt pockets at night.',
    unityUrpHook:
      'URP Terrain Layer wet-silt roughness (0.18) + Box Trigger applying CharacterController drag & AudioAlertRadius +20 m.',
    sourceDocs: ['24 §1', '26 §1', '27 §1', '30 §1'],
    defaults: {
      moveSpeedMultiplier: 0.55,
      sprintAllowed: false,
      dodgeAllowed: false,
      jumpAllowed: true,
      audioRadiusDeltaM: 20,
      footprintPersistenceMultiplier: 2.0,
      fogCutoffMeters: 130,
      canopyDensity: 0.72,
      hazardDps: 0,
      statusBuildupPerSec: 0,
      frictionMultiplier: 0.85,
      basinCoveragePct: 44,
      steppingFeatureDensityPct: 45,
    },
  },
  {
    id: 'poison-swamps',
    name: 'Poison Swamps',
    biomeRegion: 'Blighted Marsh',
    releaseTier: 'v1.1 Expansion',
    filterGroup: 'hazard',
    matrixSymbol: 'P',
    summary:
      'Shallow wadeable toxic bogs that steadily fill a Poison meter while low chartreuse-violet ground fog compresses sightlines to ~105 m.',
    traversalRole:
      'Risk-reward shortcut across blighted valleys; players chain rotting boardwalks and cypress root islands to keep toxin buildup below threshold.',
    proceduralRule:
      'Generates shallow 0.4–1.1 m stagnant pools between cypress root mounds, snaps modular rotting boardwalk bridges across narrow crossings, and curtains overhead deadwood with hanging moss.',
    steppingFeatureLabel: 'Rotting Boardwalks & Root Islands',
    statusEffectName: 'Swamp Poison',
    cureOrCounterplay:
      'Stay on raised cypress roots and boardwalk planks; harvest glowing marsh herbs on shore to purge Poison buildup.',
    fogIdentity: 'Low chartreuse-violet ground fog',
    fogColorHex: '#4F6B3A',
    surfaceColorHex: '#4D7C0F',
    deepColorHex: '#365314',
    accentColorHex: '#65A30D',
    canopyElements: ['Hanging Moss Curtains', 'Cypress Root Buttresses', 'Deadwood Canopy'],
    bioluminescenceNote: 'Violet-green toxic fungi mark dry root mounds and safe boardwalk pilings during mesopic nights.',
    unityUrpHook:
      'Local URP Volume ground-fog tint (#4F6B3A, cutoff ~105 m) + SwampToxinVolume ticking PoisonMeter while player feet are submerged.',
    sourceDocs: ['24 §1', '26 §1', '29 §2', '30 §1'],
    defaults: {
      moveSpeedMultiplier: 0.7,
      sprintAllowed: false,
      dodgeAllowed: true,
      jumpAllowed: true,
      audioRadiusDeltaM: 12,
      footprintPersistenceMultiplier: 1.5,
      fogCutoffMeters: 105,
      canopyDensity: 0.68,
      hazardDps: 2.5,
      statusBuildupPerSec: 18,
      frictionMultiplier: 0.8,
      basinCoveragePct: 48,
      steppingFeatureDensityPct: 55,
    },
  },
  {
    id: 'water-lakes',
    name: 'Water Lakes',
    biomeRegion: 'Temperate Forest',
    releaseTier: 'MVP Build First',
    filterGroup: 'traversal',
    matrixSymbol: 'W',
    summary:
      'Swimmable forest basins with noisy wading shallows that double as natural prey drinking spots and clean visual landmarks.',
    traversalRole:
      'Offers fast open crossing lines at the cost of exposed silhouettes and loud splashing in ankle-deep shallows.',
    proceduralRule:
      'Carves smooth valley basins below seaLevel with gravel shore blends, clearing foliageMask within 1.0 m above water so shorelines stay readable.',
    steppingFeatureLabel: 'Shoreline Boulders & Sandbars',
    statusEffectName: 'None',
    cureOrCounterplay:
      'Crouch along fern-covered banks to ambush drinking prey; cross deep channels silently at night when moonlight is low.',
    fogIdentity: 'Misty slate-grey forest fog',
    fogColorHex: '#64748B',
    surfaceColorHex: '#0284C7',
    deepColorHex: '#0369A1',
    accentColorHex: '#0EA5E9',
    canopyElements: ['Tall Ferns (0–2 m)', 'Staggered Pine Trunks (2–8 m)', 'Interlocking Canopy (8 m+)'],
    bioluminescenceNote: 'Looping firefly pockets hover over warm shoreline reeds at dusk and night.',
    unityUrpHook:
      'Built-in Exponential Squared Fog (~140 m) + URP water plane with depth-fade foam and SplashAudioTrigger on shallows.',
    sourceDocs: ['24 §1', '26 §1', '27 §1', '30 §1'],
    defaults: {
      moveSpeedMultiplier: 0.65,
      sprintAllowed: false,
      dodgeAllowed: false,
      jumpAllowed: true,
      audioRadiusDeltaM: 15,
      footprintPersistenceMultiplier: 0.4,
      fogCutoffMeters: 140,
      canopyDensity: 0.85,
      hazardDps: 0,
      statusBuildupPerSec: 0,
      frictionMultiplier: 0.9,
      basinCoveragePct: 38,
      steppingFeatureDensityPct: 30,
    },
  },
  {
    id: 'slime-lakes',
    name: 'Slime Lakes',
    biomeRegion: 'Toxic / Mire',
    releaseTier: 'v1.1 Expansion',
    filterGroup: 'hazard',
    matrixSymbol: 'S',
    summary:
      'Viscous corrosive sludge pools that completely disable jumping, inflict heavy drag, and erupt with sporadic gas pockets.',
    traversalRole:
      'Severe movement trap; wading in without a clear exit ramp leaves hunters pinned against ranged or stalking mire creatures.',
    proceduralRule:
      'Fills concave caldera craters with high-viscosity sludge meshes, spawns mangrove root bridges along edges, and scatters giant spore mushrooms.',
    steppingFeatureLabel: 'Mangrove Root Arches',
    statusEffectName: 'Acid Corrosion',
    cureOrCounterplay:
      'Stick to mangrove root walkways and giant mushroom caps; never jump-commit without spotting an exit bank.',
    fogIdentity: 'Sickly green miasma',
    fogColorHex: '#4D7C0F',
    surfaceColorHex: '#65A30D',
    deepColorHex: '#3F6212',
    accentColorHex: '#84CC16',
    canopyElements: ['Mangrove Root Tangles', 'Giant Fungal Caps', 'Low Miasma Haze'],
    bioluminescenceNote: 'Pulsing lime-green spore vents illuminate safe root crossings in the dark.',
    unityUrpHook:
      'Scrolling viscous URP Shader Graph + CorrosionZone disabling JumpInput and applying 4.0 HP/s acid ticks.',
    sourceDocs: ['24 §1', '26 §1', '30 §1'],
    defaults: {
      moveSpeedMultiplier: 0.42,
      sprintAllowed: false,
      dodgeAllowed: false,
      jumpAllowed: false,
      audioRadiusDeltaM: 8,
      footprintPersistenceMultiplier: 2.2,
      fogCutoffMeters: 115,
      canopyDensity: 0.74,
      hazardDps: 4.0,
      statusBuildupPerSec: 22,
      frictionMultiplier: 0.95,
      basinCoveragePct: 40,
      steppingFeatureDensityPct: 40,
    },
  },
  {
    id: 'lava-lakes',
    name: 'Lava Lakes',
    biomeRegion: 'Volcanic / Ashlands',
    releaseTier: 'v1.1 Expansion',
    filterGroup: 'hazard',
    matrixSymbol: 'V',
    summary:
      'Lethal molten basins creating hard area-denial barriers, funneling combat onto narrow basalt bridges and obsidian choke points.',
    traversalRole:
      'Absolute spatial denial; converts open valleys into high-stakes choke fights where knockback and positioning win encounters.',
    proceduralRule:
      'Carves steep volcanic fissures, snaps narrow basalt stepping bridges across shortest spans, and frames margins with obsidian spires and deadwood thickets.',
    steppingFeatureLabel: 'Basalt Bridges & Obsidian Slabs',
    statusEffectName: 'Thermal Burn',
    cureOrCounterplay:
      'Control basalt bridge choke points and use heavy melee impulses to knock enemies off ledges into molten basins.',
    fogIdentity: 'Amber ash haze',
    fogColorHex: '#92400E',
    surfaceColorHex: '#EA580C',
    deepColorHex: '#9A3412',
    accentColorHex: '#F97316',
    canopyElements: ['Obsidian Spires', 'Charred Deadwood Thickets', 'Drifting Ember Ash'],
    bioluminescenceNote: 'Self-emissive magma cracks act as natural silhouette backlights for approaching predators at night.',
    unityUrpHook:
      'URP Emissive Lava Shader (HDR intensity 2.8 + Bloom) + LethalHazardTrigger (35 HP/s) with heat-haze Local Volume.',
    sourceDocs: ['24 §1', '26 §1', '30 §1'],
    defaults: {
      moveSpeedMultiplier: 0.5,
      sprintAllowed: false,
      dodgeAllowed: false,
      jumpAllowed: true,
      audioRadiusDeltaM: 10,
      footprintPersistenceMultiplier: 0,
      fogCutoffMeters: 130,
      canopyDensity: 0.35,
      hazardDps: 35,
      statusBuildupPerSec: 45,
      frictionMultiplier: 0.9,
      basinCoveragePct: 36,
      steppingFeatureDensityPct: 35,
    },
  },
  {
    id: 'ice-lakes',
    name: 'Ice Lakes',
    biomeRegion: 'Glacial / Tundra',
    releaseTier: 'v1.1 Expansion',
    filterGroup: 'traversal',
    matrixSymbol: 'I',
    summary:
      'Low-friction frozen sheets enabling fast momentum slides at the risk of loud cracking ice acoustics that alert distant prey.',
    traversalRole:
      'High-speed open shortcut with poor braking control and massive acoustic signature; snow-drifted rock outcrops provide silent anchors.',
    proceduralRule:
      'Freezes flat basin plains at seaLevel, scatters snow-covered boulder islands for traction, and surrounds edges with tight frost-pine clusters.',
    steppingFeatureLabel: 'Snow-Drifted Boulder Anchors',
    statusEffectName: 'Frostbite Chill',
    cureOrCounterplay:
      'Brake onto snow-drifted boulders before drawing a bow, or use ice slide momentum to disengage from pack wolves.',
    fogIdentity: 'Pale cyan spindrift mist',
    fogColorHex: '#0284C7',
    surfaceColorHex: '#38BDF8',
    deepColorHex: '#0369A1',
    accentColorHex: '#7DD3FC',
    canopyElements: ['Tight Frost-Pine Clusters', 'Wind-Scoured Snow Drifts', 'Spindrift Gust Layers'],
    bioluminescenceNote: 'Moonlight reflects cleanly off glacial frost, amplifying pale-blue prey eye-shine across frozen flats.',
    unityUrpHook:
      'Low-friction PhysicMaterial (0.18) + IceCrackAudioEmitter broadcasting +28 m noise pulses on sprint or heavy landing.',
    sourceDocs: ['24 §1', '26 §1', '30 §1'],
    defaults: {
      moveSpeedMultiplier: 1.15,
      sprintAllowed: true,
      dodgeAllowed: true,
      jumpAllowed: true,
      audioRadiusDeltaM: 28,
      footprintPersistenceMultiplier: 1.3,
      fogCutoffMeters: 140,
      canopyDensity: 0.55,
      hazardDps: 0,
      statusBuildupPerSec: 8,
      frictionMultiplier: 0.18,
      basinCoveragePct: 42,
      steppingFeatureDensityPct: 35,
    },
  },
];

export function getBiomeTerrainById(id: BiomeTerrainId): BiomeTerrainDefinition {
  return BIOME_TERRAIN_DEFINITIONS.find((b) => b.id === id) ?? BIOME_TERRAIN_DEFINITIONS[0];
}

export function createDefaultBiomeModifierMap(): Record<BiomeTerrainId, BiomeEnvironmentalModifiers> {
  const map = {} as Record<BiomeTerrainId, BiomeEnvironmentalModifiers>;
  for (const def of BIOME_TERRAIN_DEFINITIONS) {
    map[def.id] = { ...def.defaults };
  }
  return map;
}

export function isBiomeModified(
  def: BiomeTerrainDefinition,
  mods: BiomeEnvironmentalModifiers,
): boolean {
  const d = def.defaults;
  return (
    Math.abs(mods.moveSpeedMultiplier - d.moveSpeedMultiplier) > 0.001 ||
    mods.sprintAllowed !== d.sprintAllowed ||
    mods.dodgeAllowed !== d.dodgeAllowed ||
    mods.jumpAllowed !== d.jumpAllowed ||
    mods.audioRadiusDeltaM !== d.audioRadiusDeltaM ||
    Math.abs(mods.footprintPersistenceMultiplier - d.footprintPersistenceMultiplier) > 0.001 ||
    mods.fogCutoffMeters !== d.fogCutoffMeters ||
    Math.abs(mods.canopyDensity - d.canopyDensity) > 0.001 ||
    Math.abs(mods.hazardDps - d.hazardDps) > 0.001 ||
    Math.abs(mods.statusBuildupPerSec - d.statusBuildupPerSec) > 0.001 ||
    Math.abs(mods.frictionMultiplier - d.frictionMultiplier) > 0.001 ||
    mods.basinCoveragePct !== d.basinCoveragePct ||
    mods.steppingFeatureDensityPct !== d.steppingFeatureDensityPct
  );
}

export function evaluateBiomeGameplayImpact(
  mods: BiomeEnvironmentalModifiers,
): BiomeGameplayImpact {
  const effectiveWalkSpeedMs = Number((BASE_WALK_SPEED_MS * mods.moveSpeedMultiplier).toFixed(2));
  const effectiveSprintSpeedMs = mods.sprintAllowed
    ? Number((BASE_SPRINT_SPEED_MS * mods.moveSpeedMultiplier).toFixed(2))
    : null;
  const alertSoundRadiusM = Math.round(BASE_FOOTSTEP_AUDIO_M + mods.audioRadiusDeltaM);
  const footprintLifetimeSec = Math.round(
    BASE_FOOTPRINT_LIFETIME_SEC * mods.footprintPersistenceMultiplier,
  );
  // Dense canopy compresses practical ground sightlines even when macro fog reaches further
  const canopySightlineCap = Math.round(160 - mods.canopyDensity * 95);
  const sightlineCeilingM = Math.min(mods.fogCutoffMeters, Math.max(30, canopySightlineCap));

  const timeToStatusTriggerSec =
    mods.statusBuildupPerSec > 0
      ? Number((100 / mods.statusBuildupPerSec).toFixed(1))
      : null;

  const timeToLethalSec =
    mods.hazardDps > 0 ? Number((BASE_PLAYER_HP / mods.hazardDps).toFixed(1)) : null;

  let traversalClass = 'Standard Wade';
  if (mods.hazardDps >= 20) {
    traversalClass = 'Lethal Area Denial';
  } else if (mods.hazardDps > 0 || mods.statusBuildupPerSec >= 15) {
    traversalClass = 'Toxic / Corrosive Hazard';
  } else if (mods.frictionMultiplier <= 0.3) {
    traversalClass = 'Low-Friction Slide';
  } else if (mods.moveSpeedMultiplier <= 0.58 || !mods.jumpAllowed) {
    traversalClass = 'Heavy Silt / Drag';
  }

  return {
    effectiveWalkSpeedMs,
    effectiveSprintSpeedMs,
    alertSoundRadiusM,
    footprintLifetimeSec,
    sightlineCeilingM,
    timeToStatusTriggerSec,
    timeToLethalSec,
    traversalClass,
  };
}

/**
 * Generates a deterministic 12x12 procedural basin cross-section preview
 * driven by worldSeed, basin coverage, stepping-feature density, and canopy density.
 */
export function generateBiomeBasinPreview(
  seed: number,
  biomeId: BiomeTerrainId,
  mods: BiomeEnvironmentalModifiers,
  size = 12,
): BasinPreviewCell[] {
  const biomeSalt = BIOME_TERRAIN_DEFINITIONS.findIndex((b) => b.id === biomeId) + 1;
  const cells: BasinPreviewCell[] = [];
  const center = (size - 1) / 2;
  const maxDist = Math.hypot(center, center);
  // Map basinCoveragePct (15..70) to normalized radial threshold (0.34..0.78)
  const basinRadiusNorm = 0.24 + (mods.basinCoveragePct / 100) * 0.78;
  const deepRadiusNorm = basinRadiusNorm * 0.56;

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const h = hash32(seed, x, z, biomeSalt * 17);
      const jitter = ((h % 1000) / 1000 - 0.5) * 0.18;
      const distNorm = Math.hypot(x - center, z - center) / maxDist + jitter;

      if (distNorm <= basinRadiusNorm) {
        // Stepping features (driftwood islands, boardwalk strips, basalt slabs)
        const stepRoll = (hash32(seed, x, z, biomeSalt * 31 + 3) % 100);
        const isBoardwalkLane =
          biomeId === 'poison-swamps' &&
          mods.steppingFeatureDensityPct >= 25 &&
          Math.abs(z - Math.floor(center)) <= 0 &&
          (x + (seed % 2)) % 2 === 0;
        const isBasaltBridge =
          biomeId === 'lava-lakes' &&
          mods.steppingFeatureDensityPct >= 20 &&
          Math.abs(x - Math.floor(center)) === 0;

        const steppingThreshold = Math.round(mods.steppingFeatureDensityPct * 0.32);
        if (isBoardwalkLane || isBasaltBridge || stepRoll < steppingThreshold) {
          cells.push({ x, z, kind: 'stepping', depthM: 0.0 });
        } else if (distNorm <= deepRadiusNorm) {
          const depth = Number((1.2 + ((h >>> 8) % 14) * 0.1).toFixed(1));
          cells.push({ x, z, kind: 'deep', depthM: depth });
        } else {
          const depth = Number((0.3 + ((h >>> 8) % 8) * 0.1).toFixed(1));
          cells.push({ x, z, kind: 'shallow', depthM: depth });
        }
      } else {
        const canopyRoll = (hash32(seed, x, z, biomeSalt * 53 + 7) % 100) / 100;
        const isCanopy = distNorm > basinRadiusNorm + 0.08 && canopyRoll < mods.canopyDensity;
        cells.push({ x, z, kind: isCanopy ? 'canopy' : 'shore', depthM: 0.0 });
      }
    }
  }

  return cells;
}

export function serializeBiomeProfileJson(
  def: BiomeTerrainDefinition,
  mods: BiomeEnvironmentalModifiers,
  worldSeed: number,
): string {
  const impact = evaluateBiomeGameplayImpact(mods);
  return JSON.stringify(
    {
      biomeId: def.id,
      name: def.name,
      biomeRegion: def.biomeRegion,
      seed: worldSeed >>> 0,
      modifiers: mods,
      derivedGameplayImpact: impact,
      atmosphere: {
        fogIdentity: def.fogIdentity,
        fogColorHex: def.fogColorHex,
        fogCutoffMeters: mods.fogCutoffMeters,
        canopyElements: def.canopyElements,
        bioluminescenceNote: def.bioluminescenceNote,
      },
      unityUrpHook: def.unityUrpHook,
    },
    null,
    2,
  );
}

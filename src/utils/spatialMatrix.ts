export const MATRIX_GRID_SIZE = 24;
export const MATRIX_CELL_SIZE = 4.0;
export const MATRIX_FLOOR_HEIGHT = 3.0;
export const MATRIX_SEA_LEVEL = 10.0;
export const MATRIX_LAYER0_Y = -12.0;

export const StratumFlags = {
  None: 0,
  HasSurface: 1 << 0,
  IsUnderwater: 1 << 1,
  HasUnderground: 1 << 2,
  HasBridge: 1 << 3,
  HasEntrance: 1 << 4,
} as const;

export const ZoneCode = {
  Wilderness: 0,
  CampBossAltar: 1,
  CampShack: 2,
  Road: 3,
  CampYard: 4,
  Buffer: 5,
  BossArena: 6,
} as const;

export type ZoneCodeValue = (typeof ZoneCode)[keyof typeof ZoneCode];

export type MatrixViewLayer = 'all' | 'surface' | 'underwater' | 'underground' | 'foliage';

export type TribeId = 'goblin' | 'elven' | 'demon';
export type CampScaleTier = 'small-simple' | 'medium-standard' | 'big-complex';
export type MatrixCampSlotId = 'west' | 'northeast' | 'southeast';

export interface TribeDefinition {
  id: TribeId;
  name: string;
  campLabel: string;
  mapCode: string;
  factionCode: number;
  eraCode: number;
  techProfile: string;
  architectureSummary: string;
  shackTypes: [string, string, string, string];
  totemMarks: [string, string, string, string];
  campProps: [string, string, string, string];
  bossByScale: Record<CampScaleTier, string>;
  clearEffect: string;
}

export interface CampScaleDefinition {
  id: CampScaleTier;
  label: string;
  shortLabel: string;
  complexitySummary: string;
  clearingRadius: number;
  blendRadius: number;
  hutCount: number;
  monsterCount: number;
  lieutenantCount: number;
  plotGrade: 'D' | 'C' | 'B' | 'A';
  rewardPoints: number;
  shackOffsets: readonly [number, number][];
}

export interface MatrixCampSlotConfig {
  slotId: MatrixCampSlotId;
  regionLabel: string;
  center: { x: number; z: number };
  elevation: number;
  tribe: TribeId;
  scale: CampScaleTier;
}

export type MatrixCampLayout = Record<
  MatrixCampSlotId,
  { tribe: TribeId; scale: CampScaleTier }
>;

export const TRIBE_LIST: TribeId[] = ['goblin', 'elven', 'demon'];
export const CAMP_SCALE_LIST: CampScaleTier[] = [
  'small-simple',
  'medium-standard',
  'big-complex',
];

export const TRIBE_DEFINITIONS: Record<TribeId, TribeDefinition> = {
  goblin: {
    id: 'goblin',
    name: 'Goblin Tribe',
    campLabel: 'Goblin Camp',
    mapCode: 'G',
    factionCode: 1,
    eraCode: 0,
    techProfile: 'Zero-tech prehistoric scavengers (mud-daub, bent pine branches, hides, sharpened stakes)',
    architectureSummary: 'Low crooked mud-and-branch huts clustered tightly around a smoky stone-ring firepit.',
    shackTypes: [
      'Crooked_MudBranch_Hut',
      'Stretched_Hide_LeanTo',
      'Slanted_Thatch_Hovel',
      'Bent_PineBough_Den',
    ],
    totemMarks: [
      'Skull_Antler_Totem',
      'Goblin_Bone_Cairn',
      'Hanging_Fang_Post',
      'Painted_Hide_Banner',
    ],
    campProps: [
      'StoneRing_Firepit',
      'Sharpened_Branch_Stakes',
      'Bone_Trophy_Heap',
      'Resin_Branch_Torch',
    ],
    bossByScale: {
      'small-simple': 'Goblin Scout Leader',
      'medium-standard': 'Goblin Tribe Warboss',
      'big-complex': 'Goblin Great-Chieftain + 2 Shamans',
    },
    clearEffect:
      'Extinguishes tribal war-fires, halts forest trail ambushes, and unlocks a safe stone-ring campfire.',
  },
  elven: {
    id: 'elven',
    name: 'Elven Tribe',
    campLabel: 'Elven Camp',
    mapCode: 'V',
    factionCode: 4,
    eraCode: 2,
    techProfile: 'Organic woodland craft (living bent-bough frames, woven vines, bark-thatch, carved antler & moonstone)',
    architectureSummary: 'Slanted woven-branch shelters and moss-bark bowers nestled beneath high canopy trees.',
    shackTypes: [
      'Woven_LivingRoot_Hut',
      'MossBark_Bower_Shelter',
      'BentBough_Vine_LeanTo',
      'Canopy_Perch_Lodge',
    ],
    totemMarks: [
      'Carved_Antler_Shrine',
      'Moonstone_Branch_Totem',
      'Woven_Leaf_Effigy',
      'Spirit_Chime_Bough',
    ],
    campProps: [
      'MossStone_Hearth',
      'Thorny_Vine_Barricade',
      'Woven_Reed_QuiverRack',
      'Glow_Spore_Lantern',
    ],
    bossByScale: {
      'small-simple': 'Elven Outrider Warden',
      'medium-standard': 'Elven Grove Huntmaster',
      'big-complex': 'Elven Elder Arch-Warden + 2 Sentinels',
    },
    clearEffect:
      'Calms woodland patrol horns, reveals glowing flora trail markers, and lifts canopy ambush pressure.',
  },
  demon: {
    id: 'demon',
    name: 'Demon Tribe',
    campLabel: 'Demon Camp',
    mapCode: 'D',
    factionCode: 5,
    eraCode: 1,
    techProfile: 'Barbaric zero-tech war-tribe (giant bone-rib arches, thick beast hides, charred skulls, jagged rocks)',
    architectureSummary: 'Crooked bone-ribbed pavilions and blood-stained hide shelters ringing a blazing ash hearth.',
    shackTypes: [
      'BoneRib_Hide_Shelter',
      'Charred_Skull_Hovel',
      'Jagged_Boulder_LeanTo',
      'Barbaric_Pelt_Pavilion',
    ],
    totemMarks: [
      'Horned_Skull_Monolith',
      'Ribcage_War_Totem',
      'Ash_Blood_Cairn',
      'Charred_Antler_Pike',
    ],
    campProps: [
      'Blazing_Ash_Firepit',
      'Jagged_Bone_StakeRing',
      'Flint_Cleaver_Heap',
      'Smoldering_Skull_Pile',
    ],
    bossByScale: {
      'small-simple': 'Demon Stalker Alpha',
      'medium-standard': 'Demon Tribe Overlord',
      'big-complex': 'Abyssal Demon Warlord + 2 Brutes',
    },
    clearEffect:
      'Breaks barbaric war-horn reinforcements across the woods and drops a Warlord Bone-Seal.',
  },
};

export const CAMP_SCALE_DEFINITIONS: Record<CampScaleTier, CampScaleDefinition> = {
  'small-simple': {
    id: 'small-simple',
    label: 'Small · Simple',
    shortLabel: 'Small',
    complexitySummary: 'Compact 4-hut scouting camp with 1 open firepit ring (fast to clear & build).',
    clearingRadius: 1.7,
    blendRadius: 1.8,
    hutCount: 4,
    monsterCount: 12,
    lieutenantCount: 0,
    plotGrade: 'D',
    rewardPoints: 500,
    shackOffsets: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
  },
  'medium-standard': {
    id: 'medium-standard',
    label: 'Medium · Standard',
    shortLabel: 'Medium',
    complexitySummary: 'Classic 8-hut tribal camp with 20–24 patrolling monsters + 1 Camp Boss.',
    clearingRadius: 2.5,
    blendRadius: 2.0,
    hutCount: 8,
    monsterCount: 24,
    lieutenantCount: 0,
    plotGrade: 'C',
    rewardPoints: 1000,
    shackOffsets: [
      [-2, -1],
      [-1, -2],
      [1, -2],
      [2, -1],
      [2, 1],
      [1, 2],
      [-1, 2],
      [-2, 1],
    ],
  },
  'big-complex': {
    id: 'big-complex',
    label: 'Big · Complex',
    shortLabel: 'Big',
    complexitySummary: 'Layered 12-hut stronghold with outer watch-shelters, inner boss hearth & 30 monsters.',
    clearingRadius: 3.1,
    blendRadius: 2.0,
    hutCount: 12,
    monsterCount: 30,
    lieutenantCount: 2,
    plotGrade: 'A',
    rewardPoints: 1800,
    shackOffsets: [
      [-2, -1],
      [-1, -2],
      [1, -2],
      [2, -1],
      [2, 1],
      [1, 2],
      [-1, 2],
      [-2, 1],
      [-3, 0],
      [0, -3],
      [3, 0],
      [0, 3],
    ],
  },
};

export const CAMP_SLOT_ANCHORS: Record<
  MatrixCampSlotId,
  { regionLabel: string; center: { x: number; z: number }; elevation: number }
> = {
  west: {
    regionLabel: 'West Woods Clearing',
    center: { x: 5, z: 5 },
    elevation: 16.5,
  },
  northeast: {
    regionLabel: 'Northeast Canopy Glade',
    center: { x: 19, z: 4 },
    elevation: 18.2,
  },
  southeast: {
    regionLabel: 'Southeast Crag Highland',
    center: { x: 18, z: 17 },
    elevation: 17.5,
  },
};

export const DEFAULT_CAMP_LAYOUT: MatrixCampLayout = {
  west: { tribe: 'goblin', scale: 'medium-standard' },
  northeast: { tribe: 'elven', scale: 'small-simple' },
  southeast: { tribe: 'demon', scale: 'big-complex' },
};

export function getDefaultCampLayoutForPreset(presetId: string): MatrixCampLayout {
  if (presetId === 'elf-world') {
    return {
      west: { tribe: 'elven', scale: 'big-complex' },
      northeast: { tribe: 'goblin', scale: 'small-simple' },
      southeast: { tribe: 'demon', scale: 'medium-standard' },
    };
  }
  if (presetId === 'netherworld') {
    return {
      west: { tribe: 'goblin', scale: 'small-simple' },
      northeast: { tribe: 'demon', scale: 'medium-standard' },
      southeast: { tribe: 'demon', scale: 'big-complex' },
    };
  }
  return {
    west: { ...DEFAULT_CAMP_LAYOUT.west },
    northeast: { ...DEFAULT_CAMP_LAYOUT.northeast },
    southeast: { ...DEFAULT_CAMP_LAYOUT.southeast },
  };
}

export interface SurfaceCell {
  x: number;
  z: number;
  elevation: number;
  waterLevel: number;
  stratum: number;
  zone: ZoneCodeValue;
  biomeAndStyle: number;
  cellSeed: number;
  subLayer0: number;
  foliageMask: number;
  facing: number; // 0=N, 1=E, 2=S, 3=W
}

export interface MatrixRealmPreset {
  id: string;
  label: string;
  defaultSeed: number;
  primaryBiomeCode: number;
  treeLabel: string;
  weatheringPreset: string;
  gravityScale: number;
}

export const MATRIX_REALM_PRESETS: MatrixRealmPreset[] = [
  {
    id: 'sunken-ash',
    label: 'Realm of Ashwood',
    defaultSeed: 40771,
    primaryBiomeCode: 0,
    treeLabel: 'AshPine_Tree',
    weatheringPreset: 'moss_and_ash',
    gravityScale: 1.0,
  },
  {
    id: 'elf-world',
    label: 'Primeval Canopy Wilds',
    defaultSeed: 19402,
    primaryBiomeCode: 4,
    treeLabel: 'Starleaf_CanopyTree',
    weatheringPreset: 'golden_moss',
    gravityScale: 0.92,
  },
  {
    id: 'netherworld',
    label: 'Scorched Crag Wilds',
    defaultSeed: 90442,
    primaryBiomeCode: 5,
    treeLabel: 'Charred_BasaltSpire',
    weatheringPreset: 'volcanic_ash',
    gravityScale: 1.25,
  },
  {
    id: 'heavenworld',
    label: 'Highland Mist Wilds',
    defaultSeed: 11088,
    primaryBiomeCode: 7,
    treeLabel: 'Jade_CloudCypress',
    weatheringPreset: 'gold_patina',
    gravityScale: 0.65,
  },
  {
    id: 'zombie-megacity',
    label: 'Blighted Outskirts Wilds',
    defaultSeed: 20489,
    primaryBiomeCode: 9,
    treeLabel: 'Overgrown_StreetOak',
    weatheringPreset: 'rust_and_grime',
    gravityScale: 1.0,
  },
  {
    id: 'cyberpunk-spire',
    label: 'Storm-Scarred Badlands',
    defaultSeed: 77021,
    primaryBiomeCode: 11,
    treeLabel: 'Gnarled_StormPine',
    weatheringPreset: 'wet_stone_moss',
    gravityScale: 1.0,
  },
  {
    id: 'xianxia-sect',
    label: 'Nine-Peaks Primal Wilds',
    defaultSeed: 33901,
    primaryBiomeCode: 12,
    treeLabel: 'Cloud_SpiritPine',
    weatheringPreset: 'jade_qi_mist',
    gravityScale: 0.78,
  },
  {
    id: 'eldritch-harbor',
    label: 'Foggy Moorland Wilds',
    defaultSeed: 61844,
    primaryBiomeCode: 13,
    treeLabel: 'Gnarled_FogCypress',
    weatheringPreset: 'sepia_salt_fog',
    gravityScale: 1.0,
  },
];

export const BIOME_NAMES: Record<number, string> = {
  0: 'AshForest',
  1: 'ObsidianCoast',
  2: 'NaturalBasin',
  3: 'DeepCrypt',
  4: 'StarleafGlade',
  5: 'DemonWaste',
  6: 'BrimstoneRidge',
  7: 'HighlandWilds',
  8: 'MistBasin',
  9: 'OvergrownWilds',
  10: 'FloodedMarsh',
  11: 'StormBadlands',
  12: 'PrimalMistPeak',
  13: 'EldritchMoor',
};

export const ERA_NAMES: Record<number, string> = {
  0: 'Prehistoric_Hide_Branch',
  1: 'Barbaric_Bone_Mud',
  2: 'Woodland_LivingRoot_Craft',
  3: 'StoneAge_Fieldstone',
  4: 'Crude_Thatch_Den',
};

export const FACTION_NAMES: Record<number, string> = {
  0: 'Wilderness',
  1: 'GoblinTribe',
  2: 'MarshKin',
  3: 'PrimalRaiders',
  4: 'ElvenTribe',
  5: 'DemonTribe',
};

export const ZONE_NAMES: Record<ZoneCodeValue, string> = {
  0: 'Wilderness',
  1: 'CampBossAltar',
  2: 'CampShack',
  3: 'Road',
  4: 'CampYard',
  5: 'Buffer',
  6: 'BossArena',
};

export const FACING_LABELS = ['North (0)', 'East (1)', 'South (2)', 'West (3)'] as const;

export function getTribeFromFactionCode(factionCode: number): TribeDefinition {
  if (factionCode === TRIBE_DEFINITIONS.elven.factionCode) return TRIBE_DEFINITIONS.elven;
  if (factionCode === TRIBE_DEFINITIONS.demon.factionCode) return TRIBE_DEFINITIONS.demon;
  return TRIBE_DEFINITIONS.goblin;
}

export function getResolvedCampSlots(
  campLayout: MatrixCampLayout = DEFAULT_CAMP_LAYOUT,
): MatrixCampSlotConfig[] {
  return (['west', 'northeast', 'southeast'] as MatrixCampSlotId[]).map((slotId) => {
    const anchor = CAMP_SLOT_ANCHORS[slotId];
    const cfg = campLayout[slotId];
    return {
      slotId,
      regionLabel: anchor.regionLabel,
      center: anchor.center,
      elevation: anchor.elevation,
      tribe: cfg.tribe,
      scale: cfg.scale,
    };
  });
}

export function packStyle(biome: number, era: number, faction: number): number {
  return ((biome & 0x3f) | ((era & 0x1f) << 6) | ((faction & 0x1f) << 11)) & 0xffff;
}

export function unpackStyle(packed: number): { biome: number; era: number; faction: number } {
  return {
    biome: packed & 0x3f,
    era: (packed >> 6) & 0x1f,
    faction: (packed >> 11) & 0x1f,
  };
}

export function packSubCell(subType: number, openingsNESW: number, specialTag: number): number {
  return ((subType & 0x03) | ((openingsNESW & 0x0f) << 2) | ((specialTag & 0x03) << 6)) & 0xff;
}

export function unpackSubCell(packed: number): {
  subType: number;
  subTypeName: string;
  openingsNESW: number;
  openingsBinary: string;
  specialTag: number;
  specialName: string;
} {
  const subType = packed & 0x03;
  const openingsNESW = (packed >> 2) & 0x0f;
  const specialTag = (packed >> 6) & 0x03;
  const subNames = ['SolidRock', 'Rough_BurrowTunnel', 'Cavern_BossChamber', 'Cave_RockArch'];
  const specialNames = ['None', 'EntranceStairs', 'HoardPile', 'BossTrigger'];
  return {
    subType,
    subTypeName: subNames[subType] ?? 'SolidRock',
    openingsNESW,
    openingsBinary: `0b${openingsNESW.toString(2).padStart(4, '0')}`,
    specialTag,
    specialName: specialNames[specialTag] ?? 'None',
  };
}

export function hash32(seed: number, x: number, z: number, layer = 0): number {
  let h =
    ((seed >>> 0) ^
      (Math.imul(x, 374761393) >>> 0) ^
      (Math.imul(z, 668265263) >>> 0) ^
      (Math.imul(layer, 2147483647) >>> 0)) >>>
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function smoothStep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function encodeSurfaceCellHex(cell: SurfaceCell): string {
  const buffer = new ArrayBuffer(16);
  const view = new DataView(buffer);
  view.setFloat32(0, cell.elevation, true);
  view.setFloat32(4, cell.waterLevel, true);
  view.setUint8(8, cell.stratum & 0xff);
  view.setUint8(9, cell.zone & 0xff);
  view.setUint16(10, cell.biomeAndStyle & 0xffff, true);
  view.setUint32(12, cell.cellSeed >>> 0, true);
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

export function formatStratumFlags(flags: number): string[] {
  const labels: string[] = [];
  if (flags & StratumFlags.HasSurface) labels.push('HasSurface');
  if (flags & StratumFlags.IsUnderwater) labels.push('IsUnderwater');
  if (flags & StratumFlags.HasUnderground) labels.push('HasUnderground');
  if (flags & StratumFlags.HasBridge) labels.push('HasBridge');
  if (flags & StratumFlags.HasEntrance) labels.push('HasEntrance');
  return labels.length > 0 ? labels : ['None'];
}

function facingTowardCenter(x: number, z: number, cx: number, cz: number): number {
  const dx = cx - x;
  const dz = cz - z;
  if (Math.abs(dx) >= Math.abs(dz)) {
    return dx >= 0 ? 1 : 3; // East : West
  }
  return dz >= 0 ? 2 : 0; // South : North
}

export function generateWorldMatrix(
  worldSeed: number,
  preset: MatrixRealmPreset = MATRIX_REALM_PRESETS[0],
  campLayout: MatrixCampLayout = DEFAULT_CAMP_LAYOUT,
): SurfaceCell[] {
  const N = MATRIX_GRID_SIZE;
  const cells: SurfaceCell[] = new Array(N * N);
  const idx = (x: number, z: number) => z * N + x;

  const wildernessPacked = packStyle(preset.primaryBiomeCode, 0, 0);
  const basinPacked = packStyle(2, 0, 0);

  const phase = ((worldSeed >>> 0) % 97) * 0.015;

  // PASS 1: Layered Heightmap + Natural River / Hazard Basin Carving (ZERO sunken cities)
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const continent = 0.5 + 0.5 * Math.sin(x * 0.14 + phase) * Math.cos(z * 0.12 - phase);
      const ridge = 1 - Math.abs(Math.sin((x + z) * 0.25));
      const rawH = lerp(6.0, 26.0, smoothStep(0.15, 0.85, continent * 0.7 + ridge * 0.3));

      const riverCenterX = 12.0 + Math.sin(z * 0.35) * 1.6;
      const distRiver = Math.abs(x - riverCenterX);
      const riverMask = 1 - smoothStep(1.2, 3.2, distRiver);
      const h = lerp(rawH, MATRIX_SEA_LEVEL - 4.5, riverMask);

      cells[idx(x, z)] = {
        x,
        z,
        elevation: Math.round(h * 100) / 100,
        waterLevel: MATRIX_SEA_LEVEL,
        stratum: h >= MATRIX_SEA_LEVEL ? StratumFlags.HasSurface : StratumFlags.IsUnderwater,
        zone: ZoneCode.Wilderness,
        biomeAndStyle: h >= MATRIX_SEA_LEVEL ? wildernessPacked : basinPacked,
        cellSeed: hash32(worldSeed, x, z, 0),
        subLayer0: 0,
        foliageMask: 0,
        facing: 0,
      };
    }
  }

  // PASS 2: Organic Dry-Land Tribal Camps (Goblin, Elven, Demon — Small/Simple to Big/Complex)
  const slots = getResolvedCampSlots(campLayout);
  for (const slot of slots) {
    const tribeDef = TRIBE_DEFINITIONS[slot.tribe];
    const scaleDef = CAMP_SCALE_DEFINITIONS[slot.scale];
    const style = packStyle(
      preset.primaryBiomeCode,
      tribeDef.eraCode,
      tribeDef.factionCode,
    );
    const { x: cx, z: cz } = slot.center;

    // Gentle dry-land clearing leveling
    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        const d = Math.hypot(x - cx, z - cz);
        if (d > scaleDef.clearingRadius + scaleDef.blendRadius) continue;
        const c = cells[idx(x, z)];
        // Never overwrite deep river channel cells
        if (x >= 10 && x <= 14 && c.elevation < MATRIX_SEA_LEVEL) continue;
        const w = 1 - smoothStep(scaleDef.clearingRadius, scaleDef.clearingRadius + scaleDef.blendRadius, d);
        c.elevation = Math.round(lerp(c.elevation, slot.elevation, w) * 100) / 100;
        if (d <= scaleDef.clearingRadius) {
          c.biomeAndStyle = style;
          c.stratum = StratumFlags.HasSurface;
          c.zone = ZoneCode.CampYard;
          c.facing = facingTowardCenter(x, z, cx, cz);
        }
      }
    }

    // Center Camp Boss Hearth / Totem Clearing
    const centerCell = cells[idx(cx, cz)];
    centerCell.elevation = slot.elevation;
    centerCell.stratum = StratumFlags.HasSurface;
    centerCell.zone = ZoneCode.CampBossAltar;
    centerCell.biomeAndStyle = style;
    centerCell.facing = 2;

    // Scattered crooked tribal shelters facing inward toward the firepit
    for (const [dx, dz] of scaleDef.shackOffsets) {
      const sx = cx + dx;
      const sz = cz + dz;
      if (sx < 0 || sx >= N || sz < 0 || sz >= N) continue;
      const shackCell = cells[idx(sx, sz)];
      shackCell.elevation = slot.elevation;
      shackCell.stratum = StratumFlags.HasSurface;
      shackCell.zone = ZoneCode.CampShack;
      shackCell.biomeAndStyle = style;
      shackCell.facing = facingTowardCenter(sx, sz, cx, cz);
    }
  }

  // PASS 3: Trodden Game Trail & Fallen-Log River Crossing linking all 3 tribal camps
  const paintTrailCell = (x: number, z: number, targetY: number) => {
    const c = cells[idx(x, z)];
    if (c.zone === ZoneCode.CampShack || c.zone === ZoneCode.CampBossAltar) return;
    if (c.elevation < MATRIX_SEA_LEVEL) {
      c.zone = ZoneCode.Road;
      c.stratum |= StratumFlags.HasBridge;
    } else {
      c.zone = ZoneCode.Road;
      c.elevation = Math.round(lerp(c.elevation, targetY, 0.7) * 100) / 100;
    }
  };

  // West-to-East main trail across river at z = 9
  for (let x = 5; x <= 18; x++) {
    const z = 9;
    paintTrailCell(x, z, 15.8);
    if (z - 1 >= 0 && cells[idx(x, z - 1)].zone === ZoneCode.Wilderness) {
      cells[idx(x, z - 1)].zone = ZoneCode.Buffer;
    }
    if (z + 1 < N && cells[idx(x, z + 1)].zone === ZoneCode.Wilderness) {
      cells[idx(x, z + 1)].zone = ZoneCode.Buffer;
    }
  }

  // North spur up to Northeast Camp (19, 4)
  for (let z = 8; z >= 6; z--) {
    paintTrailCell(18, z, 17.2);
  }

  // South spur down to Southeast Camp (18, 17)
  for (let z = 10; z <= 14; z++) {
    paintTrailCell(18, z, 16.6);
    if (cells[idx(17, z)].zone === ZoneCode.Wilderness) cells[idx(17, z)].zone = ZoneCode.Buffer;
    if (cells[idx(19, z)].zone === ZoneCode.Wilderness) cells[idx(19, z)].zone = ZoneCode.Buffer;
  }

  // PASS 4: Underground Layer 0 (Y = -12.0m): Natural Cave Entry -> Burrow -> Hoard -> Hall -> Boss Arena
  const carveSubCell = (
    x: number,
    z: number,
    subType: number,
    openings: number,
    special: number,
    surfaceEntrance: boolean,
  ) => {
    const c = cells[idx(x, z)];
    c.subLayer0 = packSubCell(subType, openings, special);
    c.stratum |= StratumFlags.HasUnderground;
    if (surfaceEntrance) {
      c.stratum |= StratumFlags.HasEntrance;
    }
  };

  carveSubCell(7, 15, 3, 0b0010, 1, true); // Cave Entry (E)
  carveSubCell(8, 15, 3, 0b1010, 0, false); // Burrow Tunnel (W+E)
  carveSubCell(9, 15, 1, 0b1100, 2, false); // Burrow Turn + Hoard (W+S)
  carveSubCell(9, 16, 1, 0b0101, 0, false); // Cavern Hall (N+S)
  carveSubCell(9, 17, 2, 0b0001, 3, false); // Boss Arena (N)

  // PASS 5: Foliage Exclusion Mask (keeps tribal huts, firepit yards, trails & water clean)
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const c = cells[idx(x, z)];
      const blocked =
        c.zone !== ZoneCode.Wilderness ||
        c.elevation < MATRIX_SEA_LEVEL + 1.0 ||
        (c.stratum & StratumFlags.HasEntrance) !== 0;
      const slope =
        x + 1 < N ? Math.abs(cells[idx(x + 1, z)].elevation - c.elevation) : 0;
      c.foliageMask = !blocked && slope < 2.2 ? 1.0 : 0.0;
    }
  }

  return cells;
}

export function resolveCellObjects(
  cell: SurfaceCell,
  preset: MatrixRealmPreset = MATRIX_REALM_PRESETS[0],
  campLayout: MatrixCampLayout = DEFAULT_CAMP_LAYOUT,
): string[] {
  const objs: string[] = [];
  const s = cell.cellSeed >>> 0;
  const style = unpackStyle(cell.biomeAndStyle);
  const tribe = getTribeFromFactionCode(style.faction);
  const slots = getResolvedCampSlots(campLayout);

  // Locate nearest camp slot for accurate scale readout
  const matchingSlot = slots.find(
    (sl) => Math.hypot(sl.center.x - cell.x, sl.center.z - cell.z) <= 3.6,
  );
  const scaleDef = matchingSlot
    ? CAMP_SCALE_DEFINITIONS[matchingSlot.scale]
    : CAMP_SCALE_DEFINITIONS['medium-standard'];

  if ((cell.stratum & StratumFlags.HasBridge) !== 0) {
    objs.push(
      `Fallen_Log_RiverCrossing @ Y=${(MATRIX_SEA_LEVEL + 1.4).toFixed(1)}m (Zero-tech trunk & boulders seated to ${cell.elevation.toFixed(1)}m riverbed)`,
    );
  } else if (cell.zone === ZoneCode.CampBossAltar) {
    const bossName = tribe.bossByScale[scaleDef.id];
    objs.push(
      `${tribe.campLabel} Hearth @ Y=${cell.elevation.toFixed(1)}m (${scaleDef.label} · ${tribe.name})`,
    );
    objs.push(
      `Boss Spawn: ${bossName} + ${scaleDef.monsterCount} tribal monsters across ${scaleDef.hutCount} shelters`,
    );
    objs.push(
      `Centerpiece: ${tribe.totemMarks[0]} · ${tribe.campProps[0]} (#F59E0B) · Chieftain Shelter`,
    );
  } else if (cell.zone === ZoneCode.CampShack) {
    const shackType = tribe.shackTypes[s % tribe.shackTypes.length];
    const mark = tribe.totemMarks[(s >>> 4) % tribe.totemMarks.length];
    const prop = tribe.campProps[(s >>> 8) % tribe.campProps.length];
    const leanDeg = ((s >>> 12) % 9) - 4;
    const heightM = (2.3 + ((s >>> 16) % 9) * 0.1).toFixed(1);
    const localSquad = scaleDef.id === 'small-simple' ? 2 + (s % 2) : 3 + ((s >>> 20) % 2);
    objs.push(
      `Packed_Earth_GroundSkirt_0.4m @ Y=${cell.elevation.toFixed(1)}m (${tribe.name} · Zero tech)`,
    );
    objs.push(
      `Small Crooked Shelter (${scaleDef.shortLabel}): ${shackType} (${heightM}m tall, Lean ${leanDeg >= 0 ? '+' : ''}${leanDeg}°) · Opening=${FACING_LABELS[cell.facing]}`,
    );
    objs.push(
      `Tribal Squad: ${localSquad} ${tribe.id}s · Totem=${mark} · Prop=${prop}`,
    );
  } else if (cell.zone === ZoneCode.CampYard) {
    const prop = tribe.campProps[s % tribe.campProps.length];
    objs.push(
      `${tribe.campLabel} Clearing @ Y=${cell.elevation.toFixed(1)}m (${scaleDef.label} · FoliageMask=0.0)`,
    );
    objs.push(
      `Tribal Props: ${prop} · Patrol Waypoint (${scaleDef.monsterCount} monsters + 1 Boss)`,
    );
  } else if (cell.zone === ZoneCode.Road) {
    objs.push(`Trodden_GameTrail @ Y=${cell.elevation.toFixed(1)}m (FoliageMask=0.0)`);
  } else if (cell.foliageMask > 0.5 && s % 5 === 0) {
    objs.push(
      `${preset.treeLabel} @ (${cell.x * MATRIX_CELL_SIZE}m, ${cell.elevation.toFixed(1)}m, ${cell.z * MATRIX_CELL_SIZE}m)`,
    );
  }

  if ((cell.stratum & StratumFlags.HasEntrance) !== 0) {
    objs.push(
      `Natural_CaveMouth @ Y=${cell.elevation.toFixed(1)}m -> Layer 0 (${MATRIX_LAYER0_Y.toFixed(1)}m)`,
    );
  }

  if ((cell.stratum & StratumFlags.HasUnderground) !== 0) {
    const sub = unpackSubCell(cell.subLayer0);
    objs.push(
      `Layer 0 @ Y=${MATRIX_LAYER0_Y.toFixed(1)}m: ${sub.subTypeName} · Openings=${sub.openingsBinary} · Tag=${sub.specialName}`,
    );
  }

  if (objs.length === 0) {
    if ((cell.stratum & StratumFlags.IsUnderwater) !== 0) {
      objs.push(
        `Natural River / Hazard Basin @ Y=${cell.elevation.toFixed(1)}m (Depth ${(cell.waterLevel - cell.elevation).toFixed(1)}m · Zero Sunken Buildings)`,
      );
    } else if (cell.zone === ZoneCode.Buffer) {
      objs.push(`Trail Clearance Buffer @ Y=${cell.elevation.toFixed(1)}m (No-clip halo)`);
    } else {
      objs.push(`Open Wilderness Terrain @ Y=${cell.elevation.toFixed(1)}m`);
    }
  }

  return objs;
}

export type QuestTier = 'Main Quest' | 'Branch Quest' | 'Hidden Quest';

export interface RealmQuestSite {
  id: string;
  slotId?: MatrixCampSlotId;
  tribeId?: TribeId;
  scaleTier?: CampScaleTier;
  code: string;
  name: string;
  tier: QuestTier;
  plotGrade: 'D' | 'C' | 'B' | 'A';
  rewardPoints: number;
  monsterCount: number;
  bossName: string;
  shackCount: number;
  x: number;
  z: number;
  stratumLabel: string;
  objective: string;
  jigsawModules: string[];
  clearEffect: string;
}

export function generateRealmQuestSites(
  _worldSeed: number,
  cells: SurfaceCell[],
  preset: MatrixRealmPreset = MATRIX_REALM_PRESETS[0],
  campLayout: MatrixCampLayout = DEFAULT_CAMP_LAYOUT,
): RealmQuestSite[] {
  const slots = getResolvedCampSlots(campLayout);
  const bossCaveCell = cells[17 * MATRIX_GRID_SIZE + 9];

  const surfaceCampSites: RealmQuestSite[] = slots.map((slot) => {
    const tribe = TRIBE_DEFINITIONS[slot.tribe];
    const scale = CAMP_SCALE_DEFINITIONS[slot.scale];
    const cell = cells[slot.center.z * MATRIX_GRID_SIZE + slot.center.x];
    const bossName = tribe.bossByScale[slot.scale];
    const tier: QuestTier =
      slot.scale === 'big-complex' ? 'Main Quest' : 'Branch Quest';

    return {
      id: `quest-camp-${slot.slotId}`,
      slotId: slot.slotId,
      tribeId: slot.tribe,
      scaleTier: slot.scale,
      code: tribe.mapCode,
      name: `${tribe.campLabel} (${scale.label})`,
      tier,
      plotGrade: scale.plotGrade,
      rewardPoints: scale.rewardPoints,
      monsterCount: scale.monsterCount,
      bossName,
      shackCount: scale.hutCount,
      x: slot.center.x,
      z: slot.center.z,
      stratumLabel: `${slot.regionLabel} (${cell.elevation.toFixed(1)}m) · ${scale.hutCount} Crooked Shelters`,
      objective: `Clear ${scale.monsterCount} ${tribe.name} warriors across ${scale.hutCount} zero-tech shelters (${scale.label}) and defeat the ${bossName}.`,
      jigsawModules: [
        `${tribe.shackTypes[0]} ×${Math.ceil(scale.hutCount / 2)}`,
        `${tribe.shackTypes[1]} ×${Math.floor(scale.hutCount / 2)}`,
        `${tribe.totemMarks[0]} (Center Hearth)`,
        `${tribe.campProps[0]} & ${tribe.campProps[1]}`,
        ...(slot.scale === 'big-complex' ? ['Outer_Sentry_Ring ×4', 'Lieutenant_Hearth ×2'] : []),
      ],
      clearEffect: tribe.clearEffect,
    };
  });

  const cavernBossSite: RealmQuestSite = {
    id: 'quest-boss-cavern',
    code: 'W',
    name: 'Deep Boss Alcove Cavern',
    tier: 'Hidden Quest',
    plotGrade: 'B',
    rewardPoints: 1500,
    monsterCount: 22,
    bossName: `${preset.label} Apex Boss`,
    shackCount: 0,
    x: bossCaveCell.x,
    z: bossCaveCell.z,
    stratumLabel: `SubLayer0 Boss Lair (${MATRIX_LAYER0_Y.toFixed(0)}m)`,
    objective: `Fight through 22 subterranean guardians and defeat the ${preset.label} Apex Boss inside the dark rocky alcove.`,
    jigsawModules: [
      'Jagged_Cavern_Mouth',
      'Shadow_Rock_Passage',
      'Dark_LocalVolume_BossArena',
      'High_Ledge_Shortcut',
    ],
    clearEffect:
      'Completes the Realm Hunt mandate, calms night storm intensity, and opens the Core Extraction Portal (2.0× Pts).',
  };

  return [...surfaceCampSites, cavernBossSite];
}

export interface ActiveBiomeExportPayload {
  biomeId: string;
  name: string;
  biomeRegion: string;
  fogColorHex: string;
  modifiers: Record<string, number | boolean>;
}

export function buildWorldConfigJson(
  worldSeed: number,
  preset: MatrixRealmPreset,
  activeBiome?: ActiveBiomeExportPayload,
  campLayout: MatrixCampLayout = DEFAULT_CAMP_LAYOUT,
): string {
  const cells = generateWorldMatrix(worldSeed, preset, campLayout);
  const missionSites = generateRealmQuestSites(worldSeed, cells, preset, campLayout);
  const slots = getResolvedCampSlots(campLayout);

  const config = {
    realmId: preset.id,
    realmName: preset.label,
    seed: worldSeed >>> 0,
    worldSizeMeters: 4096,
    chunkSizeCells: 64,
    gridCellSize: MATRIX_CELL_SIZE,
    floorHeightMeters: MATRIX_FLOOR_HEIGHT,
    seaLevel: MATRIX_SEA_LEVEL,
    gravityScale: preset.gravityScale,
    terrain: {
      continentScale: 0.0006,
      plateauFlattenStrength: 0.55,
      ridgeWeight: 0.55,
      riverCount: 6,
    },
    tribalCamps: {
      citiesAbandoned: true,
      sunkenCitiesEnabled: false,
      dryCityLotsEnabled: false,
      techLevel: 'zero_technology_prehistoric_and_woodland_tribal',
      supportedTribes: TRIBE_LIST.map((id) => ({
        id,
        name: TRIBE_DEFINITIONS[id].name,
        campLabel: TRIBE_DEFINITIONS[id].campLabel,
        techProfile: TRIBE_DEFINITIONS[id].techProfile,
      })),
      supportedScales: CAMP_SCALE_LIST.map((id) => ({
        id,
        label: CAMP_SCALE_DEFINITIONS[id].label,
        huts: CAMP_SCALE_DEFINITIONS[id].hutCount,
        monsters: CAMP_SCALE_DEFINITIONS[id].monsterCount,
        lieutenants: CAMP_SCALE_DEFINITIONS[id].lieutenantCount,
      })),
      activeCamps: slots.map((slot) => {
        const tribe = TRIBE_DEFINITIONS[slot.tribe];
        const scale = CAMP_SCALE_DEFINITIONS[slot.scale];
        return {
          slot: slot.slotId,
          region: slot.regionLabel,
          tribe: tribe.id,
          tribeName: tribe.name,
          scale: scale.id,
          scaleLabel: scale.label,
          boss: tribe.bossByScale[slot.scale],
          monsterCount: scale.monsterCount,
          crookedHuts: scale.hutCount,
          gridCoord: [slot.center.x, slot.center.z],
          hutPrefabs: tribe.shackTypes,
        };
      }),
    },
    roads: {
      style: 'trodden_game_trail_and_fallen_logs',
      widthMeters: 3.5,
      shoulderBlendMeters: 5.0,
      slopePenalty: 45.0,
    },
    biomes: {
      forestDensity:
        activeBiome && typeof activeBiome.modifiers.canopyDensity === 'number'
          ? activeBiome.modifiers.canopyDensity
          : 0.7,
      maxTreeSlopeDeg: 25.0,
      weatheringPreset: preset.weatheringPreset,
      ...(activeBiome
        ? {
            activeHazardBasin: {
              id: activeBiome.biomeId,
              name: activeBiome.name,
              region: activeBiome.biomeRegion,
              fogColorHex: activeBiome.fogColorHex,
              environmentalModifiers: activeBiome.modifiers,
            },
          }
        : {}),
    },
    missionGraph: missionSites.map((s) => ({
      id: s.id,
      name: s.name,
      tribe: s.tribeId ?? 'cavern',
      scale: s.scaleTier ?? 'boss-alcove',
      tier: s.tier,
      plotGrade: s.plotGrade,
      rewardPoints: s.rewardPoints,
      monsterCount: s.monsterCount,
      bossName: s.bossName,
      crookedHuts: s.shackCount,
      gridCoord: [s.x, s.z],
      jigsawModules: s.jigsawModules,
      clearEffect: s.clearEffect,
    })),
  };
  return JSON.stringify(config, null, 2);
}

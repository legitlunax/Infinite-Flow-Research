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
  CityCore: 1,
  CityLot: 2,
  Road: 3,
  Plaza: 4,
  Buffer: 5,
  BossArena: 6,
} as const;

export type ZoneCodeValue = (typeof ZoneCode)[keyof typeof ZoneCode];

export type MatrixViewLayer = 'all' | 'surface' | 'underwater' | 'underground' | 'foliage';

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
  dryStyle: [number, number, number]; // biome, era, faction
  sunkenStyle: [number, number, number];
  dryCityName: string;
  sunkenCityName: string;
  treeLabel: string;
  glassTypes: [string, string, string, string];
  inscriptions: [string, string, string, string];
  adornments: [string, string, string, string];
  weatheringPreset: string;
  gravityScale: number;
}

export const MATRIX_REALM_PRESETS: MatrixRealmPreset[] = [
  {
    id: 'sunken-ash',
    label: 'Realm of Sunken Ash',
    defaultSeed: 40771,
    dryStyle: [0, 1, 1],
    sunkenStyle: [2, 0, 2],
    dryCityName: 'Ashhold',
    sunkenCityName: 'DrownedVault',
    treeLabel: 'AshPine_Tree',
    glassTypes: ['Clear_Normal', 'Church_CrimsonStained', 'Necrotic_Glow', 'Cracked_Ruin'],
    inscriptions: ['None', 'Rune_Seal_A', 'Guild_Crest_B', 'Barnacle_Crack_C'],
    adornments: ['Iron_Sconce', 'Gargoyle_Crest', 'Bone_Totem', 'Kelp_Lantern'],
    weatheringPreset: 'moss_and_ash',
    gravityScale: 1.0,
  },
  {
    id: 'elf-world',
    label: 'Elf Forest Realm',
    defaultSeed: 19402,
    dryStyle: [4, 1, 4],
    sunkenStyle: [2, 0, 4],
    dryCityName: 'SylvanSpire',
    sunkenCityName: 'MoonwellSanctum',
    treeLabel: 'Starleaf_CanopyTree',
    glassTypes: ['Clear_Normal', 'Amber_LeafStained', 'Emerald_Lattice', 'Moss_Veiled'],
    inscriptions: ['None', 'Floral_Filigree', 'Starlight_Verse', 'Water_Sigil'],
    adornments: ['Leaf_Arch_Lintel', 'Spiral_Finial', 'Moon_Lantern', 'Root_Archway'],
    weatheringPreset: 'golden_moss',
    gravityScale: 0.92,
  },
  {
    id: 'netherworld',
    label: 'Netherworld Abyss',
    defaultSeed: 90442,
    dryStyle: [5, 0, 5],
    sunkenStyle: [6, 0, 5],
    dryCityName: 'ObsidianKeep',
    sunkenCityName: 'CinderCaldera',
    treeLabel: 'Charred_BasaltSpire',
    glassTypes: ['Smoked_Obsidian', 'Crimson_EmberGlass', 'Amber_MagmaPane', 'Shattered_Slag'],
    inscriptions: ['None', 'Abyss_Brand', 'Chain_Oath', 'Lava_Fracture'],
    adornments: ['Obsidian_Obelisk', 'Suspended_Chain', 'Spiked_Battlement', 'Magma_Brazier'],
    weatheringPreset: 'volcanic_ash',
    gravityScale: 1.25,
  },
  {
    id: 'heavenworld',
    label: 'Heavenworld Celestial',
    defaultSeed: 11088,
    dryStyle: [7, 4, 6],
    sunkenStyle: [8, 0, 6],
    dryCityName: 'AetherCitadel',
    sunkenCityName: 'CloudBasinShrine',
    treeLabel: 'Jade_CloudCypress',
    glassTypes: ['Radiant_Clear', 'Gold_CelestialGlass', 'Cyan_AetherPane', 'Frosted_Mist'],
    inscriptions: ['None', 'Halo_Script', 'Heavenly_Edict', 'Star_Chart'],
    adornments: ['Halo_Ring', 'Winged_Pillar', 'Golden_DomeCap', 'Cloud_Lantern'],
    weatheringPreset: 'gold_patina',
    gravityScale: 0.65,
  },
  {
    id: 'zombie-megacity',
    label: 'Quarantine Megacity',
    defaultSeed: 20489,
    dryStyle: [9, 3, 7],
    sunkenStyle: [10, 2, 7],
    dryCityName: 'SectorNineBlock',
    sunkenCityName: 'FloodedSubway',
    treeLabel: 'Overgrown_StreetOak',
    glassTypes: ['Shattered_Office', 'Red_HazardStrobe', 'Boarded_Storefront', 'Biohazard_Tint'],
    inscriptions: ['None', 'Quarantine_Stencil', 'SOS_Graffiti', 'CDC_Seal'],
    adornments: ['Emergency_Beacon', 'Concrete_Barricade', 'HVAC_VentUnit', 'Security_Shutter'],
    weatheringPreset: 'rust_and_grime',
    gravityScale: 1.0,
  },
  {
    id: 'cyberpunk-spire',
    label: 'Neon Kowloon Megaspire',
    defaultSeed: 77021,
    dryStyle: [11, 4, 8],
    sunkenStyle: [10, 3, 8],
    dryCityName: 'KowloonApex',
    sunkenCityName: 'UndergridCistern',
    treeLabel: 'Holo_NeonPylon',
    glassTypes: ['Wet_CurtainGlass', 'Cyan_HoloDisplay', 'Magenta_CorpSign', 'Tinted_ArmorGlass'],
    inscriptions: ['None', 'Corp_Logo_A', 'Syndicate_Tag', 'Firewall_Glyph'],
    adornments: ['Holo_Billboard', 'Skybridge_Truss', 'LED_LightStrip', 'Vent_Louver'],
    weatheringPreset: 'wet_neon_slick',
    gravityScale: 1.0,
  },
  {
    id: 'xianxia-sect',
    label: 'Nine-Heavens Sword Sect',
    defaultSeed: 33901,
    dryStyle: [12, 0, 9],
    sunkenStyle: [8, 0, 9],
    dryCityName: 'JadePeakPavilion',
    sunkenCityName: 'SpiritVeinBasin',
    treeLabel: 'Cloud_SpiritPine',
    glassTypes: ['Jade_Lattice', 'Golden_QiBarrier', 'Amber_PaperScreen', 'Cracked_SwordSeal'],
    inscriptions: ['None', 'Sword_Dao_Verse', 'Sect_Formation', 'Tribulation_Seal'],
    adornments: ['Jade_SwordStele', 'Alchemy_Brazier', 'Floating_Lantern', 'Stone_Lion'],
    weatheringPreset: 'jade_qi_mist',
    gravityScale: 0.78,
  },
  {
    id: 'eldritch-harbor',
    label: 'Backlund Eldritch Harbor',
    defaultSeed: 61844,
    dryStyle: [13, 2, 10],
    sunkenStyle: [2, 1, 10],
    dryCityName: 'GaslampWharf',
    sunkenCityName: 'DrownedCathedral',
    treeLabel: 'Gnarled_FogCypress',
    glassTypes: ['Gaslamp_Amber', 'BloodMoon_Stained', 'Salt_Frosted', 'Eldritch_Violet'],
    inscriptions: ['None', 'Watcher_EyeSigil', 'Harbor_Crest', 'Abyss_Script'],
    adornments: ['CastIron_Gaslamp', 'WroughtIron_Escape', 'Bell_Cupola', 'Barnacle_Anchor'],
    weatheringPreset: 'sepia_salt_fog',
    gravityScale: 1.0,
  },
];

export const BIOME_NAMES: Record<number, string> = {
  0: 'AshForest',
  1: 'ObsidianCoast',
  2: 'SunkenAbyss',
  3: 'DeepCrypt',
  4: 'StarleafGlade',
  5: 'VolcanicWaste',
  6: 'MagmaBasin',
  7: 'CelestialTerrace',
  8: 'AetherSea',
  9: 'QuarantineSprawl',
  10: 'FloodedMetro',
  11: 'NeonRainDeck',
  12: 'ImmortalMistPeak',
  13: 'EldritchFogWharf',
};

export const ERA_NAMES: Record<number, string> = {
  0: 'Era1_AncientRuins',
  1: 'Era2_MedievalStone',
  2: 'Era3_IndustrialBrick',
  3: 'Era4_BrutalistConcrete',
  4: 'Era5_GlassTower',
};

export const FACTION_NAMES: Record<number, string> = {
  0: 'NeutralAsh',
  1: 'UndeadGothic',
  2: 'AbyssalCoral',
  3: 'RunicCelestial',
  4: 'ElvenMarble',
  5: 'AbyssalObsidian',
  6: 'CelestialJade',
  7: 'QuarantineCorp',
  8: 'NeonSyndicate',
  9: 'SwordCultivator',
  10: 'EldritchChoir',
};

export const ZONE_NAMES: Record<ZoneCodeValue, string> = {
  0: 'Wilderness',
  1: 'CityCore',
  2: 'CityLot',
  3: 'Road',
  4: 'Plaza',
  5: 'Buffer',
  6: 'BossArena',
};

export const FACING_LABELS = ['North (0)', 'East (1)', 'South (2)', 'West (3)'] as const;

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
  const subNames = ['SolidRock', 'Maze_BrickTunnel', 'Dungeon_ArenaHall', 'Cave_RockArch'];
  const specialNames = ['None', 'EntranceStairs', 'LootNode', 'BossTrigger'];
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

export function generateWorldMatrix(
  worldSeed: number,
  preset: MatrixRealmPreset = MATRIX_REALM_PRESETS[0],
): SurfaceCell[] {
  const N = MATRIX_GRID_SIZE;
  const cells: SurfaceCell[] = new Array(N * N);
  const idx = (x: number, z: number) => z * N + x;

  const dryPacked = packStyle(preset.dryStyle[0], preset.dryStyle[1], preset.dryStyle[2]);
  const sunkenPacked = packStyle(
    preset.sunkenStyle[0],
    preset.sunkenStyle[1],
    preset.sunkenStyle[2],
  );

  // Subtle seed phase shift on continent noise while keeping river/cities deterministic
  const phase = ((worldSeed >>> 0) % 97) * 0.015;

  // PASS 1: Layered Heightmap + River Carving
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
        biomeAndStyle: h >= MATRIX_SEA_LEVEL ? dryPacked : sunkenPacked,
        cellSeed: hash32(worldSeed, x, z, 0),
        subLayer0: 0,
        foliageMask: 0,
        facing: 0,
      };
    }
  }

  const stampCity = (
    cx: number,
    cz: number,
    flatR: number,
    blendR: number,
    targetY: number,
    underwater: boolean,
    style: number,
  ) => {
    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        const d = Math.hypot(x - cx, z - cz);
        if (d > flatR + blendR) continue;
        const w = 1 - smoothStep(flatR, flatR + blendR, d);
        const c = cells[idx(x, z)];
        c.elevation = Math.round(lerp(c.elevation, targetY, w) * 100) / 100;
        if (d <= flatR) {
          c.biomeAndStyle = style;
          c.stratum = underwater ? StratumFlags.IsUnderwater : StratumFlags.HasSurface;
          const isStreet = x === cx || z === cz;
          c.zone = isStreet ? ZoneCode.Road : ZoneCode.CityLot;
          c.facing = x < cx ? 1 : 3;
        }
      }
    }
  };

  // PASS 2A: Dry City Plateau centered at (5, 6), flat height = 18.0m
  stampCity(5, 6, 3.2, 2.5, 18.0, false, dryPacked);
  // PASS 2B: Intentional Underwater City centered at (18, 17), seabed = 3.2m
  stampCity(18, 17, 2.8, 2.2, 3.2, true, sunkenPacked);

  // PASS 3: Road from Dry City gate across river (x = 12) to East Outpost (19, 8)
  for (let x = 5; x <= 19; x++) {
    const z = 8;
    const c = cells[idx(x, z)];
    if (c.elevation < MATRIX_SEA_LEVEL) {
      c.zone = ZoneCode.Road;
      c.stratum |= StratumFlags.HasBridge;
    } else {
      c.zone = ZoneCode.Road;
      c.elevation = Math.round(lerp(c.elevation, 16.0, 0.7) * 100) / 100;
    }
    if (z - 1 >= 0 && cells[idx(x, z - 1)].zone === ZoneCode.Wilderness) {
      cells[idx(x, z - 1)].zone = ZoneCode.Buffer;
    }
    if (z + 1 < N && cells[idx(x, z + 1)].zone === ZoneCode.Wilderness) {
      cells[idx(x, z + 1)].zone = ZoneCode.Buffer;
    }
  }

  // PASS 4: Underground Layer 0 (Y = -12.0m): Cave Entry -> Tunnel -> Maze Loot -> Hall -> Boss Arena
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
  carveSubCell(8, 15, 3, 0b1010, 0, false); // Cave Tunnel (W+E)
  carveSubCell(9, 15, 1, 0b1100, 2, false); // Maze Turn + Loot (W+S)
  carveSubCell(9, 16, 1, 0b0101, 0, false); // Maze Hall (N+S)
  carveSubCell(9, 17, 2, 0b0001, 3, false); // Boss Arena (N)

  // PASS 5: Foliage Exclusion Mask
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
): string[] {
  const objs: string[] = [];
  const s = cell.cellSeed >>> 0;

  if ((cell.stratum & StratumFlags.HasBridge) !== 0) {
    objs.push(
      `Bridge_StoneDeck @ Y=${(MATRIX_SEA_LEVEL + 4.0).toFixed(1)}m (Pillars seated to ${cell.elevation.toFixed(1)}m riverbed)`,
    );
  } else if (cell.zone === ZoneCode.CityLot) {
    const sunken = (cell.stratum & StratumFlags.IsUnderwater) !== 0;
    const floors = 1 + (s % 3);
    const glass = sunken ? preset.glassTypes[3] : preset.glassTypes[(s >>> 4) % 3];
    const decal = sunken ? preset.inscriptions[3] : preset.inscriptions[(s >>> 8) % 3];
    const prop = sunken ? preset.adornments[3] : preset.adornments[(s >>> 12) % 3];
    objs.push(`Foundation_Plinth_2m @ Y=${cell.elevation.toFixed(1)}m`);
    objs.push(
      `Modular Building (${floors} floors, ${(floors * MATRIX_FLOOR_HEIGHT).toFixed(0)}m tall) · DoorFacing=${FACING_LABELS[cell.facing]}`,
    );
    objs.push(
      `Glass=${glass} · Inscription=${decal} · SocketProp=${prop} · Flooded=${sunken ? 'true' : 'false'}`,
    );
  } else if (cell.zone === ZoneCode.Road) {
    objs.push(`Graded_Roadbed @ Y=${cell.elevation.toFixed(1)}m (FoliageMask=0.0)`);
  } else if (cell.foliageMask > 0.5 && s % 5 === 0) {
    objs.push(
      `${preset.treeLabel} @ (${cell.x * MATRIX_CELL_SIZE}m, ${cell.elevation.toFixed(1)}m, ${cell.z * MATRIX_CELL_SIZE}m)`,
    );
  }

  if ((cell.stratum & StratumFlags.HasEntrance) !== 0) {
    objs.push(
      `Surface_CaveCryptEntrance @ Y=${cell.elevation.toFixed(1)}m -> Layer 0 (${MATRIX_LAYER0_Y.toFixed(1)}m)`,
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
      objs.push(`Submerged Riverbed / Basin @ Y=${cell.elevation.toFixed(1)}m (Depth ${(cell.waterLevel - cell.elevation).toFixed(1)}m)`);
    } else if (cell.zone === ZoneCode.Buffer) {
      objs.push(`Road Clearance Buffer @ Y=${cell.elevation.toFixed(1)}m (No-clip halo)`);
    } else {
      objs.push(`Open Wilderness Terrain @ Y=${cell.elevation.toFixed(1)}m`);
    }
  }

  return objs;
}

export type QuestTier = 'Main Quest' | 'Branch Quest' | 'Hidden Quest';

export interface RealmQuestSite {
  id: string;
  code: string;
  name: string;
  tier: QuestTier;
  plotGrade: 'D' | 'C' | 'B' | 'A';
  rewardPoints: number;
  x: number;
  z: number;
  stratumLabel: string;
  objective: string;
  jigsawModules: string[];
  clearEffect: string;
}

export function generateRealmQuestSites(
  worldSeed: number,
  cells: SurfaceCell[],
  preset: MatrixRealmPreset = MATRIX_REALM_PRESETS[0],
): RealmQuestSite[] {
  // Deterministically select an eligible dry highland wilderness plateau east of the river for the Orc Village
  const eastDryCandidates = cells.filter(
    (c) =>
      c.x >= 16 &&
      c.x <= 21 &&
      c.z >= 2 &&
      c.z <= 11 &&
      c.zone === ZoneCode.Wilderness &&
      (c.stratum & StratumFlags.HasSurface) !== 0 &&
      c.elevation >= MATRIX_SEA_LEVEL + 2.0,
  );
  const orcCell =
    eastDryCandidates.length > 0
      ? eastDryCandidates[hash32(worldSeed, 101, 1, 0) % eastDryCandidates.length]
      : cells[5 * MATRIX_GRID_SIZE + 19];

  const goblinCell = cells[15 * MATRIX_GRID_SIZE + 7];
  const wolfBossCell = cells[17 * MATRIX_GRID_SIZE + 9];
  const shrineCell = cells[16 * MATRIX_GRID_SIZE + 17];

  const themeMap: Record<
    string,
    {
      campO: { name: string; objective: string; modules: string[]; clearEffect: string };
      campG: { name: string; objective: string; modules: string[]; clearEffect: string };
      bossW: { name: string; objective: string; modules: string[]; clearEffect: string };
      hiddenH: { name: string; objective: string; modules: string[]; clearEffect: string };
    }
  > = {
    'zombie-megacity': {
      campO: {
        name: 'Quarantine Hospital Ward',
        objective: 'Clear the infected hospital triage ward and restore backup generator power.',
        modules: ['Triage_BarricadeGate', 'Concrete_Ward_Ring', 'Generator_RoofUnit', 'Emergency_Beacon', 'SafeRoom_Airlock'],
        clearEffect: 'Silences red hazard sirens, lowers acoustic horde escalation by 30%, and unlocks a Safe Room revive terminal.',
      },
      campG: {
        name: 'Subway Raider Den',
        objective: 'Breach the subterranean metro tunnel bunker and recover CDC Keycard Delta.',
        modules: ['Metro_Stair_Entrance', 'Spike_Barricade_Tunnel', 'Armory_Supply_Vault', 'Utility_Vent_Loop'],
        clearEffect: 'Disables Bio-Lab Zero laser locks and drops a Radio Log pinpointing the Flooded CDC Antidote Vault.',
      },
      bossW: {
        name: 'Bio-Lab Zero Lair',
        objective: 'Eliminate the Tyrant Bio-Behemoth guarding the Quarantine Megacity Vaccine Core.',
        modules: ['BlastDoor_Portal', 'Decontam_Corridor', 'Cryo_Boss_Chamber', 'Service_Catwalk_Loop'],
        clearEffect: 'Completes Main Mandate, stops acid rain horde waves, and opens the Rooftop Chopper Extraction Zone (2.0× Pts).',
      },
      hiddenH: {
        name: 'CDC Antidote Vault',
        objective: 'Extract the sealed Strain-0 Vaccine Case from the flooded lower subway vault.',
        modules: ['Flooded_Metro_Arch', 'Hazard_Strobe_Pylons', 'Sealed_Cryo_Vault', 'Emergency_Air_Vent'],
        clearEffect: 'Awards 1× Bound T6 Mutation Card Shard and 1× A-Rank Branch Plot Credential.',
      },
    },
    'cyberpunk-spire': {
      campO: {
        name: 'Syndicate Street Market',
        objective: 'Dismantle the Syndicate turret nest and jack into the local district relay node.',
        modules: ['Neon_Gate_Arch', 'Modular_Stall_Ring', 'Overwatch_DroneTower', 'Holo_Relay_Altar', 'Ripperdoc_Booth'],
        clearEffect: 'Jams district Corp patrol drones, disables East Skybridge sniper turrets, and unlocks a Field Cyber-Deck respawn.',
      },
      campG: {
        name: 'Sub-Grid Server Den',
        objective: 'Infiltrate the cooling-tunnel server farm and steal the Black-ICE Decryption Key.',
        modules: ['VentShaft_Entrance', 'Laser_Grid_Corridor', 'DataCore_Rack_Vault', 'Maintenance_Chute_Loop'],
        clearEffect: 'Strips 35% of the Chrome Valkyrie shield barrier and reveals the Hidden Black-ICE Rogue Shrine.',
      },
      bossW: {
        name: 'Corp Core Vault',
        objective: 'Defeat the Chrome Valkyrie Mech-Enforcer inside the Neon Kowloon Core Vault.',
        modules: ['Reinforced_Airlock', 'Server_Bridge_Passage', 'Mainframe_Boss_Arena', 'Upper_Gantry_Shortcut'],
        clearEffect: 'Completes Main Mandate, drops citywide Corp lockdown, and activates the Sky-Helipad Extraction Beacon (2.0× Pts).',
      },
      hiddenH: {
        name: 'Black-ICE Rogue Shrine',
        objective: 'Stabilize the rogue AI core submerged in the Undergrid cooling cistern before trace completes.',
        modules: ['Submerged_Conduit_Arch', 'Cyan_Data_Pylons', 'Rogue_AI_Monolith', 'Coolant_Bubble_Vent'],
        clearEffect: 'Awards 1× Bound T6 Cyber-Frame Card Shard and 1× A-Rank Branch Plot Credential.',
      },
    },
    'xianxia-sect': {
      campO: {
        name: 'Outer Alchemy Pavilion',
        objective: 'Purge rogue demon cultivators occupying the Outer Sect Alchemy Pavilion.',
        modules: ['Jade_Torii_Gate', 'Courtyard_Wall_Ring', 'Bell_Watchtower ×2', 'Alchemy_Cauldron_Altar', 'Elder_Hall'],
        clearEffect: 'Restores Spirit Qi barrier, disables mountain-pass ambushes, and unlocks a Meditation Revive Formation.',
      },
      campG: {
        name: 'Demon-Beast Spirit Cave',
        objective: 'Clear the subterranean spirit-stone grotto and claim the Sword-Array Talisman.',
        modules: ['Cliff_Formation_Arch', 'Qi_Trap_Tunnel', 'SpiritStone_Vault', 'Jade_Chimney_Loop'],
        clearEffect: 'Weakens the Sword Sovereign tribulation shield by 35% and uncovers the Hidden Immortal Dao Stele.',
      },
      bossW: {
        name: 'Sword-Tomb Sanctum',
        objective: 'Overcome the Fallen Nascent-Soul Sword Sovereign at the Nine-Heavens Core Rift.',
        modules: ['Sword_Gate_Portal', 'Floating_Stone_Bridge', 'Tribulation_Boss_Arena', 'Cloud_Ledge_Shortcut'],
        clearEffect: 'Completes Main Mandate, calms Heavenly Tribulation lightning, and opens the Astral Extraction Gate (2.0× Pts).',
      },
      hiddenH: {
        name: 'Immortal Dao Stele',
        objective: 'Comprehend the submerged Sword Dao Stele inside the SpiritVein Basin before eclipse.',
        modules: ['Sunken_Jade_Arch', 'Spirit_Lantern_Pylons', 'Immortal_Dao_Monolith', 'Qi_Current_Vent'],
        clearEffect: 'Awards 1× Bound T6 Sword-Immortal Card Shard and 1× A-Rank Branch Plot Credential.',
      },
    },
    'eldritch-harbor': {
      campO: {
        name: 'Plague-Doctor Asylum',
        objective: 'Cleanse the cultist ward and relight the Consecrated Gaslamp Brazier.',
        modules: ['WroughtIron_Gate', 'Brick_Asylum_Wall', 'Bell_Cupola_Tower ×2', 'Consecrated_Brazier', 'Warden_Chapel'],
        clearEffect: 'Halts Sanity (SAN) drain along East Wharf road, disperses cult patrols, and unlocks a Sanctuary Lantern.',
      },
      campG: {
        name: 'Smuggler Canal Catacomb',
        objective: 'Descend the wharf canal tunnel and seize the Silver Star-Seal Lantern.',
        modules: ['Canal_Grate_Entrance', 'Whisper_Corridor', 'Smuggler_Relic_Vault', 'Well_Shaft_Loop'],
        clearEffect: 'Strips 35% of the Drowned Choir Herald madness aura and reveals the Hidden Sunken Star-Altar.',
      },
      bossW: {
        name: 'Drowned Choir Cavern',
        objective: 'Silence The Drowned Choir Herald beneath Backlund Eldritch Harbor.',
        modules: ['Barnacle_Crypt_Mouth', 'Tidal_Bone_Passage', 'Choir_Boss_Sanctum', 'Choir_Loft_Shortcut'],
        clearEffect: 'Completes Main Mandate, lifts Blood Moon fog, and opens the Lighthouse Extraction Portal (2.0× Pts).',
      },
      hiddenH: {
        name: 'Sunken Star-Altar',
        objective: 'Purify the submerged eldritch star-altar inside the Drowned Cathedral without hitting 0 SAN.',
        modules: ['Flooded_Gothic_Arch', 'Spectral_Gaslamp_Pylons', 'Star_Anomaly_Altar', 'Abyssal_Bubble_Vent'],
        clearEffect: 'Awards 1× Bound T6 Eldritch-Seer Card Shard and 1× A-Rank Branch Plot Credential.',
      },
    },
  };

  const t = themeMap[preset.id];

  return [
    {
      id: 'quest-orc-village',
      code: 'O',
      name: t ? t.campO.name : 'Orc Village',
      tier: 'Branch Quest',
      plotGrade: 'C',
      rewardPoints: 800,
      x: orcCell.x,
      z: orcCell.z,
      stratumLabel: `Surface Plateau (${orcCell.elevation.toFixed(1)}m)`,
      objective: t
        ? t.campO.objective
        : 'Shatter the War-Totem Altar and clear the Orc Chieftain garrison.',
      jigsawModules: t
        ? t.campO.modules
        : [
            'Gate_TuskArch (Road-Facing)',
            'Palisade_Wall_Ring',
            'Orc_Watchtower ×2',
            'War_Totem_Altar',
            'Chieftain_Longhouse',
          ],
      clearEffect: t
        ? t.campO.clearEffect
        : 'Extinguishes black smoke beacon, disables East Road ambush patrols, and unlocks a Field Campfire revive altar.',
    },
    {
      id: 'quest-goblin-den',
      code: 'G',
      name: t ? t.campG.name : 'Goblin Den',
      tier: 'Branch Quest',
      plotGrade: 'D',
      rewardPoints: 500,
      x: goblinCell.x,
      z: goblinCell.z,
      stratumLabel: `Surface -> SubLayer0 (${MATRIX_LAYER0_Y.toFixed(0)}m)`,
      objective: t
        ? t.campG.objective
        : 'Raid the subterranean burrow vault and recover the Runic Ward Key.',
      jigsawModules: t
        ? t.campG.modules
        : [
            'Burrow_Entrance_Arch',
            'Trap_Corridor_Spike',
            'Stolen_Relic_Vault',
            'Escape_Chimney_Loop',
          ],
      clearEffect: t
        ? t.campG.clearEffect
        : 'Strips 35% of the Azure Wolf Alpha frost barrier and drops a Clue Tablet revealing the Hidden Sunken Shrine.',
    },
    {
      id: 'quest-azure-wolf-cave',
      code: 'W',
      name: t ? t.bossW.name : 'Azure Wolf Cave',
      tier: 'Main Quest',
      plotGrade: 'B',
      rewardPoints: 1500,
      x: wolfBossCell.x,
      z: wolfBossCell.z,
      stratumLabel: `SubLayer0 Boss Lair (${MATRIX_LAYER0_Y.toFixed(0)}m)`,
      objective: t
        ? t.bossW.objective
        : `Purge the Azure Wolf Alpha guarding the ${preset.label} Core Rift.`,
      jigsawModules: t
        ? t.bossW.modules
        : [
            'Jagged_Cavern_Mouth',
            'Frost_Claw_Passage',
            'Alpha_Boss_Chamber',
            'High_Ledge_Shortcut',
          ],
      clearEffect: t
        ? t.bossW.clearEffect
        : 'Completes Main Mandate, clears storm weather, and opens the Core Extraction Portal (2.0× Reward Multiplier).',
    },
    {
      id: 'quest-sunken-shrine',
      code: 'H',
      name: t ? t.hiddenH.name : `${preset.sunkenCityName} Shrine`,
      tier: 'Hidden Quest',
      plotGrade: 'A',
      rewardPoints: 2200,
      x: shrineCell.x,
      z: shrineCell.z,
      stratumLabel: `Underwater Basin (${shrineCell.elevation.toFixed(1)}m)`,
      objective: t
        ? t.hiddenH.objective
        : 'Purify the submerged anomaly altar before the Blood Moon collapse timer.',
      jigsawModules: t
        ? t.hiddenH.modules
        : [
            'Flooded_Sanctuary_Arch',
            'Kelp_Lantern_Pylons',
            'Runic_Anomaly_Altar',
            'Bubble_Column_Vent',
          ],
      clearEffect: t
        ? t.hiddenH.clearEffect
        : 'Awards 1× Bound Transformation Card Shard (T6) and 1× A-Rank Branch Plot Credential.',
    },
  ];
}

export function buildWorldConfigJson(
  worldSeed: number,
  preset: MatrixRealmPreset,
): string {
  const cells = generateWorldMatrix(worldSeed, preset);
  const missionSites = generateRealmQuestSites(worldSeed, cells, preset);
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
      plateauFlattenStrength: 0.75,
      ridgeWeight: 0.55,
      riverCount: 6,
    },
    cities: {
      dryAnchor: preset.dryCityName,
      sunkenAnchor: preset.sunkenCityName,
      minSpacingMeters: 700.0,
      flatRadiusMeters: 120.0,
      blendRadiusMeters: 60.0,
    },
    roads: {
      widthMeters: 10.0,
      shoulderBlendMeters: 12.0,
      slopePenalty: 60.0,
      bridgeMinClearanceMeters: 4.0,
    },
    biomes: {
      forestDensity: 0.7,
      maxTreeSlopeDeg: 25.0,
      weatheringPreset: preset.weatheringPreset,
      glassPresets: preset.glassTypes,
      inscriptionSet: preset.inscriptions,
      socketAdornments: preset.adornments,
    },
    missionGraph: missionSites.map((s) => ({
      id: s.id,
      name: s.name,
      tier: s.tier,
      plotGrade: s.plotGrade,
      rewardPoints: s.rewardPoints,
      gridCoord: [s.x, s.z],
      jigsawModules: s.jigsawModules,
      clearEffect: s.clearEffect,
    })),
  };
  return JSON.stringify(config, null, 2);
}

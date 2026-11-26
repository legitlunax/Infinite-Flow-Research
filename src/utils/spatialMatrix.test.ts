import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMP_SCALE_DEFINITIONS,
  DEFAULT_CAMP_LAYOUT,
  MATRIX_GRID_SIZE,
  MATRIX_REALM_PRESETS,
  MATRIX_SEA_LEVEL,
  StratumFlags,
  TRIBE_DEFINITIONS,
  ZoneCode,
  buildWorldConfigJson,
  encodeSurfaceCellHex,
  generateRealmQuestSites,
  generateWorldMatrix,
  hash32,
  packStyle,
  packSubCell,
  resolveCellObjects,
  unpackStyle,
  unpackSubCell,
  type MatrixCampLayout,
} from './spatialMatrix';

test('bitpacking for BiomeAndStyle and SubLayer0 round-trips cleanly', () => {
  const packed = packStyle(5, 12, 9);
  assert.deepEqual(unpackStyle(packed), { biome: 5, era: 12, faction: 9 });

  const sub = packSubCell(3, 0b0010, 1);
  assert.equal(sub, 0x4b);
  const unpacked = unpackSubCell(sub);
  assert.equal(unpacked.subType, 3);
  assert.equal(unpacked.openingsBinary, '0b0010');
  assert.equal(unpacked.specialName, 'EntranceStairs');
});

test('generateWorldMatrix stamps Goblin, Elven, and Demon tribal camps with zero sunken cities', () => {
  const cells = generateWorldMatrix(40771, MATRIX_REALM_PRESETS[0], DEFAULT_CAMP_LAYOUT);
  assert.equal(cells.length, MATRIX_GRID_SIZE * MATRIX_GRID_SIZE);

  const at = (x: number, z: number) => cells[z * MATRIX_GRID_SIZE + x];

  // Zero underwater buildings anywhere on the map
  const underwaterBuildings = cells.filter(
    (c) =>
      (c.stratum & StratumFlags.IsUnderwater) !== 0 &&
      (c.zone === ZoneCode.CampShack || c.zone === ZoneCode.CampBossAltar),
  );
  assert.equal(underwaterBuildings.length, 0);

  // West Goblin Camp (Medium · Standard, 8 huts) centered at (5, 5)
  const goblinCenter = at(5, 5);
  assert.equal(goblinCenter.zone, ZoneCode.CampBossAltar);
  assert.equal(unpackStyle(goblinCenter.biomeAndStyle).faction, TRIBE_DEFINITIONS.goblin.factionCode);

  // Northeast Elven Camp (Small · Simple, 4 huts) centered at (19, 4)
  const elvenCenter = at(19, 4);
  assert.equal(elvenCenter.zone, ZoneCode.CampBossAltar);
  assert.equal(unpackStyle(elvenCenter.biomeAndStyle).faction, TRIBE_DEFINITIONS.elven.factionCode);

  // Southeast Demon Camp (Big · Complex, 12 huts) centered at (18, 17)
  const demonCenter = at(18, 17);
  assert.equal(demonCenter.zone, ZoneCode.CampBossAltar);
  assert.equal(unpackStyle(demonCenter.biomeAndStyle).faction, TRIBE_DEFINITIONS.demon.factionCode);
  assert.equal(demonCenter.stratum & StratumFlags.IsUnderwater, 0);

  // Total huts across default layout = 8 + 4 + 12 = 24
  const totalHuts = cells.filter((c) => c.zone === ZoneCode.CampShack).length;
  assert.equal(totalHuts, 24);

  // River log crossing cell (12, 9)
  const bridge = at(12, 9);
  assert.equal(bridge.zone, ZoneCode.Road);
  assert.ok(bridge.elevation < MATRIX_SEA_LEVEL);
  assert.ok((bridge.stratum & StratumFlags.HasBridge) !== 0);

  // Underground cave entrance (7, 15) and Boss Arena (9, 17)
  const caveEntry = at(7, 15);
  assert.ok((caveEntry.stratum & StratumFlags.HasUnderground) !== 0);
  assert.ok((caveEntry.stratum & StratumFlags.HasEntrance) !== 0);
  assert.equal(caveEntry.subLayer0, 0x4b);

  const hex = encodeSurfaceCellHex(goblinCenter);
  assert.equal(hex.split(' ').length, 16);
});

test('changing camp scale tiers (Small·Simple vs Big·Complex) dynamically resizes huts & monsters', () => {
  const allSmall: MatrixCampLayout = {
    west: { tribe: 'elven', scale: 'small-simple' },
    northeast: { tribe: 'goblin', scale: 'small-simple' },
    southeast: { tribe: 'demon', scale: 'small-simple' },
  };
  const smallCells = generateWorldMatrix(40771, MATRIX_REALM_PRESETS[0], allSmall);
  const smallHuts = smallCells.filter((c) => c.zone === ZoneCode.CampShack).length;
  assert.equal(smallHuts, CAMP_SCALE_DEFINITIONS['small-simple'].hutCount * 3);

  const allBig: MatrixCampLayout = {
    west: { tribe: 'elven', scale: 'big-complex' },
    northeast: { tribe: 'goblin', scale: 'big-complex' },
    southeast: { tribe: 'demon', scale: 'big-complex' },
  };
  const bigCells = generateWorldMatrix(40771, MATRIX_REALM_PRESETS[0], allBig);
  const bigHuts = bigCells.filter((c) => c.zone === ZoneCode.CampShack).length;
  assert.equal(bigHuts, CAMP_SCALE_DEFINITIONS['big-complex'].hutCount * 3);
  assert.ok(bigHuts > smallHuts);
});

test('hash32, resolveCellObjects, and WorldConfig JSON reflect all 3 tribes and scale tiers', () => {
  assert.equal(hash32(40771, 4, 3, 0), hash32(40771, 4, 3, 0));
  assert.notEqual(hash32(40771, 4, 3, 0), hash32(99999, 4, 3, 0));

  const cells = generateWorldMatrix(40771, MATRIX_REALM_PRESETS[0], DEFAULT_CAMP_LAYOUT);
  const elvenHutObjs = resolveCellObjects(cells[3 * 24 + 18], MATRIX_REALM_PRESETS[0], DEFAULT_CAMP_LAYOUT);
  assert.ok(elvenHutObjs.some((line) => line.includes('Elven Tribe')));

  const sites = generateRealmQuestSites(40771, cells, MATRIX_REALM_PRESETS[0], DEFAULT_CAMP_LAYOUT);
  assert.equal(sites.length, 4);
  assert.ok(sites.some((s) => s.tribeId === 'goblin' && s.scaleTier === 'medium-standard'));
  assert.ok(sites.some((s) => s.tribeId === 'elven' && s.scaleTier === 'small-simple'));
  assert.ok(sites.some((s) => s.tribeId === 'demon' && s.scaleTier === 'big-complex'));

  const json = JSON.parse(
    buildWorldConfigJson(40771, MATRIX_REALM_PRESETS[0], {
      biomeId: 'poison-swamps',
      name: 'Poison Swamps',
      biomeRegion: 'Blighted Marsh',
      fogColorHex: '#4F6B3A',
      modifiers: { moveSpeedMultiplier: 0.7, fogCutoffMeters: 105, canopyDensity: 0.68 },
    }),
  );
  assert.equal(json.tribalCamps.citiesAbandoned, true);
  assert.equal(json.tribalCamps.sunkenCitiesEnabled, false);
  assert.equal(json.tribalCamps.supportedTribes.length, 3);
  assert.equal(json.tribalCamps.supportedScales.length, 3);
  assert.equal(json.tribalCamps.activeCamps.length, 3);
  assert.equal(json.biomes.activeHazardBasin.id, 'poison-swamps');
});

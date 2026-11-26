import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATRIX_GRID_SIZE,
  MATRIX_REALM_PRESETS,
  MATRIX_SEA_LEVEL,
  StratumFlags,
  ZoneCode,
  buildWorldConfigJson,
  encodeSurfaceCellHex,
  generateWorldMatrix,
  hash32,
  packStyle,
  packSubCell,
  resolveCellObjects,
  unpackStyle,
  unpackSubCell,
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

test('generateWorldMatrix satisfies all structural and exclusion invariants', () => {
  const cells = generateWorldMatrix(40771, MATRIX_REALM_PRESETS[0]);
  assert.equal(cells.length, MATRIX_GRID_SIZE * MATRIX_GRID_SIZE);

  const at = (x: number, z: number) => cells[z * MATRIX_GRID_SIZE + x];

  // Dry city lot (4, 5) and internal street (4, 6)
  const dryLot = at(4, 5);
  assert.equal(dryLot.zone, ZoneCode.CityLot);
  assert.equal(dryLot.elevation, 18.0);
  assert.equal(dryLot.foliageMask, 0);
  assert.ok((dryLot.stratum & StratumFlags.HasSurface) !== 0);
  assert.equal(at(4, 6).zone, ZoneCode.Road);

  // River bridge cell (12, 8)
  const bridge = at(12, 8);
  assert.equal(bridge.zone, ZoneCode.Road);
  assert.ok(bridge.elevation < MATRIX_SEA_LEVEL);
  assert.ok((bridge.stratum & StratumFlags.HasBridge) !== 0);
  assert.equal(bridge.foliageMask, 0);

  // Sunken underwater city lot (17, 16)
  const sunkenLot = at(17, 16);
  assert.equal(sunkenLot.zone, ZoneCode.CityLot);
  assert.equal(sunkenLot.elevation, 3.2);
  assert.ok((sunkenLot.stratum & StratumFlags.IsUnderwater) !== 0);
  assert.equal(sunkenLot.foliageMask, 0);

  // Underground cave entrance (7, 15) and Boss Arena (9, 17)
  const caveEntry = at(7, 15);
  assert.ok((caveEntry.stratum & StratumFlags.HasUnderground) !== 0);
  assert.ok((caveEntry.stratum & StratumFlags.HasEntrance) !== 0);
  assert.equal(caveEntry.subLayer0, 0x4b);

  const bossCell = at(9, 17);
  assert.equal(unpackSubCell(bossCell.subLayer0).specialName, 'BossTrigger');

  // Encoded hex must represent exactly 16 bytes (16 space-separated hex pairs)
  const hex = encodeSurfaceCellHex(dryLot);
  assert.equal(hex.split(' ').length, 16);
});

test('hash32 and resolveCellObjects are deterministic per seed', () => {
  assert.equal(hash32(40771, 4, 6, 0), hash32(40771, 4, 6, 0));
  assert.notEqual(hash32(40771, 4, 6, 0), hash32(99999, 4, 6, 0));

  const a = generateWorldMatrix(40771, MATRIX_REALM_PRESETS[0]);
  const b = generateWorldMatrix(40771, MATRIX_REALM_PRESETS[0]);
  assert.deepEqual(resolveCellObjects(a[6 * 24 + 4]), resolveCellObjects(b[6 * 24 + 4]));

  const json = JSON.parse(buildWorldConfigJson(40771, MATRIX_REALM_PRESETS[0]));
  assert.equal(json.seed, 40771);
  assert.equal(json.gridCellSize, 4);
  assert.equal(json.missionGraph.length, 4);
  assert.equal(json.missionGraph[0].name, 'Orc Village');
  assert.equal(json.missionGraph[1].name, 'Goblin Den');
  assert.equal(json.missionGraph[2].name, 'Azure Wolf Cave');
});

test('MATRIX_REALM_PRESETS exposes 8 playable presets with genre-themed Main God quest sites', () => {
  assert.equal(MATRIX_REALM_PRESETS.length, 8);

  const zombiePreset = MATRIX_REALM_PRESETS.find((p) => p.id === 'zombie-megacity');
  assert.ok(zombiePreset);
  const zombieJson = JSON.parse(buildWorldConfigJson(20489, zombiePreset));
  assert.equal(zombieJson.missionGraph.length, 4);
  assert.equal(zombieJson.missionGraph[0].name, 'Quarantine Hospital Ward');
  assert.equal(zombieJson.missionGraph[2].name, 'Bio-Lab Zero Lair');

  const cyberPreset = MATRIX_REALM_PRESETS.find((p) => p.id === 'cyberpunk-spire');
  assert.ok(cyberPreset);
  const cyberJson = JSON.parse(buildWorldConfigJson(77412, cyberPreset));
  assert.equal(cyberJson.missionGraph[0].name, 'Syndicate Street Market');
  assert.equal(cyberJson.missionGraph[1].name, 'Sub-Grid Server Den');
});


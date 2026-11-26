import test from 'node:test';
import assert from 'node:assert/strict';
import { MATRIX_GRID_SIZE, MATRIX_REALM_PRESETS } from './spatialMatrix';
import {
  PLANT_TYPES,
  generatePlantDistributionMap,
  summarizePlantDistributionAcrossPresets,
} from './plantDistribution';

test('generatePlantDistributionMap produces deterministic 24x24 plant density cells respecting roads and water', () => {
  const elfPreset = MATRIX_REALM_PRESETS.find((p) => p.id === 'elf-world')!;
  const mapA = generatePlantDistributionMap(elfPreset, elfPreset.defaultSeed);
  const mapB = generatePlantDistributionMap(elfPreset, elfPreset.defaultSeed);

  assert.equal(mapA.gridSize, MATRIX_GRID_SIZE);
  assert.equal(mapA.cells.length, MATRIX_GRID_SIZE * MATRIX_GRID_SIZE);
  assert.deepEqual(mapA.plantSummaries, mapB.plantSummaries);
  assert.equal(mapA.totalEstimatedInstances, mapB.totalEstimatedInstances);
  assert.ok(mapA.vegetatedCells > 100, 'Expected substantial vegetated area in Elf Forest Realm');
  assert.ok(mapA.avgFoliageDensityPct >= 50, 'Expected high foliage density in Elf Forest Realm');

  // Underwater and road/city cells must have zero plant density
  for (const cell of mapA.cells) {
    if (cell.isWater || cell.isRoadOrCity) {
      assert.equal(cell.totalDensity, 0, `Blocked cell (${cell.x},${cell.z}) must have 0 density`);
      assert.equal(cell.dominantPlant, null);
    }
    for (const pt of PLANT_TYPES) {
      assert.ok(cell.densities[pt.id] >= 0 && cell.densities[pt.id] <= 1);
    }
  }
});

test('summarizePlantDistributionAcrossPresets compares all 8 terrain presets with distinct ecological profiles', () => {
  const rows = summarizePlantDistributionAcrossPresets();
  assert.equal(rows.length, MATRIX_REALM_PRESETS.length);

  const elf = rows.find((r) => r.presetId === 'elf-world')!;
  const cyber = rows.find((r) => r.presetId === 'cyberpunk-spire')!;
  const eldritch = rows.find((r) => r.presetId === 'eldritch-harbor')!;

  assert.ok(elf.avgFoliageDensityPct > cyber.avgFoliageDensityPct, 'Elf Forest should be much denser than Cyberpunk Spire');
  assert.ok(elf.totalEstimatedInstances > cyber.totalEstimatedInstances);
  assert.ok(eldritch.shares['marsh-reeds'] > elf.shares['marsh-reeds'], 'Eldritch Harbor should have a higher marsh-reed share than Elf Forest');

  for (const row of rows) {
    const shareSum = Object.values(row.shares).reduce((s, v) => s + v, 0);
    assert.ok(shareSum >= 96 && shareSum <= 104, `Preset ${row.presetId} plant shares should sum near 100%, got ${shareSum}`);
  }
});

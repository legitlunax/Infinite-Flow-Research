import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOME_TERRAIN_DEFINITIONS,
  createDefaultBiomeModifierMap,
  evaluateBiomeGameplayImpact,
  generateBiomeBasinPreview,
  getBiomeTerrainById,
  isBiomeModified,
  serializeBiomeProfileJson,
} from './biomeModifiers';

test('BIOME_TERRAIN_DEFINITIONS includes canonical Mud Lakes, Poison Swamps, and all 6 hazard basins', () => {
  assert.equal(BIOME_TERRAIN_DEFINITIONS.length, 6);
  const ids = BIOME_TERRAIN_DEFINITIONS.map((b) => b.id);
  for (const required of [
    'mud-lakes',
    'poison-swamps',
    'water-lakes',
    'slime-lakes',
    'lava-lakes',
    'ice-lakes',
  ]) {
    assert.equal(ids.includes(required as typeof ids[number]), true, `Missing ${required}`);
  }

  const mud = getBiomeTerrainById('mud-lakes');
  assert.equal(mud.defaults.sprintAllowed, false);
  assert.equal(mud.defaults.dodgeAllowed, false);
  assert.equal(mud.defaults.audioRadiusDeltaM, 20);
  assert.equal(mud.defaults.footprintPersistenceMultiplier, 2.0);
  assert.equal(mud.defaults.fogCutoffMeters, 130);

  const poison = getBiomeTerrainById('poison-swamps');
  assert.equal(poison.defaults.fogCutoffMeters, 105);
  assert.ok(poison.defaults.statusBuildupPerSec > 0);
  assert.ok(poison.defaults.hazardDps > 0);
});

test('evaluateBiomeGameplayImpact accurately derives movement, acoustics, tracks, and hazard timing', () => {
  const mud = getBiomeTerrainById('mud-lakes');
  const mudImpact = evaluateBiomeGameplayImpact(mud.defaults);
  assert.equal(mudImpact.effectiveWalkSpeedMs, 2.48);
  assert.equal(mudImpact.effectiveSprintSpeedMs, null);
  assert.equal(mudImpact.alertSoundRadiusM, 34);
  assert.equal(mudImpact.footprintLifetimeSec, 180);
  assert.equal(mudImpact.timeToStatusTriggerSec, null);
  assert.equal(mudImpact.timeToLethalSec, null);
  assert.equal(mudImpact.traversalClass, 'Heavy Silt / Drag');

  const poison = getBiomeTerrainById('poison-swamps');
  const poisonImpact = evaluateBiomeGameplayImpact(poison.defaults);
  assert.equal(poisonImpact.alertSoundRadiusM, 26);
  assert.equal(poisonImpact.footprintLifetimeSec, 135);
  assert.equal(poisonImpact.timeToStatusTriggerSec, 5.6);
  assert.equal(poisonImpact.timeToLethalSec, 40);
  assert.equal(poisonImpact.traversalClass, 'Toxic / Corrosive Hazard');

  const lava = getBiomeTerrainById('lava-lakes');
  assert.equal(evaluateBiomeGameplayImpact(lava.defaults).traversalClass, 'Lethal Area Denial');

  const ice = getBiomeTerrainById('ice-lakes');
  const iceImpact = evaluateBiomeGameplayImpact(ice.defaults);
  assert.equal(iceImpact.traversalClass, 'Low-Friction Slide');
  assert.ok(iceImpact.effectiveSprintSpeedMs !== null && iceImpact.effectiveSprintSpeedMs > 7.2);
});

test('isBiomeModified tracks overrides and generateBiomeBasinPreview is deterministic per seed', () => {
  const map = createDefaultBiomeModifierMap();
  const mud = getBiomeTerrainById('mud-lakes');
  assert.equal(isBiomeModified(mud, map['mud-lakes']), false);

  const tuned = { ...map['mud-lakes'], moveSpeedMultiplier: 0.4, audioRadiusDeltaM: 32 };
  assert.equal(isBiomeModified(mud, tuned), true);

  const previewA = generateBiomeBasinPreview(40771, 'mud-lakes', tuned, 12);
  const previewB = generateBiomeBasinPreview(40771, 'mud-lakes', tuned, 12);
  assert.equal(previewA.length, 144);
  assert.deepEqual(previewA, previewB);

  const kinds = new Set(previewA.map((c) => c.kind));
  assert.equal(kinds.has('deep') || kinds.has('shallow'), true);
  assert.equal(kinds.has('stepping'), true);

  const exported = JSON.parse(serializeBiomeProfileJson(mud, tuned, 40771));
  assert.equal(exported.biomeId, 'mud-lakes');
  assert.equal(exported.modifiers.audioRadiusDeltaM, 32);
  assert.equal(exported.derivedGameplayImpact.alertSoundRadiusM, 46);
});

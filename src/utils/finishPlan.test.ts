import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FINISH_PLAN_ASSETS,
  FINISH_PLAN_PHASES,
  FINISH_PLAN_TASKS,
  FOLIAGE_UPGRADE_LAYERS,
  FOLIAGE_UPGRADE_RULES,
  OBSTACLE_CUT_LIST,
  REQUIRED_BUILD_ORDER,
  STARTER_CS_SCRIPTS,
  calculateFinishPlanProgress,
  generateAntigravityRulesMarkdown,
  generateFinishPlanMarkdown,
  getBuildOrderWarnings,
  getDefaultOwnedAssetIds,
} from './finishPlan';

test('14-Day Finish Plan follows strict Environment > Buildings > Monsters/Bosses order with 15 tasks and 4 scripts', () => {
  assert.equal(FINISH_PLAN_PHASES.length, 5);
  assert.deepEqual(
    FINISH_PLAN_PHASES.slice(0, 3).map((p) => p.stage),
    ['environment', 'buildings', 'monsters'],
  );
  assert.deepEqual(
    REQUIRED_BUILD_ORDER.map((s) => s.stage),
    ['environment', 'buildings', 'monsters'],
  );
  assert.equal(FINISH_PLAN_TASKS.length, 15);
  assert.equal(FINISH_PLAN_ASSETS.length, 8);
  assert.equal(FOLIAGE_UPGRADE_LAYERS.length, 3);
  assert.equal(FOLIAGE_UPGRADE_RULES.length, 4);
  assert.ok(OBSTACLE_CUT_LIST.length >= 6);
  assert.equal(STARTER_CS_SCRIPTS.length, 4);
  assert.equal(STARTER_CS_SCRIPTS[0].filename, 'SimpleFoliageUpgrade.cs');
  assert.deepEqual(getDefaultOwnedAssetIds(), ['asset-tree', 'asset-bush']);

  const phaseIds = new Set(FINISH_PLAN_PHASES.map((p) => p.id));
  for (const task of FINISH_PLAN_TASKS) {
    assert.equal(phaseIds.has(task.phaseId), true, `Task ${task.id} must map to a valid phase`);
    assert.ok(task.estimatedHours > 0);
  }
});

test('getBuildOrderWarnings flags out-of-order completion of Buildings or Monsters before prerequisites', () => {
  // Following order strictly -> 0 warnings
  assert.deepEqual(getBuildOrderWarnings([]), []);
  assert.deepEqual(getBuildOrderWarnings(['fp-01', 'fp-02', 'fp-03', 'fp-04']), []);
  assert.deepEqual(getBuildOrderWarnings(['fp-01', 'fp-02', 'fp-03', 'fp-04', 'fp-05']), []);

  // Checking off a Buildings step before finishing Environment -> warns on buildings
  const bldgWarn = getBuildOrderWarnings(['fp-01', 'fp-05']);
  assert.equal(bldgWarn.length, 1);
  assert.equal(bldgWarn[0].stage, 'buildings');
  assert.ok(bldgWarn[0].message.includes('Environment (World)'));

  // Checking off a Monster step while Buildings is incomplete -> warns on monsters
  const monsterWarn = getBuildOrderWarnings(['fp-01', 'fp-02', 'fp-03', 'fp-04', 'fp-08']);
  assert.equal(monsterWarn.length, 1);
  assert.equal(monsterWarn[0].stage, 'monsters');
  assert.ok(monsterWarn[0].message.includes('Buildings & NavMesh'));
});

test('calculateFinishPlanProgress computes percentages, 14-day schedule, active phase, and completion accurately', () => {
  const empty = calculateFinishPlanProgress([], []);
  assert.equal(empty.tasksDone, 0);
  assert.equal(empty.tasksTotal, 15);
  assert.equal(empty.taskPercent, 0);
  assert.equal(empty.assetsDone, 0);
  assert.equal(empty.assetsTotal, 8);
  assert.equal(empty.activePhase?.id, 'phase-1');
  assert.equal(empty.isComplete, false);
  assert.equal(empty.totalHours, 35);
  assert.equal(empty.estimatedDaysLeft, 14);

  // Completing all Phase 1 (Environment) tasks advances activePhase to Phase 2 (Buildings)
  const phase1Ids = FINISH_PLAN_TASKS.filter((t) => t.phaseId === 'phase-1').map((t) => t.id);
  const afterPhase1 = calculateFinishPlanProgress(phase1Ids, ['asset-tree', 'asset-bush']);
  assert.equal(afterPhase1.tasksDone, 4);
  assert.equal(afterPhase1.assetsDone, 2);
  assert.equal(afterPhase1.activePhase?.id, 'phase-2');
  assert.ok(afterPhase1.remainingHours < empty.remainingHours);

  // Completing every task marks isComplete true and estimatedDaysLeft 0
  const allTaskIds = FINISH_PLAN_TASKS.map((t) => t.id);
  const allAssetIds = FINISH_PLAN_ASSETS.map((a) => a.id);
  const done = calculateFinishPlanProgress(allTaskIds, allAssetIds);
  assert.equal(done.taskPercent, 100);
  assert.equal(done.assetPercent, 100);
  assert.equal(done.remainingHours, 0);
  assert.equal(done.estimatedDaysLeft, 0);
  assert.equal(done.activePhase, null);
  assert.equal(done.isComplete, true);
});

test('generateFinishPlanMarkdown and generateAntigravityRulesMarkdown enforce Environment > Buildings > Monsters order', () => {
  const md = generateFinishPlanMarkdown(['fp-01'], ['asset-tree', 'asset-bush']);
  assert.ok(md.includes('1. Environment (World) → 2. Buildings → 3. Monsters / Bosses'));
  assert.ok(md.includes('- [x] **Day 1 — Create 1 Unity 6 URP project + sculpt 256×256 m Terrain**'));
  assert.ok(md.includes('## Existing Trees & Plants Upgrade Architecture'));

  const agentsMd = generateAntigravityRulesMarkdown(['fp-01'], ['asset-tree', 'asset-bush']);
  assert.ok(agentsMd.includes('## 1. MANDATORY BUILD ORDER (DO NOT VIOLATE)'));
  assert.ok(agentsMd.includes('Environment (World) → Buildings → Monsters / Bosses'));
  assert.ok(agentsMd.includes('already owns high-quality trees and plants'));
  assert.ok(agentsMd.includes('Next active step (Day 2)'));
});

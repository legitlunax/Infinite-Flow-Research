import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePerfBudget } from './perfBudget';

test('evaluatePerfBudget meets 120 FPS PC target when all 4 Unity 6 optimizations are enabled', () => {
  const result = evaluatePerfBudget({
    targetTier: '120fps-pc',
    activeCamps: 4,
    activeEnemies: 80,
    useKtx2Meshopt: true,
    useGrdAndTrimSheets: true,
    useAnimLodAndVat: true,
    useHlodAndAsyncPool: true,
  });

  assert.equal(result.status, 'on-budget');
  assert.ok(result.projectedFps >= 120, `Expected >= 120 FPS, got ${result.projectedFps}`);
  assert.ok(result.estimatedVramMb <= result.vramCapMb, `Expected VRAM <= ${result.vramCapMb}, got ${result.estimatedVramMb}`);
  assert.ok(result.estimatedDrawCalls <= 90, `Expected draw calls <= 90, got ${result.estimatedDrawCalls}`);
  assert.ok(result.worstStreamSpikeMs <= 3.0, `Expected spike <= 3.0 ms, got ${result.worstStreamSpikeMs}`);
});

test('evaluatePerfBudget flags severe VRAM, CPU, and hitch failures when optimizations are disabled', () => {
  const naive = evaluatePerfBudget({
    targetTier: '120fps-pc',
    activeCamps: 4,
    activeEnemies: 80,
    useKtx2Meshopt: false,
    useGrdAndTrimSheets: false,
    useAnimLodAndVat: false,
    useHlodAndAsyncPool: false,
  });

  assert.equal(naive.status, 'over-budget');
  assert.ok(naive.estimatedVramMb > 2500, `Expected naive VRAM > 2500 MB, got ${naive.estimatedVramMb}`);
  assert.ok(naive.projectedFps < 60, `Expected naive FPS < 60, got ${naive.projectedFps}`);
  assert.ok(naive.worstStreamSpikeMs > 30, `Expected naive spawn hitch > 30 ms, got ${naive.worstStreamSpikeMs}`);
});

test('evaluatePerfBudget sustains 60 FPS on handheld tier with 3 camps and 60 enemies optimized', () => {
  const handheld = evaluatePerfBudget({
    targetTier: '60fps-handheld',
    activeCamps: 3,
    activeEnemies: 60,
    useKtx2Meshopt: true,
    useGrdAndTrimSheets: true,
    useAnimLodAndVat: true,
    useHlodAndAsyncPool: true,
  });

  assert.equal(handheld.status, 'on-budget');
  assert.ok(handheld.projectedFps >= 60, `Expected >= 60 FPS on handheld, got ${handheld.projectedFps}`);
  assert.ok(handheld.estimatedVramMb <= handheld.vramCapMb);
});

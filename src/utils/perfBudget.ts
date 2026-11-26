export type PerformanceTargetTier = '120fps-pc' | '60fps-mid' | '60fps-handheld';

export interface PerfBudgetInput {
  targetTier: PerformanceTargetTier;
  activeCamps: number; // 1..8
  activeEnemies: number; // 10..150
  useKtx2Meshopt: boolean;
  useGrdAndTrimSheets: boolean;
  useAnimLodAndVat: boolean;
  useHlodAndAsyncPool: boolean;
}

export interface PerfBudgetResult {
  targetFps: number;
  targetFrameMs: number;
  vramCapMb: number;
  estimatedVramMb: number;
  vramBreakdown: {
    texturesMb: number;
    meshesMb: number;
    animAndAudioMb: number;
  };
  estimatedDrawCalls: number;
  estimatedCpuMs: number;
  estimatedGpuMs: number;
  worstStreamSpikeMs: number;
  projectedFps: number;
  status: 'on-budget' | 'warning' | 'over-budget';
  primaryBottleneck: string;
}

const TIER_LIMITS: Record<
  PerformanceTargetTier,
  { targetFps: number; targetFrameMs: number; vramCapMb: number; gpuScale: number; cpuScale: number }
> = {
  '120fps-pc': {
    targetFps: 120,
    targetFrameMs: 8.33,
    vramCapMb: 1800,
    gpuScale: 1.0,
    cpuScale: 1.0,
  },
  '60fps-mid': {
    targetFps: 60,
    targetFrameMs: 16.67,
    vramCapMb: 1400,
    gpuScale: 1.45,
    cpuScale: 1.35,
  },
  '60fps-handheld': {
    targetFps: 60,
    targetFrameMs: 16.67,
    vramCapMb: 1200,
    gpuScale: 1.8,
    cpuScale: 1.55,
  },
};

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Deterministic Unity 6 URP performance & VRAM estimator for ZendaUnity's
 * 226-model TRELLIS.2 + Tripo3D + Trim-Sheet pipeline.
 */
export function evaluatePerfBudget(input: PerfBudgetInput): PerfBudgetResult {
  const tier = TIER_LIMITS[input.targetTier];
  const camps = clamp(Math.round(input.activeCamps), 1, 8);
  const enemies = clamp(Math.round(input.activeEnemies), 10, 150);

  // 1. VRAM Estimate (MB)
  // Raw uncompressed 2K PNGs across active realm + camps + enemies vs. KTX2 UASTC + Mipmap Streaming
  const baseTexturesMb = input.useKtx2Meshopt ? 540 : 2150;
  const campTextureDeltaMb = camps * (input.useKtx2Meshopt ? 38 : 165);
  const enemyTextureDeltaMb = Math.min(enemies, 40) * (input.useKtx2Meshopt ? 4.5 : 18);
  const trimSheetSavingsMb = input.useGrdAndTrimSheets ? (input.useKtx2Meshopt ? 140 : 620) : 0;
  const texturesMb = Math.max(220, Math.round(baseTexturesMb + campTextureDeltaMb + enemyTextureDeltaMb - trimSheetSavingsMb));

  const meshesMb = Math.round(
    (input.useKtx2Meshopt ? 85 : 340) + camps * (input.useKtx2Meshopt ? 9 : 42) + enemies * (input.useKtx2Meshopt ? 0.4 : 1.6),
  );
  const animAndAudioMb = Math.round(95 + (input.useAnimLodAndVat ? 28 : 65));
  const estimatedVramMb = texturesMb + meshesMb + animAndAudioMb;

  // 2. Draw Calls (SetPass / Batches)
  const baseEnvCalls = input.useGrdAndTrimSheets ? 24 : 145;
  const campCallsPerSite = input.useGrdAndTrimSheets
    ? input.useHlodAndAsyncPool
      ? 5
      : 14
    : input.useHlodAndAsyncPool
      ? 28
      : 68;
  const enemyCalls = input.useAnimLodAndVat
    ? Math.min(16, enemies) * 1.4 + 4 // Band 0 skinned + 1-4 VAT instanced batches
    : enemies * 2.2;
  const estimatedDrawCalls = Math.round(baseEnvCalls + camps * campCallsPerSite + enemyCalls);

  // 3. CPU Frame Time (ms)
  const gameplayBaseMs = 1.45 + Math.min(enemies, 60) * 0.012;
  // Animation & Skinning: full 60Hz Animators vs. 3-tier (Band 0 <= 16 GPU Skin, Band 1 staggered, Band 2 VAT)
  const animCpuMs = input.useAnimLodAndVat
    ? Math.min(16, enemies) * 0.036 + Math.max(0, Math.min(40, enemies - 16)) * 0.011 + Math.max(0, enemies - 56) * 0.0012
    : enemies * 0.145;
  const renderSubmitMs = input.useGrdAndTrimSheets
    ? 0.65 + estimatedDrawCalls * 0.009
    : 1.5 + estimatedDrawCalls * 0.019;
  const streamingBaseMs = input.useHlodAndAsyncPool ? 0.55 : 1.85;
  const estimatedCpuMs = Number(
    ((gameplayBaseMs + animCpuMs + renderSubmitMs + streamingBaseMs) * tier.cpuScale).toFixed(2),
  );

  // 4. GPU Frame Time (ms)
  const gpuBaseMs = 2.35;
  const gpuCampMs = camps * (input.useGrdAndTrimSheets ? (input.useHlodAndAsyncPool ? 0.24 : 0.48) : 0.92);
  const gpuEnemyMs = input.useAnimLodAndVat
    ? Math.min(16, enemies) * 0.045 + Math.max(0, enemies - 16) * 0.009
    : enemies * 0.055;
  const gpuTexturePenaltyMs = estimatedVramMb > tier.vramCapMb ? ((estimatedVramMb - tier.vramCapMb) / 400) * 1.6 : 0;
  const estimatedGpuMs = Number(
    ((gpuBaseMs + gpuCampMs + gpuEnemyMs + gpuTexturePenaltyMs) * tier.gpuScale).toFixed(2),
  );

  // 5. Worst-case chunk / camp streaming spike (ms)
  const worstStreamSpikeMs = Number(
    (
      (input.useHlodAndAsyncPool ? 1.4 : 26.5) +
      (input.useKtx2Meshopt ? 0.3 : 14.0) +
      camps * (input.useHlodAndAsyncPool ? 0.15 : 2.1)
    ).toFixed(1),
  );

  const bottleneckFrameMs = Math.max(estimatedCpuMs, estimatedGpuMs);
  const projectedFps = Math.min(240, Math.max(10, Math.round(1000 / bottleneckFrameMs)));

  const frameOver = bottleneckFrameMs > tier.targetFrameMs;
  const vramOver = estimatedVramMb > tier.vramCapMb;
  const spikeOver = worstStreamSpikeMs > 6.0;

  let status: PerfBudgetResult['status'] = 'on-budget';
  if (frameOver || vramOver || worstStreamSpikeMs > 12) {
    status = 'over-budget';
  } else if (
    bottleneckFrameMs > tier.targetFrameMs * 0.88 ||
    estimatedVramMb > tier.vramCapMb * 0.88 ||
    spikeOver
  ) {
    status = 'warning';
  }

  let primaryBottleneck = 'All subsystems within target frame & VRAM budget.';
  if (!input.useKtx2Meshopt && vramOver) {
    primaryBottleneck = 'VRAM overflow from uncompressed AI PNGs — enable KTX2 UASTC + Mipmap Streaming.';
  } else if (!input.useAnimLodAndVat && estimatedCpuMs > tier.targetFrameMs) {
    primaryBottleneck = 'CPU Animator/skinning stall — enable 3-Tier Animation LOD + VAT crowds.';
  } else if (!input.useGrdAndTrimSheets && estimatedDrawCalls > 200) {
    primaryBottleneck = 'Draw-call & overdraw saturation — enable GPU Resident Drawer + Trim Sheets.';
  } else if (!input.useHlodAndAsyncPool && spikeOver) {
    primaryBottleneck = 'Severe camp-spawn hitch — enable IDeferAgent + off-thread Physics.BakeMesh + HLOD.';
  } else if (frameOver) {
    primaryBottleneck =
      estimatedGpuMs >= estimatedCpuMs
        ? 'GPU geometry/shading budget exceeded — lower active camp density or tighten HLOD distance.'
        : 'CPU frame budget exceeded — cap Band 0 combat enemies to <= 16 units.';
  } else if (vramOver) {
    primaryBottleneck = 'Resident VRAM exceeds tier cap — tighten streamingMipmapsMemoryBudget.';
  }

  return {
    targetFps: tier.targetFps,
    targetFrameMs: tier.targetFrameMs,
    vramCapMb: tier.vramCapMb,
    estimatedVramMb,
    vramBreakdown: {
      texturesMb,
      meshesMb,
      animAndAudioMb,
    },
    estimatedDrawCalls,
    estimatedCpuMs,
    estimatedGpuMs,
    worstStreamSpikeMs,
    projectedFps,
    status,
    primaryBottleneck,
  };
}

# Procedural WorldGen (PCG), WFC & Modular Kit Rendering Pipelines

Building an Infinite Flow game capable of synthesizing dozens of visually distinct realms—from flooded gothic crypts to floating celestial citadels—without an army of environment artists demands two tightly coupled engineering pillars: **(1) a deterministic, multi-strata Procedural Content Generation (PCG) pipeline** that reconstructs identical terrain, cities, roads, and underground dungeons from a compact integer seed on both server and clients, and **(2) a GPU-driven modular rendering pipeline** that draws tens of thousands of `4m × 3m × 0.4m` architectural pieces using shared trim sheets and per-instance shader overrides at `<= 1 ms` CPU cost. Expanding directly on `ProjectTips.md`, this report synthesizes Wave Function Collapse (WFC) research from Oskar Stålberg (*Bad North*, *Townscaper*) and Boris the Brave (*Tessera*, *DeBroglie*), Unity 6 Burst/`NativeArray` job patterns, `BatchRendererGroup` / `RenderMeshIndirect` DOTS instancing, and automated TRELLIS.2 mesh QA pipelines for **ZendaUnity** (`Unity 6000.6.7f1`, `URP 17.6.0`).

---

## Key Takeaways

- **Never rely on `UnityEngine.Random` or `System.Random` for multiplayer world generation:** Use stateless, pure integer coordinate hashes (`xxHash32` / `hash32(seed, gx, gz, layer)`) so any chunk `(cx, cz)` can be generated out-of-order on worker threads and produces bit-identical results across Windows x64, Linux Dedicated Server, and ARM64 [1][2].
- **Use a 6-Pass Macro-to-Micro Pipeline Rather Than Pure WFC:** Pure Wave Function Collapse fails to enforce global road connectivity, macro river basins, and balanced POI spacing; run deterministic macro passes (Heightmap → City Plateaus → Road/Bridge Splines → Underground Cavern Masks → Foliage Exclusion) *first*, then constrain WFC strictly inside localized city blocks and subterranean dungeon grids [3][4][5].
- **Keep the Spatial Matrix Cache-Friendly with 16-Byte Blittable Structs:** Packing `SurfaceCell` into `16 bytes` (`float elevation`, `float waterLevel`, `byte stratum`, `byte zone`, `ushort biomeAndStyle`, `uint cellSeed`) aligns `4 cells` per `64-byte` CPU cache line, letting a `64×64` chunk (`64 KB`) fit inside L1/L2 cache during Burst `IJobParallelFor` generation [2][6].
- **Encode Subterranean Layers as Sparse Bit-Packed Grids (`SubLayer0`–`SubLayer2`):** Allocating full 3D voxel volumes wastes `90%+` RAM on solid rock; store underground caves, mazes, and boss arenas in `1-byte` sparse layer arrays (`2-bit subType`, `4-bit NESW openings`, `2-bit specialTag`) allocated only for chunks whose `HasUnderground` flag is set [6].
- **Eliminate Modular Draw-Call Explosions via Trim Sheets + DOTS Instancing:** Map all `~25` pieces per architectural era onto `1–2` shared `2048×2048` PBR trim sheets (`512 px/m`) and pass per-instance weathering, tint, stain-glass emission, and UV offsets via `UNITY_ACCESS_DOTS_INSTANCED_PROP` through Unity 6's **GPU Resident Drawer (BRG)** or compute-culled `Graphics.RenderMeshIndirect` [7][8][9].
- **Keep `BatchRendererGroup Variants = Keep All` in Unity 6 Graphics Settings:** Stripping BRG/DOTS instancing variants silently breaks GPU Resident Drawer rendering in standalone IL2CPP builds [10][11].
- **Automate TRELLIS.2 Modular Kit QA Before Importing into Unity:** AI-generated `.glb` meshes often carry non-manifold edges, off-grid pivots, and `50k+` unoptimized triangles; run a headless Blender + `gltfpack` CLI gate that enforces `(0,0,0)` corner pivots, `4.0 × 3.0 × 0.4 m` bounding boxes, triangle budgets (`<= 2,500 tris` per wall LOD0), Meshopt compression, and KTX2 textures [12][13].

---

## 1. Cross-Platform Deterministic PRNGs & Burst Math

### Principles
In a multiplayer Infinite Flow realm, the Linux headless server (`#if UNITY_SERVER`) and every Windows/macOS client must independently reconstruct identical terrain elevations, bridge clearances, building floor counts, and doorway facings from a single `uint32 WorldSeed`—with zero terrain mesh streaming over the network [1][2]. Stateful PRNGs (`UnityEngine.Random`) break immediately when chunks load in different orders as players explore different directions.

### Concrete Techniques & Numbers
1. **Stateless Coordinate Hashing (`xxHash32` / Avalanche Mix):**
   - Compute every cell's seed directly from `(worldSeed, gx, gz, layerIndex)` using pure 32-bit unsigned integer bit-mixing (`math.hash` in `Unity.Mathematics` or explicit `xxHash32`) [2].
   - Order-independent: generating chunk `(12, 4)` before `(0, 0)` yields the exact same building heights, roof styles, and socket props.
2. **Floating-Point Determinism Discipline:**
   - Avoid `Mathf.PerlinNoise` across platforms where transcendental implementations (`sin`/`cos` in high-precision vs. fast-math modes) can drift by `1 ULP` and flip a threshold branch (`elevation >= seaLevel`) [2].
   - Use **Unity Burst (`FloatMode.Deterministic`)** paired with `Unity.Mathematics.noise.snoise` or integer-quantized fixed-point height thresholds (`int elevationCm = (int)math.round(h * 100f)`) before branching on `IsUnderwater` or `HasBridge` [2][6].
   - Run an automated CI checksum test (`WorldMatrixDeterminismTests.cs`) that hashes all `SurfaceCell` bytes for 10 canonical seeds (`40771`, `19402`, `90442`, `11088`) and asserts identical SHA-256 hashes on Windows and Linux runners.

---

## 2. Hybrid Macro-Spline + Wave Function Collapse (WFC) Solvers

### Principles
Maxim Gumin's **Wave Function Collapse (WFC)** algorithm treats grid cells as superpositions of compatible modular tiles, repeatedly collapsing the lowest-entropy cell and propagating adjacency constraints [3][4]. As Oskar Stålberg demonstrated in *Bad North* and *Townscaper* [4] and Boris the Brave documented in *Wave Function Collapse Tips and Tricks* [5], WFC creates astonishing local architectural coherence—but pure unconstrained WFC struggles with **non-local invariants** like guaranteed city-to-city road connectivity, traversable boss arenas, and monotonic river downhill flow [5].

### Concrete Techniques & Numbers
1. **The 6-Pass Macro-Constrained Hybrid Architecture:**
   - **Pass 1 (Macro Terrain & Hydrology):** Multi-octave continent/ridge noise + river spline carving establishes global elevation and sea level (`10.0 m`).
   - **Pass 2 (City Plateau & Sunken Basin Stamping):** Smoothstep elevation flattening (`flatRadius = 120 m`, `blendRadius = 60 m`) stamps dry fortresses (`18.0 m`) and intentional underwater ruins (`3.2 m`) while writing `ZoneCode.CityLot` and `ZoneCode.Road` masks.
   - **Pass 3 (A* Slope-Penalized Road & Bridge Graph):** Connects city gates via road splines; cells where `elevation < seaLevel` automatically stamp `StratumFlags.HasBridge` (`clearance >= 4.0 m`) and clear `1-cell` `ZoneCode.Buffer` halos along road shoulders.
   - **Pass 4 (Constrained WFC / Graph-Carved Underground Layers):** Runs inside `SubLayer0` (`Y = -12.0 m`) using pre-seeded endpoints (`EntranceStairs` at `(7, 15)` → `LootNode` → `BossTrigger` at `(9, 17)`) so WFC or bitmask corridor assembly *always* guarantees a solvable path from surface entrance to boss room [5].
   - **Pass 5 (Foliage Exclusion Mask):** Writes `foliageMask = 0.0` on all non-wilderness zones, slopes `> 25°`, underwater basins, and cave entrances—guaranteeing zero trees clipping through roads, bridges, or doorways.
   - **Pass 6 (Local Lot Grammar / Micro-WFC Building Assembly):** Resolves each `CityLot` cell deterministically from `cellSeed` into `Foundation_Plinth_2m` + `1–3` modular floor stories (`3.0 m` each) + roof cap + street-facing door (`Facing` bit) + glass/decal/socket adornments.
2. **Preventing WFC Contradictions in Burst Jobs:**
   - Flatten WFC domain bitsets into `NativeArray<uint>` (`1 bit` per module ID up to `32` or `64` tiles per era) and propagate via a fixed-capacity `NativeQueue<int>` ring buffer with **zero managed heap allocations** [2][5].
   - Use **Chunk-Border Seeding** (pre-collapsing boundary cells from deterministic neighbor edge hashes) or **Backtracking Checkpoint Stacks** (`maxBacktracks = 16`, falling back to a guaranteed valid wildcard courtyard tile) so runtime streaming never hangs on a contradiction [5].

| PCG Method | Global Connectivity | Local Architectural Detail | Runtime Cost (`64×64` Chunk) | Best Use in Infinite Flow |
|---|---|---|---|---|
| **Pure Noise + Scatter** | Poor | Poor | `< 0.5 ms` (Burst) | Wilderness terrain & rocks |
| **Pure Unconstrained WFC** | Poor (contradictions) | Excellent | `10–60 ms` | Small self-contained islands (*Bad North*) [4] |
| **6-Pass Macro + Constrained Micro-WFC** | **Guaranteed** | **High** | **`2–4 ms` (Burst worker)** | **Infinite Flow Cities, Bridges & Crypts** [5] |

---

## 3. 16-Byte Spatial Matrix & `64×64` Chunk Streaming in Unity 6

### Principles
A `4096 m × 4096 m` Infinite Flow realm discretized at `4.0 m` per cell yields `1024 × 1024 = 1,048,576` surface cells. Storing each cell as a managed C# class (`~120 bytes` + GC object header + references) consumes `> 125 MB` and triggers catastrophic garbage-collection stalls. Packing the cell into an unmanaged `[StructLayout(LayoutKind.Sequential, Pack = 1)]` `16-byte` struct reduces the *entire* `16 km²` world surface map to **`16 MB`** of contiguous L2-friendly memory (`64 KB` per `64×64` chunk) [6].

### Concrete Techniques & Numbers
- **Exact `SurfaceCell` Layout (`16 bytes`):**
  - Offset `0–3` (`float32`): `Elevation` in meters.
  - Offset `4–7` (`float32`): `WaterLevel` in meters.
  - Offset `8` (`uint8`): `StratumFlags` (`HasSurface | IsUnderwater | HasUnderground | HasBridge | HasEntrance`).
  - Offset `9` (`uint8`): `ZoneCode` (`Wilderness`, `CityCore`, `CityLot`, `Road`, `Plaza`, `Buffer`, `BossArena`).
  - Offset `10–11` (`uint16`): Bit-packed `Biome` (`6 bits`, `0–63`), `Era` (`5 bits`, `0–31`), `Faction` (`5 bits`, `0–31`).
  - Offset `12–15` (`uint32`): Deterministic `CellSeed`.
- **Active Streaming Ring Budget:**
  - Keep a **`5×5` grid (`25` chunks = `1280 m × 1280 m`)** of physics colliders and modular building instances active around the player, with `1` outer ring (`7×7`) rendered strictly as merged low-poly LOD/impostor proxies.
  - Schedule chunk generation jobs (`IJobParallelFor`) across `2–4` frames using `JobHandle` polling—never calling `.Complete()` synchronously on the same frame the job was scheduled—keeping main-thread streaming overhead under **`0.4 ms/frame`** [2][6].

---

## 4. Modular `4m × 3m` Kits, Trim Sheets & Unity 6 DOTS Instancing

### Principles
An Infinite Flow realm built from `~124` modular pieces across `5` architectural eras (`Era 1 Ancient` through `Era 5 Glass Skyscrapers`) can easily spawn `15,000+` individual walls, pilasters, roofs, and sconces in view at once. Traditional GameObject hierarchies with unique materials per realm quickly exceed `2,000+` draw calls and starve the CPU render thread [7][8].

### Concrete Techniques & Numbers
1. **Shared Metric Envelope & Seam-Hider Discipline:**
   - Lock every wall module to **`4.0 m` wide × `3.0 m` tall × `0.4 m` thick**, doorway cutout **`1.4 m × 2.3 m`**, corner pivot at **`(0, 0, 0)`**, and a **`2.0 m` vertical foundation plinth skirt** beneath ground-floor walls so sloped terrain never exposes floating gaps.
   - Always place **Seam-Hiders** (corner pilasters, horizontal floor-band cornices, plinths) at `90°` junctions and story transitions so grid repetition disappears visually.
2. **Trim Sheets + Per-Instance Shader Overrides (Zero Material Duplication):**
   - Pack stone, plaster, wood beam, metal trim, and bevel strips onto **`1–2` master `2048×2048` PBR trim sheets (`512 px/m`)** per era.
   - Re-skin the *exact same* `Era 2` stone wall mesh for **Elf Forest** (white marble + gold), **Undead Crypt** (blackened stone + necrotic moss), and **Sunken Ash** (weathered basalt + barnacles) by packing per-instance `_InstanceTint`, `_WeatheringMask` (moss/ash/lava/barnacle), and `_UVOffsetScale` into a `GraphicsBuffer` read via **`UNITY_ACCESS_DOTS_INSTANCED_PROP`** [7][9].
3. **Unity 6 GPU Resident Drawer (BRG) vs. `Graphics.RenderMeshIndirect`:**
   - *Standard Gameplay Buildings (with Colliders/LODGroups):* Enable **URP Forward+**, **GPU Resident Drawer (`Instanced Drawing`)**, and **GPU Occlusion Culling**, disabling `Static Batching` and setting `Project Settings > Graphics > BatchRendererGroup Variants = Keep All` [7][10][11].
   - *Massive Distant Cities & Foliage (`ZendaGPUFoliageField`):* Drive frustum + Hi-Z occlusion culling in a Compute Shader that appends visible instance transforms and trim-sheet property vectors into a `GraphicsBuffer` and executes a single **`Graphics.RenderMeshIndirect`** call per mesh archetype [8].

### Common Pitfalls & Anti-Patterns
- **Using Legacy `Camera.RenderWithShader` / Custom MaterialPropertyBlocks with BRG:** Traditional shader replacement passes and non-DOTS `MaterialPropertyBlock` setups break GPU Resident Drawer batching or emit runtime fallback warnings in Unity 6 URP [10].
- **Enabling `LODGroup` Cross-Fade with GRD:** Unity 6 GPU Resident Drawer conflicts with legacy `LODCrossFade` on certain shader paths unless explicitly configured; prefer clean distance LOD swaps (`LOD0 -> LOD1 -> LOD2 -> Impostor`) [7].

---

## 5. Automated TRELLIS.2 Modular Asset QA Pipeline

### Principles
AI 3D generators (such as TRELLIS.2) accelerate prototyping of `~124` modular architectural pieces across 5 eras, but raw `.glb` outputs frequently violate real-time game tolerances (uncentered pivots, inconsistent scales, dense `60k+` triangle soups, and uncompressed PNG textures) [12][13].

### Concrete Techniques & Numbers
Run an automated headless preprocessing stage (`Tools/process_modular_kit.py` + Blender CLI + `gltfpack`) on every newly generated `.glb` before committing it to Git LFS / Addressables:
1. **Metric Envelope Normalization:** Rescale and snap bounding box to exact multiples of `4.0 × 3.0 × 0.4 m`; translate origin to bottom-left-back `(0, 0, 0)` corner.
2. **LOD Generation & Triangle Budgets:**
   - *Wall / Roof LOD0:* `<= 2,500 tris`; *LOD1 (`> 35 m`):* `<= 800 tris`; *LOD2 (`> 90 m`):* `<= 250 tris` (or baked flat quad + normal).
   - *Small Adornments (Sconce, Banner, Gargoyle):* `<= 1,200 tris` LOD0, culled cleanly at `45–60 m`.
3. **Meshopt + KTX2 Compression (`glTFast 6.21.0`):**
   - Run `gltfpack -i raw.glb -o optimized.glb -cc -tc` (Meshopt vertex/index compression + BasisU/KTX2 GPU-compressed textures), typically shrinking `.glb` disk & VRAM footprint by **`65–85%`** [12][13].
4. **Collider Generation:** Generate simplified primitive box/convex-hull colliders (`<= 12` boxes per building archetype) instead of assigning raw high-poly `MeshCollider`s to modular walls.

---

## 6. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `WorldMatrixGenerator.cs` | Implement Burst-compiled `IJobParallelFor` 6-pass generator writing `16-byte` `SurfaceCell` and sparse `1-byte` `SubLayer0` `NativeArray`s with `xxHash32`. | **P0** |
| `WorldMatrixDeterminismTests.cs` | Add EditMode CI hash check asserting bit-identical `SurfaceCell` output across Windows and Linux Dedicated Server for canonical seeds. | **P1** |
| `URP_ModularTrimDOTS.shader` | Author shared URP Lit HLSL shader with `UNITY_ACCESS_DOTS_INSTANCED_PROP` for per-realm tint, weathering mask, and stained-glass emission overrides. | **P1** |
| `Tools/process_modular_kit.py` | Build headless Blender + `gltfpack` CLI validator enforcing `4m×3m×0.4m` bounds, `(0,0,0)` pivots, LOD triangle caps, and Meshopt/KTX2 packing. | **P2** |
| `DungeonSubLayerSolver.cs` | Implement zero-GC Burst WFC / bitmask solver for `SubLayer0`–`SubLayer2` crypts with guaranteed surface-entrance-to-boss-arena connectivity. | **P2** |

---

## Glossary

- **BatchRendererGroup (BRG):** Unity's low-level GPU instancing API underlying Unity 6's GPU Resident Drawer [7].
- **DOTS Instancing:** Per-instance shader property indexing (`UNITY_ACCESS_DOTS_INSTANCED_PROP`) compatible with BRG and `RenderMeshIndirect` [9].
- **Meshopt / KTX2:** Industry-standard mesh geometry compression (`meshoptimizer`) and GPU-native supercompressed texture format (`Basis Universal`) supported by `glTFast` [12][13].
- **Seam-Hider:** Modular corner pillars, plinths, and horizontal floor cornices placed over grid seams to disguise repetitive tiling.
- **Trim Sheet:** A single multi-band PBR texture atlas mapped via UV offsets across dozens of modular architectural meshes [7].
- **Wave Function Collapse (WFC):** Constraint-propagation procedural algorithm that collapses superposed tiles by lowest entropy while respecting local adjacency rules [3][4][5].

---

## Sources

[1] https://github.com/Cyan4973/xxHash — Official xxHash32 / xxHash64 deterministic, stateless non-cryptographic hash algorithm specification.
[2] https://docs.unity3d.com/Packages/com.unity.burst@1.8/manual/index.html — Unity Burst Compiler manual covering `NativeArray`, SIMD auto-vectorization, and `FloatMode.Deterministic` cross-platform math.
[3] https://github.com/mxgmn/WaveFunctionCollapse — Maxim Gumin's canonical Wave Function Collapse algorithm repository and constraint propagation reference.
[4] https://www.youtube.com/watch?v=0bcZb-SsnrA — Oskar Stålberg conference talk *"Wave Function Collapse in Bad North"* demonstrating real-time 3D modular tile constraints and seam-free architecture.
[5] https://www.boristhebrave.com/2020/04/13/wave-function-collapse-tips-and-tricks/ — Boris the Brave's engineering guide on solving WFC global connectivity, backtracking, and non-local constraints (*Tessera* / *DeBroglie*).
[6] https://docs.unity3d.com/6000.0/Documentation/Manual/job-system-native-container.html — Unity 6 C# Job System & NativeContainer memory layout guidelines for zero-GC chunk generation.
[7] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-resident-drawer.html — Official Unity 6 URP documentation on GPU Resident Drawer, Forward+ integration, and BatchRendererGroup instancing.
[8] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Graphics.RenderMeshIndirect.html — Unity 6 scripting reference for GPU-driven `Graphics.RenderMeshIndirect` and `IndirectDrawIndexedArgs`.
[9] https://docs.unity3d.com/6000.0/Documentation/Manual/batch-renderer-group-writing-shaders.html — Unity 6 guide to authoring URP HLSL shaders with `UNITY_ACCESS_DOTS_INSTANCED_PROP` per-instance overrides.
[10] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-resident-drawer-troubleshoot.html — Unity 6 troubleshooting documentation for GPU Resident Drawer shader replacement limitations and incompatible passes.
[11] https://docs.unity3d.com/6000.0/Documentation/Manual/class-GraphicsSettings.html — Unity 6 Graphics Settings documentation specifying `BatchRendererGroup Variants: Keep All` to avoid build-time stripping.
[12] https://github.com/zeux/meshoptimizer — `gltfpack` / `meshoptimizer` documentation for automated Meshopt geometry compression and LOD simplification.
[13] https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.21/manual/index.html — Unity `glTFast 6.21` manual detailing runtime loading of Meshopt and KTX2-compressed `.glb` assets.
[14] https://www.gdcvault.com/play/1025610/ — GDC environment art talk on modular architectural metric envelopes (`4m × 3m` grids), corner pivots, and `512 px/m` PBR trim sheets.
[15] https://80.lv/articles/procedural-city-generation-using-wave-function-collapse/ — Case study of infinite chunked WFC city generation with street-facing building lot constraints.
[16] https://www.gamedeveloper.com/programming/deterministic-floating-point-in-multiplayer-games — Engineering analysis of cross-platform floating-point drift and fixed-point quantization for synchronized PCG.

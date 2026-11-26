# Performance Optimization: Managing Infinite World Generation Without Sacrificing Frame Rate

Running infinite procedural worlds (`13`), CGA grammar cities (`14`), 3D Marching Cubes caves (`15`), and spatial camp/dungeon placement solvers (`16`) simultaneously as a player sprints, grapples, or flies across unbounded terrain is the single hardest real-time engineering challenge in Unity 6 (`6000.6.7f1`, `URP 17.6.0`). While **Document 12** locks static AI-asset VRAM and animated crowd budgets, this dedicated guide defines the **streaming, memory-pooling, async job-scheduling, LOD, and floating-origin architecture** required to generate infinite worlds continuously at a locked **120 FPS on desktop PC (`<= 8.33 ms`)** and **60 FPS on mid-tier/handheld hardware (`<= 16.67 ms`)** with **zero traversal hitches** [1][2][5][9].

---

## Key Takeaways

- **Cap All Main-Thread PCG Commits to `<= 1.2 ms/frame` via a 5-Stage Async Pipeline:** Never run noise evaluation, Marching Cubes, CGA splitting, or collider baking on the main thread. Execute `100%` of procedural math inside `[BurstCompile]` C# Worker Jobs (`IJobFor` / `IJobParallelFor`), and throttle main-thread GPU/scene commits behind a monotonic `Stopwatch` time-slicer (`max 1 mesh upload + 1 collider swap + 1 NavMesh tile slice per frame`) [1][2][4].
- **Use Fixed Toroidal Ring-Buffer Pools for `0 B/frame` Steady-State GC:** Calling `Instantiate()` and `Destroy()` on chunks while sprinting causes heap fragmentation and `15–40 ms` Boehm GC stalls. Pre-allocate fixed pools (`81` surface chunks, `48` cave voxel chunks, `32` building shell containers) indexed via modulo wrapping (`((cx % N) + N) % N`) and overwrite vertex buffers in place via `Mesh.AllocateWritableMeshData` [2][3][10].
- **Pair 4-Ring Horizon LODs with Velocity-Aware Prefetching & Deferred Cave Evaluation:** Collapse geometry aggressively across distance rings (`0–128 m` full gameplay → `128–320 m` Interior Mapping shells → `320–900 m` Terrain Clipmaps & Camp HLODs → `900–2,400 m` horizon skirt), bias chunk queues along `playerVelocity * 3.5 s`, and skip `32³` cave voxelization completely unless within `96 m` of a `HasEntrance` portal [6][7][11].
- **Enforce Sector-Aligned Floating-Origin Rebasing (`2,048 m`) & Pre-Warmed PSOs:** Snap the world origin back in exact `64 m` multiples whenever the player drifts past `2,048 m` (preventing `float32` vertex jitter and PhysX tunneling) while storing canonical coordinates as `int2 sectorCoord + float3 localPos`, and warm `GraphicsStateCollection` PSOs during realm entry to eliminate `80–300 ms` first-frame shader stalls [8][9][12].

---

## 1. Unified Infinite-World Frame-Time Budget & 5-Stage Async Pipeline

### Principles
Frame drops during infinite world generation almost never come from average CPU throughput — they come from **unthrottled bursts** when a player crosses a chunk boundary and triggers terrain, buildings, caves, camp placement, colliders, and NavMesh rebuilds on the same frame [1][10]. Separating **background generation** from **time-sliced main-thread activation** guarantees flat frame pacing regardless of travel speed [1][2].

### Per-Generator Cost & Thread Allocation Budget

| Procedural Subsystem | Worker Thread Budget (Burst) | Main-Thread Commit Cap | Frequency / Trigger | Zero-Hitch Strategy |
|---|---:|---:|---|---|
| **Surface Chunk (`64×64 m` Matrix + Height)** | `~0.45 ms` / chunk | `<= 0.20 ms` / frame | Crossing `64 m` border (`1–3` chunks queued) | Burst `NativeArray` heightmap + `MeshDataArray` upload (`DontValidateIndices`) [2][3]. |
| **CGA Buildings & Interior Mapping (`14 §1–3`)** | `~0.35 ms` / block | `<= 0.15 ms` / frame | `CityLot` enters `320 m` ring | Emit packed `float4x4` instance transforms into `BatchRendererGroup`; `80%` fake interiors [6][11]. |
| **3D Voxel Caves (`32³` Marching Cubes, `15 §2`)** | `~1.10 ms` / chunk | `<= 0.25 ms` / frame | Within `96 m` of `HasEntrance` only | Off-thread Burst mesher + `Physics.BakeMesh` job; `0` work on pure surface traversal [4][5]. |
| **Poisson Camps & MST+A* Roads (`16 §1–3`)** | `~0.85 ms` / sector | `<= 0.15 ms` / frame | Entering new `512×512 m` macro sector | Pre-computed per macro sector on worker thread `200 m` before player arrival [1][10]. |
| **Incremental NavMesh & Collider Activation** | `~1.40 ms` (Async C++) | `<= 0.40 ms` / frame | Dirty `32×32 m` tiles around active camps | `NavMeshBuilder.UpdateNavMeshDataAsync` + primitive box compounds for buildings [4][5]. |
| **Total Combined PCG Main-Thread Cap** | *Parallel across `4–8` cores* | **`<= 1.15 ms` / frame** | Every frame during sprint/flight | Hard `Stopwatch` bailout defers remaining queue items to `frame + 1` [1][2]. |

### The 5-Stage Chunk State Machine
1. **`0. Queued` (Priority Queue):** Score pending chunks by `distanceSq - dot(toChunk, playerVelocity) * 18.0f` so chunks directly ahead of a sprinting or flying player always jump to the front of the queue; cancel queued chunks that fall outside the unload hysteresis ring (`> 192 m`).
2. **`1. BurstMath` (Worker Threads):** Schedule `IJobFor` Burst jobs for noise fields, `SurfaceCell` bitpacking, CGA grammar splits, and Marching Cubes vertex emission into pre-allocated `NativeList` scratch buffers [1][3].
3. **`2. AsyncBake` (Worker Threads):** Chain `Physics.BakeMesh(meshId, convex: false)` inside `IJobParallelFor` directly after mesh generation so PhysX BVH acceleration trees finish off-thread [4].
4. **`3. TimeSlicedCommit` (Main Thread, `<= 1.2 ms`):** Pop at most `1` completed chunk per frame, call `Mesh.ApplyAndDisposeWritableMeshData`, assign pre-baked `MeshCollider.sharedMesh`, register instance transforms with `BatchRendererGroup`, and kick off `UpdateNavMeshDataAsync` for active camp tiles [2][5].
5. **`4. Active → Recycled` (Ring-Buffer Reclaim):** When a chunk exits the outer hysteresis radius (`+32 m` buffer beyond load radius to stop border thrashing), detach its `BRG` batch handle, clear its `MeshCollider`, and return its slot to the ring buffer with **zero heap deallocation** [10].

---

## 2. Zero-Allocation Memory Architecture: Toroidal Ring Buffers & `MeshDataArray`

### Principles
In an infinite world, **memory stability over a 2-hour session** matters as much as raw FPS. Creating a fresh `new Mesh()` or `GameObject` per chunk leaks native Unity objects unless explicitly destroyed, while calling `Resources.UnloadUnusedAssets()` triggers `150–400 ms` world freezes [10].

### Concrete Memory & Zero-GC Rules
1. **Toroidal Ring-Buffer Chunk Grids:**
   - Allocate a fixed `9×9` (`81` slots) pool of surface chunk containers (`64×64 m` each = `576×576 m` active window) and a fixed `48`-slot pool of `32³` subterranean cave meshers on realm initialization.
   - Map any infinite integer chunk coordinate `(cx, cz)` directly to slot `((cx % 9) + 9) % 9 + (((cz % 9) + 9) % 9) * 9`. When the player moves `+1` chunk east, only the `9` trailing western slots are overwritten with the `9` new eastern coordinates — **constant `O(1)` memory footprint forever** [10].
2. **Zero-GC Burst Mesh Uploads (`Mesh.AllocateWritableMeshData`):**
   - Pass `Mesh.MeshDataArray` into Burst jobs so worker threads write interleaved `VertexAttributeDescriptor` structs (`Position float3`, `Normal float3`, `UV0 float2` — `32` bytes/vertex) and `uint16` indices directly into native memory [2][3].
   - Apply with `MeshUpdateFlags.DontValidateIndices | MeshUpdateFlags.DontRecalculateBounds | MeshUpdateFlags.DontNotifyMeshUsers` (supplying exact analytical AABB bounds from the Burst job), cutting main-thread upload cost by **`65–75%`** [2].
3. **Persistent Scratch Buffers & Addressables Ref-Counting:**
   - Pre-allocate `Allocator.Persistent` worker scratchpads (`NativeArray<float>` density grids, `NativeList<Matrix4x4>` prop matrices) once per worker lane (`max 4` concurrent chunk jobs) instead of allocating/freeing `TempJob` arrays every frame [1][3].
   - Track every Addressables realm biome pack (`RealmThemeSO`, `13 §2`) with strict 1:1 `AsyncOperationHandle` release on realm exit so transitioning between 16 Infinite Flow worlds never creeps VRAM upward [10].

---

## 3. Time-Sliced Physics, Incremental NavMesh & Shader PSO Pre-Warming

### Principles
Even with zero-GC mesh streaming, three Unity subsystems will silently spike frame time to `25–150 ms` if left at default settings: synchronous `MeshCollider` cooking, whole-scene `NavMeshSurface.BuildNavMesh()`, and lazy DirectX 12 / Vulkan Pipeline State Object (PSO) compilation [4][5][12].

### Concrete Anti-Stutter Techniques
1. **Compound Primitives First, Off-Thread `Physics.BakeMesh` Second:**
   - For all CGA building facades, Orc palisades, and modular dungeon rooms (`14 §1`, `16 §2`), assemble colliders from `<= 6` analytical `BoxCollider` primitives (`0 ms` cook time, `8–10×` faster PhysX broadphase) [4].
   - Reserve `MeshCollider` strictly for displaced terrain patches and Marching Cubes caves (`15 §2`), always pre-cooked on worker threads via `Physics.BakeMesh` before `sharedMesh` assignment [4].
2. **Incremental `32×32 m` Async NavMesh Tiles:**
   - Never call `NavMeshSurface.BuildNavMesh()` at runtime in an infinite world. Partition walkable terrain and enterable ground floors into `32×32 m` `NavMeshBuildSettings` tile bounds and update only newly streamed tiles via **`NavMeshBuilder.UpdateNavMeshDataAsync`** [5].
   - Restrict runtime NavMesh baking to `<= 1` tile in flight at a time and prioritize tiles overlapping active Main God quest sites (*Orc Village*, *Goblin Den*, *Syndicate Market*) so AI squads navigate immediately on sight while distant wilderness skips NavMesh entirely [5].
3. **Eliminating First-Sight Shader Stutters (`GraphicsStateCollection`):**
   - Unity 6 replaces legacy `ShaderVariantCollection` guessing with **`GraphicsStateCollection`** tracing (`WarmUpProgressively`) [12].
   - Record PSO traces across all 5 Era trim sheets, `URP_InteriorMapping.shader`, `URP_CaveTriplanar.shader`, and water/VFX shaders in CI, and warm `16` PSOs per frame during the Main God Hub portal transition so entering a brand-new Infinite Flow world produces **`0` shader compilation hitches** [12].

---

## 4. Concentric 4-Ring Horizon LODs, Clipmaps & Hierarchical Culling

### Principles
An infinite world must look expansive to the horizon (`>= 2 km` sightlines for landmark readability, `01 §1`) without paying close-range triangle, shadow, or draw-call costs beyond `128 m` [6][7][11].

### The 4-Ring Spatial LOD & Culling Hierarchy

| Ring & Distance | Terrain Representation | Buildings & Camps | Caves & Subterranean | Shadows & Culling |
|---|---|---|---|---|
| **Ring 0: Gameplay (`0 – 128 m`)** | Full `1 m` grid + `smoothstep` camp pads + road splines | Full CGA facades + `15–20%` enterable Squarified interiors (`14 §2`) | Streamed `32³` Marching Cubes (`<= 96 m` from portal) | 3-cascade shadows (`<= 90 m`) + Hi-Z GPU Occlusion Culling [6][7]. |
| **Ring 1: Mid-Field (`128 – 320 m`)** | `4 m` stride simplified mesh (`16×` fewer tris) | CGA shells + `URP_InteriorMapping` cubemap quads (`0` interior geometry) | **Culled & Unloaded** (`0` CPU/GPU cost) | Distance shadow fade + GPU Resident Drawer (`BRG`) instancing [6][11]. |
| **Ring 2: Macro Horizon (`320 – 900 m`)** | GPU **Geometry Clipmap** (`8–16 m` rings, `1` instanced grid) | Merged **Camp HLODs** & **Block Octahedral Impostors** (`1` draw call/cluster) | N/A | Baked AO + height fog only (`0` real-time shadow casters) [7][11]. |
| **Ring 3: Vista Skirt (`900 – 2,400 m`)** | Outer Clipmap ring (`32 m` stride, `64×64` verts) | Landmark silhouettes only (Megaspire tops, Sword Peaks, World Boss Citadels) | N/A | Aerial perspective atmospheric scattering (`0` physics/AI) [11]. |

### Critical Culling Multipliers
- **GPU Resident Drawer (`BRG`) + Hi-Z GPU Occlusion Culling:** Enable both in `Zenda_URP_Asset` so dense city blocks (`14`) and winding cave tunnels (`15`) automatically cull occluded props directly on the GPU using the previous frame's hierarchical depth pyramid (`35–60%` overdraw reduction at `< 0.1 ms` CPU) [6][7].
- **3-Floor Sliding Tower Window (`14 §4`):** Inside infinite skyscrapers (*Neon Kowloon Megaspire*, *Rule-Horror Tower*), keep only floors `k-1`, `k`, and `k+1` instantiated in 3D while exterior windows render via `URP_InteriorMapping.shader`.
- **Dynamic Resolution Scaling (DRS) Safety Net:** Enable URP **STP (Spatial-Temporal Post-Processing)** / FSR2 dynamic render scale (`0.75–1.0×`) driven by a 5-frame rolling GPU timer (`FrameTimingManager`) so heavy Blood Moon combat + weather bursts stay locked at `60/120 FPS` with invisible resolution scaling [10].

---

## 5. Infinite-Distance Precision: Floating-Origin Rebasing & Predictive Prefetching

### Principles
Standard `float32` world coordinates hold `24` bits of significand precision. Past `4,096 m` from origin, step error exceeds `0.25–0.5 mm`, causing **shimmering gun sights, shadow-map swimming, particle jitter, and PhysX contact tunneling** [8][9].

### Concrete Floating-Origin & Prefetch Design
1. **Canonical Sector + Local Coordinates (`SectorPos`):**
   - Represent every persistent world coordinate (seed noise queries, POI positions, NGO network positions) as `struct SectorPos { public int2 Sector; public float3 Local; }` (`64 m` sector size), or `double3` on the dedicated server [8][9].
   - Pass exact `int2 Sector` offsets directly into stateless `xxHash32` and Burst simplex/cellular noise evaluators so procedural terrain and caves stay mathematically bit-identical at `100 km` from spawn [8].
2. **Sector-Aligned Client Origin Shift (`threshold = 2,048 m`):**
   - Whenever `math.abs(player.position.x) > 2048f || math.abs(player.position.z) > 2048f`, compute `shift = floor(player.position / 64f) * 64f` (exact chunk multiple so terrain grid texels and Triplanar world UVs never pop!) [8][9].
   - Shift root world containers, active `ParticleSystem` world particles, `TrailRenderer` histories, `BatchRendererGroup` instance matrices, and `Physics.SyncTransforms()` inside one `< 0.6 ms` pre-render callback, and accumulate `worldOriginOffset += shift` for NGO packet translation [8][9].
3. **Velocity-Aware Predictive Ring Bias:**
   - Shift the chunk loader's target center forward by `clamp(playerVelocity * 3.5f, 0f, 128f)`. A player sprinting or riding a mount at `25 m/s` pre-builds chunks `87.5 m` ahead of arrival instead of hitting unloaded borders.

---

## 6. Automated Traversal Soak Testing & Frame-Pacing Gates

Run an automated headless PlayMode soak test (`Tools/infinite_traversal_soak.cs`) flying a camera along a `6,000 m` spiral at `45 m/s` through `3` procedural cities, `4` faction camps, `2` subterranean cave entries, and `2` floating-origin shifts (`2,048 m` and `4,096 m`), failing CI if any metric breaches budget [10]:
- **Frame Pacing (`p99` / `p99.9`):** `p99 <= 8.33 ms` (120 FPS PC) / `<= 16.67 ms` (60 FPS mid-tier); **zero** single-frame spikes `> 20 ms`.
- **Main-Thread PCG Time:** `<= 1.2 ms/frame` max across all chunk uploads, collider swaps, and NavMesh slices.
- **Heap & Native Memory Slope:** `0 B/frame` steady-state managed GC allocations; `<= 2%` native RAM/VRAM drift over a 30-minute soak (proving ring-buffer pool recycling has zero leaks).
- **Floating-Origin Invariant:** `<= 0.05 mm` camera/viewmodel delta and `0` physics tunneling events across origin rebasing frames.

---

## 7. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/World/InfiniteChunkScheduler.cs` | Implement the 5-stage async PCG pipeline (`Queued → BurstMath → AsyncBake → TimeSlicedCommit <= 1.2 ms/frame → Recycled`) with velocity-biased prefetching and cancel-on-out-of-range guards. | **P0** |
| `Assets/_Project/Scripts/World/ToroidalChunkPool.cs` | Pre-allocate fixed toroidal ring buffers (`81` surface chunks, `48` cave chunks, `32` building containers) and zero-GC `Mesh.AllocateWritableMeshData` Burst uploads with `DontValidateIndices`. | **P0** |
| `Assets/_Project/Scripts/World/FloatingOriginRebaser.cs` | Enforce `2,048 m` threshold rebasing snapped to `64 m` chunk multiples with canonical `SectorPos` (`int2 + float3`) noise coordinates, `BRG` matrix shifts, and NGO origin-offset translation. | **P1** |
| `Assets/_Project/Scripts/World/AsyncNavMeshAndPsoWarmer.cs` | Add `32×32 m` incremental `NavMeshBuilder.UpdateNavMeshDataAsync` tile baking around active quest sites, `GraphicsStateCollection` PSO pre-warming, and CI `6,000 m` traversal soak tests. | **P1** |

---

## Glossary

- **Floating-Origin Rebasing:** Periodically translating the entire active scene back toward `(0,0,0)` in exact chunk-stride multiples so `float32` vertex, shadow, and physics precision never degrades at infinite distances [8][9].
- **Geometry Clipmap:** Nested, camera-centered terrain meshes that double vertex spacing at each concentric distance ring, rendering multi-kilometer vistas in a handful of instanced draw calls [11].
- **`GraphicsStateCollection` (Unity 6):** Explicit GPU Pipeline State Object (PSO) recorder and progressive pre-warmer that eliminates runtime DirectX 12 / Vulkan shader compilation hitches [12].
- **`Mesh.AllocateWritableMeshData`:** Burst-compatible Unity API enabling worker threads to populate native vertex/index buffers directly without managed array copies or GC pressure [2][3].
- **Time-Sliced Commit Budget:** A strict `Stopwatch` cap (`<= 1.2 ms/frame`) limiting how many background-generated meshes, colliders, and NavMesh tiles activate on the main thread during any single frame [1][2].
- **Toroidal Ring-Buffer Pool:** A fixed-size 2D/3D array of reusable chunk containers indexed by modulo coordinates (`((cx % N) + N) % N`) that streams infinite worlds in constant `O(1)` memory [10].

---

## Sources

[1] https://docs.unity3d.com/6000.0/Documentation/Manual/job-system-overview.html — Unity 6 C# Job System and Burst Compiler multi-threaded scheduling and zero-allocation `NativeContainer` documentation.
[2] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Mesh.AllocateWritableMeshData.html — Unity 6 `Mesh.AllocateWritableMeshData` and `MeshUpdateFlags` API reference for off-thread procedural mesh generation.
[3] https://docs.unity3d.com/Packages/com.unity.burst@1.8/manual/index.html — Unity Burst Compiler manual covering SIMD vectorization, `FloatMode.Deterministic`, and zero-GC native memory layouts.
[4] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Physics.BakeMesh.html — Unity 6 thread-safe `Physics.BakeMesh` job reference for eliminating main-thread `MeshCollider` BVH stalls.
[5] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/AI.NavMeshBuilder.UpdateNavMeshDataAsync.html — Unity 6 incremental runtime `NavMeshBuilder.UpdateNavMeshDataAsync` documentation for chunked open worlds.
[6] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-resident-drawer.html — Unity 6 URP GPU Resident Drawer (`BatchRendererGroup`) and instanced drawing guide for dense procedural environments.
[7] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-occlusion-culling.html — Unity 6 URP Hi-Z GPU Occlusion Culling documentation for automatic city and cave overdraw reduction.
[8] https://tomforsyth1000.github.io/blog.wiki.html#%5B%5BA%20matter%20of%20precision%5D%5D — Tom Forsyth's foundational analysis of IEEE-754 `float32` precision decay across large open worlds and sector-aligned coordinates.
[9] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/features/camera-relative-rendering.html — Unity 6 camera-relative rendering and floating-origin precision guidelines for unbounded worlds.
[10] https://docs.unity3d.com/6000.0/Documentation/Manual/performance-memory-overview.html — Unity 6 memory profiling, GC elimination, and Addressables lifecycle management for long-running streaming sessions.
[11] https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry — Asirvatham & Hoppe (*GPU Gems 2*), *Terrain Rendering Using GPU-Based Geometry Clipmaps* for constant-cost distant horizons.
[12] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Experimental.Rendering.GraphicsStateCollection.html — Unity 6 `GraphicsStateCollection` API documentation for progressive PSO tracing and zero-hitch shader pre-warming.

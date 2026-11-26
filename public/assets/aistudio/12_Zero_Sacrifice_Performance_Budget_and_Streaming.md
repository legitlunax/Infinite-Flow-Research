# Zero-Sacrifice Performance: VRAM, Draw Calls, Crowd Scaling & Zero-Hitch Streaming for Unity 6

Generating `226` AI-assisted 3D models (`140` TRELLIS.2 props/camps, `30` Tripo3D rigged creatures/guns, `56` trim-sheet shells) across procedural Infinite Flow realms will silently tank frame rate if dropped straight into Unity scenes. This research guide specifies the exact **Unity 6 (`6000.6.7f1`, `URP 17.6.0`, `glTFast 6.21.0`) performance budgets and engineering architecture** required to run quest-driven faction camps (*Orc Village*, *Goblin Den*, *Azure Wolf Cave*) and `60–120+` active enemies at a locked **120 FPS on desktop PC (`<= 8.33 ms`)** and **60 FPS on mid-tier hardware (`<= 16.67 ms`)** without sacrificing visual fidelity [1][2][3][7].

---

## Key Takeaways

- **VRAM Kills AI-Asset Worlds Before Triangles Do:** `140` raw TRELLIS.2 models with uncompressed `2048²` RGBA32 albedo/normal/metallic-roughness maps consume **`> 3.2 GB` of VRAM** before terrain or characters even load. Converting all static `.glb` assets with **Meshopt + KTX2 UASTC (`gltfpack -cc -tc`)**, sharing **`512 px/m` URP Trim Sheets**, and enabling **Unity 6 Texture Mipmap Streaming (`1,024–1,400 MB` budget)** slashes VRAM by **`72–82%`** with zero perceptible loss in motion [3][4][5][11].
- **Use GPU Resident Drawer + GPU Occlusion Culling + Camp HLODs to Hold `< 90` Draw Calls:** Enable **URP Forward+**, **GPU Resident Drawer (`Instanced Drawing`)**, and **Hi-Z GPU Occlusion Culling** so hills, Orc palisades, and cavern roofs discard occluded camp interiors entirely on the GPU [1][2]. Collapse distant faction camps (`> 110 m`) into a single **HLOD / Octahedral Impostor** proxy (`1` draw call per distant camp instead of `45` sub-props) [9][10].
- **Never Run `60 Hz` `Animator`s on `80` Enemies Simultaneously:** Split Tripo3D rigged creatures into **3 Animation LOD Tiers** — Band 0 (`0–28 m`, `<= 16` combat units, full GPU Skinning), Band 1 (`28–75 m`, `CullUpdateTransforms` + staggered `20–30 Hz` Animator ticking), and Band 2 (`75–180 m`, **Vertex Animation Textures (VAT)** instanced via `BatchRendererGroup`) so `100` patrolling Orcs cost **`< 0.4 ms` CPU** [6][7][8].
- **Eliminate Streaming Stutters with `IDeferAgent`, Off-Thread `Physics.BakeMesh`, and Pre-Warmed Pools:** Frame-budget runtime `glTFast` instantiation to **`<= 1.5 ms/frame`** via `TimeBudgetPerFrameDeferAgent`, move dynamic collider BVH builds off the main thread via **`Physics.BakeMesh` C# Jobs** (or primitive box compounds), and pre-warm `ObjectPool<T>` instances for zero runtime GC pauses [4][12][13].

---

## 1. Master Frame-Time & VRAM Budget Contract

### Principles
Performance cannot be "optimized later" once `200+` AI assets and procedural camp stampers land. Lock hard numerical budgets per subsystem and enforce them automatically in CI PlayMode soak tests before merging new realms or faction packs [1][14].

### Target Budgets (PC 120 FPS vs. Mid-Tier / Steam Deck 60 FPS)

| Subsystem / Metric | 120 FPS PC Target (`8.33 ms`) | 60 FPS Mid-Tier / Handheld (`16.67 ms`) | Hard Enforcement Mechanism |
|---|---:|---:|---|
| **CPU Gameplay + AI Director + NGO** | `<= 2.5 ms` | `<= 4.5 ms` | `3 Hz` staggered IAUS Utility AI (`09 §2`), `NonAlloc` physics, spatial AOI grid (`02 §3`). |
| **CPU Animation & Skinning** | `<= 1.2 ms` | `<= 2.2 ms` | GPU Skinning (`<= 4` weights), `Optimize Game Objects`, 3-tier Anim LOD + VAT crowds [6][7]. |
| **CPU Render Submission & Culling** | `<= 1.5 ms` | `<= 2.8 ms` | GPU Resident Drawer (`BRG`) + GPU Occlusion Culling (`<= 90` SetPass calls) [1][2]. |
| **CPU Async Streaming & Instantiation** | `<= 1.2 ms` | `<= 1.8 ms` | `glTFast` `TimeBudgetPerFrameDeferAgent` + `Physics.BakeMesh` worker jobs [4][12]. |
| **GPU Geometry, Forward+ & Shadows** | `<= 6.8 ms` | `<= 13.5 ms` | Downsampled SSAO, 3-cascade shadows (`<= 90 m`), `LOD0/1/2` + Camp HLODs (`> 110 m`) [1][9]. |
| **Total Resident VRAM** | `<= 1,800 MB` | `<= 1,200 MB` | KTX2 UASTC + Texture Mipmap Streaming (`streamingMipmapsMemoryBudget`) + Meshopt [3][5]. |
| **Steady-State Combat GC Allocation** | `0 B / frame` | `0 B / frame` | `ObjectPool<T>` for mobs/VFX/projectiles + Burst `NativeArray` chunks [13][14]. |

---

## 2. Eliminating AI-Mesh VRAM & Draw-Call Bloat

### Principles
The biggest trap when combining **TRELLIS.2** with open-world procedural generation is **unique-material proliferation**. Every distinct material breaks `BatchRendererGroup` batching and uploads a separate set of Albedo, Normal, and Metallic-Roughness maps into GPU memory [1][11].

### Concrete Techniques & Numbers
1. **KTX2 UASTC + Texture Mipmap Streaming (`72–82%` VRAM Savings):**
   - A raw `2048²` RGBA32 texture occupies `16 MB` (`21.3 MB` with mipmaps); 3 maps (`Albedo`, `Normal`, `ORM`) per unique model = `64 MB` per model!
   - Packing via `gltfpack -cc -tc` (BasisU/KTX2 UASTC → `BC7` on PC / `ASTC 6x6` on mobile) drops a `1024²` map to **`~1.0–1.3 MB`** (`~3.5 MB` total per prop) and compresses vertex/index buffers by **`65–85%`** via Meshopt [5][11].
   - Enable **`QualitySettings.streamingMipmapsActive = true`** with `streamingMipmapsMemoryBudget = 1024` (60 FPS tier) to `1400 MB` (120 FPS tier) and `streamingMipmapsMaxLevelReduction = 2`. Distant Orc Villages automatically drop to `256²` mips until the player closes within `45 m` [3].
2. **Texture Atlasing for Faction Camp Kits:**
   - Bake each faction camp kit's small props (*Orc Village* `9` pieces, *Goblin Den* `8` pieces, *Azure Wolf Cave* `5` pieces) onto **one shared `2048²` KTX2 PBR atlas per faction** in Blender during `Tools/process_trellis_asset.py`. That turns `22` separate camp materials into **3 materials total** (`1` per faction), allowing Unity 6's GPU Resident Drawer to render an entire 40-piece Orc Village in **`1–2` instanced draw calls** [1][11].
3. **GPU Resident Drawer (`BRG`) + GPU Occlusion Culling:**
   - Enable **URP Forward+**, **GPU Resident Drawer = `Instanced Drawing`**, and **GPU Occlusion Culling** in `Zenda_URP_Asset` [1][2].
   - Disable `Static Batching` (which duplicates vertex buffers in RAM and conflicts with GRD) and disable `LODGroup` Cross-Fade (`m_EnableLODCrossFade = false`) [1].
   - Inside enclosed **Goblin Dens** (`SubLayer0`) and forested valleys, Hi-Z GPU Occlusion Culling discards occluded terrain and surface camp props automatically using previous-frame depth buffers — cutting overdraw by **`35–60%`** with near-zero CPU cost [2].
4. **Camp HLODs & Octahedral Impostors (`> 110 m`):**
   - Beyond `110 m`, swap entire multi-piece faction camps (`Orc_Watchtower`, `Palisade_Wall`, `Chieftain_Longhouse`) and `Tree_AshPine_Hero` clusters to a single merged **HLOD mesh** or **Octahedral Impostor** billboard quad (`2` triangles, `1` shared impostor atlas) [9][10].
   - Keep dynamic shadow casters restricted to **`<= 75–90 m`**; distant HLODs receive baked AO + fog blending instead of real-time shadow maps.

---

## 3. Scaling Tripo3D Animated Crowds Without CPU Skinning Stalls

### Principles
Tripo3D's `Unity Humanoid` `.fbx` models are clean and animatable, but running full-rate Mecanim `Animator` graphs and CPU skinning on `80+` Orcs, Goblins, and Azure Wolves will exceed a `16.6 ms` frame on the CPU alone [6][7]. The solution is a strict **3-Tier Distance Animation Architecture** paired with **GPU Skinning** [6][7][8].

### Concrete 3-Tier Crowd Scaling Table

| Tier & Distance | Active Cap | Rendering & Skinning Tech | Animator Update & Culling | Est. CPU Cost (Total Tier) |
|---|---:|---|---|---:|
| **Band 0: Combat Active (`0 – 28 m`)** | `<= 16` units *(+ 1 Boss)* | `SkinnedMeshRenderer` + **GPU Skinning** (`<= 4` bone weights, `Optimize Game Objects`) | `60 Hz` full Animator + IK + `RightHandSocket` weapons (`AlwaysAnimate` only for Boss) | `~0.65 ms` |
| **Band 1: Mid-Ground (`28 – 75 m`)** | `<= 40` units | LOD1 mesh (`40%` tris, `<= 2` weights/vert) + GPU Skinning | **`CullUpdateTransforms`** + staggered **`20–30 Hz`** manual `Animator.Update(dt)` (split across 2–3 frame buckets) | `~0.45 ms` |
| **Band 2: Distant & Blood Moon Hordes (`75 – 180 m`)** | `50 – 200+` units | **Vertex Animation Textures (VAT)** (`MeshRenderer` + `BatchRendererGroup` GPU Instancing) | **Zero `Animator` component** — vertex shader samples baked Idle/Run/Attack clip frames by `timeOffset` | `~0.08 ms` |

### Key Implementation Details
- **Zero-Hitch Band 2 ↔ Band 1 Promotion:** Keep a lightweight pool of `24` active `SkinnedMeshRenderer` rigs. As a Band 2 VAT Orc crosses `< 70 m` toward the player, swap its VAT proxy to a pooled rigged Orc matched to the same normalized walk cycle phase — completely invisible at `70 m` distance [6][8].
- **Strip Unnecessary Humanoid Bones:** On Tripo3D `.fbx` imports (`Orc`, `Goblin`), strip finger/toe phalanges (`52` bones → `22` core bones) and enable **`Optimize Game Objects = true`**, exposing only `RightHandSocket`, `HeadHurtbox`, and `ChestVFX` transforms [14]. This cuts skeleton transform-hierarchy updates by **`~60%`** [14].
- **Bake VAT Atlases Once in Editor (`Tools/bake_vat_crowds.py`):** Bake `4` core loops (`Idle`, `PatrolWalk`, `ChargeRun`, `Death`) per mob archetype (`Orc_Grunt`, `Goblin_Scrapper`, `Azure_Wolf`) into compact `Half-Float (RGBAHalf)` position+normal VAT textures (`~1.5 MB` per archetype) [6][8].

---

## 4. Zero-Hitch Open-World Streaming, Colliders & Pooling

### Principles
Even if steady-state FPS is `120`, a single **`30 ms` frame spike** when crossing a chunk border or revealing an Orc Village feels like broken performance. Every hitch comes from one of four synchronous main-thread operations: disk I/O, `.glb` mesh upload, `MeshCollider` BVH baking, or `Instantiate()` GC spikes [4][12][13].

### Concrete Zero-Hitch Architecture
1. **Three-State `64×64 m` Sector Streaming Lifecycle:**
   - *Outer Ring (`180 m`):* Trigger `Addressables.LoadAssetAsync` for the upcoming sector's asset group (never `Resources.Load` or synchronous `SceneManager.LoadScene`).
   - *Pre-Warm Ring (`160 m`):* Instantiate pooled prefabs in a hidden/inactive warm state so KTX2 textures upload to VRAM and URP PSOs (Pipeline State Objects) warm up before entering view [12].
   - *Active Ring (`140 m` enter / `170 m` exit hysteresis):* Toggle sector active in **`< 0.2 ms`** [12].
2. **Frame-Budgeted `glTFast` `IDeferAgent`:**
   - When loading TRELLIS.2 `.glb` bundles via `glTFast 6.21.0`, pass a shared **`TimeBudgetPerFrameDeferAgent`** configured with `SetFrameBudget(0.15f)` (`~1.2–1.5 ms` per frame at 120 FPS) [4][5]. Heavy camp assemblies spread smoothly over `3–5` frames instead of freezing a single frame [4].
3. **Off-Thread `Physics.BakeMesh` Jobs & Primitive Compound Colliders:**
   - Never assign raw AI geometry to a `MeshCollider` on the main thread!
   - For modular buildings and camp props (`Orc_Palisade_Wall_4m`, `Goblin_MineSupport_Beam`), auto-generate **`<= 6` primitive `BoxCollider` / `CapsuleCollider` compounds** in `AIAssetPostprocessor` (`10×` faster broadphase + zero bake cost) [12].
   - For organic terrain caves (`AzureWolfCave` carved meshes), schedule **`Physics.BakeMesh(meshId, convex: false)`** inside an `IJobParallelFor` Burst/C# worker job across background threads, enabling the `MeshCollider` only after `jobHandle.IsCompleted` [12].
4. **Zero-GC Combat & Camp Pooling (`UnityEngine.Pool.ObjectPool<T>`):**
   - Pre-warm pools on realm load: `48` mob instances, `64` ballistic projectiles, `32` melee slash/impact VFX, `24` pooled 3D audio sources, and `16` loot satchel pickups [13].
   - Combine with `Physics.RaycastNonAlloc` / `SphereCastNonAlloc` and `Unity.Collections.NativeArray` chunk buffers so steady-state combat allocates **`0 B/frame`** [13][14].

---

## 5. Automated CI Performance Regression Gates

Run a headless `PlayMode` soak benchmark (`Tools/perf_soak_check.cs`) flying a scripted camera path through `1` Dry City + `3` active Faction Camps (`Orc Village`, `Goblin Den`, `Azure Wolf Cave`) + `80` active enemies (`16` Band 0 + `32` Band 1 + `32` Band 2 VAT) and fail CI if any threshold regresses:
- **`p99` Frame Time:** `<= 11.5 ms` (120 FPS target profile) / `<= 16.6 ms` (mid-tier profile)
- **Max Single-Frame Streaming Hitch:** `<= 4.0 ms` above rolling average (`0` spikes `> 20 ms`)
- **Total SetPass / Batches:** `<= 90` SetPass calls / `<= 350` batches
- **Resident Texture + Mesh VRAM:** `<= 1,600 MB`
- **Steady-State GC Alloc:** `== 0 B / frame` over a 60-second combat capture

---

## 6. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Zenda_URP_Asset.asset` & `QualitySettings.asset` | Enable Forward+, GPU Resident Drawer (`Instanced Drawing`), GPU Occlusion Culling, and **Texture Mipmap Streaming** (`1,024–1,400 MB` VRAM cap, `MaxLevelReduction = 2`). | **P0** |
| `Assets/_Project/Scripts/AI/CrowdAnimationLODController.cs` | Implement 3-tier crowd scaling (`0–28 m` GPU Skinning, `28–75 m` staggered `20–30 Hz` `CullUpdateTransforms`, `75–180 m` instanced **VAT** proxies) with bone stripping (`<= 22` bones, `Optimize Game Objects`). | **P1** |
| `Assets/_Project/Scripts/World/ZeroHitchSectorStreamer.cs` | Combine `64×64 m` 3-state Addressables streaming (`180/160/140 m` rings), `glTFast` `TimeBudgetPerFrameDeferAgent` (`<= 1.5 ms/frame`), and off-thread `Physics.BakeMesh` C# Jobs. | **P1** |
| `Tools/bake_faction_atlases_and_hlods.py` | Pack each faction camp kit into `1` shared `2048²` KTX2 PBR atlas, generate `> 110 m` camp HLOD / Octahedral Impostor proxies, and enforce CI soak gates (`p99 <= 11.5 ms`, `0 B` GC). | **P2** |

---

## Glossary

- **GPU Occlusion Culling (Hi-Z):** Unity 6 URP GPU pass that reads hierarchical depth buffers to discard hidden meshes entirely on the graphics card before vertex shading [2].
- **`IDeferAgent` (`TimeBudgetPerFrameDeferAgent`):** `glTFast` interface that interrupts heavy `.glb` parsing/instantiation after a strict millisecond cap per frame and resumes cleanly on subsequent frames [4][5].
- **Octahedral Impostor:** Multi-angle baked 2D quad shader proxy replacing distant 3D camp clusters or trees (`> 110 m`) with `2` triangles and accurate view-dependent parallax [9][10].
- **`Physics.BakeMesh` Job:** Unity C# Job System call that computes PhysX `MeshCollider` BVH collision trees on worker threads so chunk activation causes zero main-thread stutter [12].
- **Texture Mipmap Streaming:** Unity memory manager that loads only the mipmap resolution required by camera distance within a hard VRAM ceiling (`streamingMipmapsMemoryBudget`) [3].
- **Vertex Animation Texture (VAT):** Pre-baked texture encoding animated vertex positions/normals per frame so hundreds of distant mobs animate in the vertex shader via single-draw-call GPU instancing [6][8].

---

## Sources

[1] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-resident-drawer.html — Official Unity 6 URP GPU Resident Drawer (`BatchRendererGroup` instancing, Forward+, and `LODGroup` rules).
[2] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-occlusion-culling.html — Unity 6 URP GPU Occlusion Culling documentation detailing Hi-Z depth culling on the GPU.
[3] https://docs.unity3d.com/6000.0/Documentation/Manual/TextureStreaming.html — Unity 6 Mipmap Streaming System manual (`streamingMipmapsMemoryBudget`, `MaxLevelReduction`, and VRAM caps).
[4] https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.21/api/GLTFast.IDeferAgent.html — Official `glTFast` `IDeferAgent` and `TimeBudgetPerFrameDeferAgent` API documentation for stutter-free runtime `.glb` loading.
[5] https://github.com/zeux/meshoptimizer — `gltfpack` documentation for Meshopt vertex/index compression (`-cc`) and KTX2/BasisU GPU texture supercompression (`-tc`).
[6] https://docs.unity3d.com/6000.0/Documentation/Manual/ModelingOptimizedCharacters.html — Unity 6 official character optimization guide (`<= 4` skin weights, GPU skinning, `Optimize Game Objects`, and bone reduction).
[7] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/AnimatorCullingMode.html — Unity 6 `AnimatorCullingMode` (`CullUpdateTransforms`, `CullCompletely`) and manual staggered `Animator.Update` patterns.
[8] https://github.com/Unity-Technologies/EntityComponentSystemSamples — Unity GPU instanced crowd rendering and Vertex Animation Texture (VAT) reference patterns for Unity 6.
[9] https://shaderbits.com/blog/octahedral-impostors — Ryan Brucks' canonical technical breakdown of Octahedral Impostor baking and view-angle parallax shaders for open worlds.
[10] https://github.com/Unity-Technologies/AutoHLOD — Unity Hierarchical Level of Detail (HLOD) clustering architecture for distant modular structures and camps.
[11] https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.21/manual/index.html — Unity `glTFast 6.21` manual covering KTX2 UASTC / ASTC / BC7 direct GPU texture transcoding.
[12] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Physics.BakeMesh.html — Unity 6 `Physics.BakeMesh` thread-safe worker-job documentation for off-thread `MeshCollider` BVH generation.
[13] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Pool.ObjectPool_1.html — Unity 6 `UnityEngine.Pool.ObjectPool<T>` reference for zero-allocation combat and streaming pools.
[14] https://docs.unity3d.com/6000.0/Documentation/Manual/profiler-overview.html — Unity 6 Profiler, Frame Debugger, and automated PlayMode performance testing guidelines.

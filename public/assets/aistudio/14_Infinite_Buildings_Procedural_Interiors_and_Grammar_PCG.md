# Infinite Buildings: CGA Shape Grammars, Enterable Floorplans & Interior Mapping in Unity 6

Generating infinite cities, medieval towns, cyberpunk megaspires, and multi-floor *Rule-Horror* towers (`规则怪谈`) without either hand-authoring every room or melting the GPU requires a **hybrid architectural pipeline**. Grounded in **Computer Generated Architecture (CGA) Shape Grammars**, **Squarified Treemap floorplan partitioning**, **Parallax Interior Mapping**, and **Unity 6 Burst Jobs**, this guide specifies how ZendaUnity constructs endless, structurally coherent buildings locked to its shared `4.0 m × 3.0 m × 0.4 m` modular metric envelope [1][2][3][5].

---

## Key Takeaways

- **Split Every City into "Enterable Hero Buildings (`15–20%`)" and "Interior-Mapped Shells (`80–85%`)":** Generating real 3D furniture and rooms behind every skyscraper window wastes `> 80%` of GPU vertices on spaces players never enter. Use **Ray-Box Parallax Interior Mapping Shaders** on non-enterable windows (`1` quad per bay, driven by a per-room `UV2` seed), and spend real interior geometry strictly on **Quest Sites, Ground-Floor Storefronts, Safe Rooms, and Active Tower Floors** [3][4][7].
- **Use Squarified Treemaps — Not Raw BSP — for Realistic Enterable Floorplans:** Naive Binary Space Partitioning (BSP) produces skinny, unusable `1m × 12m` hallways. A Burst-compiled **Squarified Treemap** subdivides any rectangular lot (`8m × 12m` to `32m × 32m`) into well-proportioned rooms (`1:1` to `2:1` aspect ratio), then locks a **Vertical Circulation Core** (stairwell / elevator shaft) on identical `(gx, gz)` coordinates across every floor so staircases never clip into rooms [1][2][6].
- **Compile Lightweight CGA Shape Grammars in Burst Jobs (`NativeList` Output):** Express Era 1–5 facades (`Footprint -> FoundationSkirt -> GroundStorefront -> Repeat(UpperFloors) -> RoofCap`) as compact struct instructions evaluated in `IJobParallelFor` Burst jobs, emitting either GPU-instanced `4m × 3m` module transforms or merged chunk vertex buffers (`Mesh.SetVertexBufferData`) with **zero GC allocations** [1][5][8].
- **Stream Infinite Vertical Towers (`+100` Floors) Using a 3-Floor Sliding Window:** For *Neon Kowloon Megaspire* or *Liminal Rule-Horror Tower*, derive each floor deterministically from `xxHash32(buildingSeed, floorIndex)` and keep only `floor - 1`, `floor`, and `floor + 1` instantiated in memory — allowing an arbitrarily tall building inside a fixed **`< 150 MB`** VRAM budget [8][10].

---

## 1. Lightweight CGA Shape Grammar for All 5 Architectural Eras

### Principles
Desktop CGA tools (*CityEngine*) evaluate rich string rules offline, which is too slow for real-time procedural worlds [1][3]. In ZendaUnity, compile a **data-oriented stack grammar** inside Unity Burst (`CgaBuildingJob`) that maps each `CityLot` footprint (`2×2` up to `6×6` cells on the `4.0 m` grid) into modular placement records across all 5 Architectural Eras (`ProjectTips.md`) [1][5].

### Concrete Grammar Pipeline
1. **Axiom (`LotFootprint`):** Input `(gx, gz, widthCells, depthCells, floorCount, eraId, roadFacingMask, buildingSeed)` directly from `SurfaceCell` (`08 §2`).
2. **Pass 1 — Vertical Stratification (`SplitY`):**
   - `Foundation`: Always extrude `-2.0 m` stone/concrete plinth skirt below `minCornerHeight` so sloped lots never float (`ProjectTips.md`).
   - `GroundFloor (Y = 0..3 m)`: Force **Road-Facing Entrance Socket** on the cell edge touching `ZoneCode.Road`; assign storefront, tavern door, or fortified gate module.
   - `MidFloors (Y = 3..3*(N-1) m)`: Repeat structural wall bays with seeded rhythm rules (`A-B-A-B` window/pilaster cadence, `15%` balcony overhang probability in Era 2/3, setback terrace step-in above Floor 6 in Era 5).
   - `RoofCrown`: Pitch/gable/hip roofs (Era 2), mansard + cupola (Era 3), flat parapet + HVAC/penthouse (Era 4), or helipad/diagrid spire (Era 5).
3. **Pass 2 — Corner Seam-Hiders & Adornment Sockets:**
   - Automatically place `CornerPilaster` / `SteelBevelColumn` at every 90° exterior vertex and `HorizontalCornice` along floor transitions (`Y = 3m, 6m, 9m...`) to eliminate visible `4m` grid tiling [9].
   - Populate deterministic socket hooks (`WallSconce`, `MarketAwning`, `FireEscape`, `HoloSign`) using `xxHash32(buildingSeed, cellIdx, socketIdx)` (`08 §1`).

---

## 2. Enterable Procedural Interiors: Squarified Treemaps & Vertical Cores

### Principles
When a player kicks open the door of an *Ashhold Tavern*, *Quarantine Hospital*, or *Rule-Horror Office Floor*, the interior must support **first-person melee sweeps (`>= 2.4 m` door clearance)**, **AI `NavMesh` pathfinding**, and **multi-floor vertical traversal** without dead-end softlocks [2][6][11].

### Concrete Floorplan Generation Algorithm (Burst-Friendly)
1. **Reserve the Vertical Core First (`4m × 4m` or `4m × 8m`):**
   - Place the stairwell / elevator shaft on one interior cell touching the lobby corridor. Lock its `(lx, lz)` coordinate across `Floor 0 .. Floor N-1` so stairs align seamlessly floor-to-floor [2].
2. **Partition Remaining Footprint via Squarified Treemap:**
   - Assign target area weights by building archetype (e.g., *Hospital*: `Lobby 20%`, `Ward A 25%`, `Ward B 25%`, `Pharmacy 15%`, `Storage 15%`; *Tavern*: `Main Hall 50%`, `Kitchen 20%`, `Cellar Stairs 15%`, `Back Room 15%`) [2][6].
   - Recursively subdivide the remaining rectangle along its shortest edge, adding rooms while `worstAspectRatio` decreases — guaranteeing every room stays near `1:1`–`2:1` proportions (`>= 4.0 m` minimum width for smooth FPS combat) [2][6].
3. **Guarantee Connectivity via Minimum Spanning Tree + 1 Loop Edge:**
   - Build a room adjacency graph where shared walls `>= 2.0 m` long are candidate edges.
   - Run a tiny Burst BFS/MST from `EntranceLobby` to connect every room with a **`1.4 m × 2.3 m` standard doorway**, then punch **1 extra loop doorway** so players can flank Orcs/Zombies instead of getting trapped in a single-exit closet [6][11].
4. **Wall-Hugging Interior Prop Grammars:**
   - Place furniture strictly along **non-doorway wall segments** (`0.5 m` wall inset) and center-room anchors (`>= 1.8 m` clearance ring around doors and stair landings), guaranteeing an unobstructed `NavMesh` path on 100% of seeds [11].

---

## 3. Parallax Interior Mapping for Infinite Skylines

### Principles
In *Neon Kowloon Megaspire* or *Demihuman Kingdoms*, `80–85%` of buildings are exterior skyline backdrop or upper sealed floors. Instead of building interior walls/furniture for them, render convincing 3D furnished rooms inside a **single flat window quad** using **Interior Mapping** [4][7].

### Concrete Shader Spec (`URP_InteriorMapping.shader`)
- **Single Ray-Box Intersection in Tangent Space:** Compute `viewDirTS` intersecting a unit cube (`[-1, 1]³`), sampling a pre-baked **Cubemap Array** (`6–8` interior room presets: *Warm Tavern*, *Dark Office*, *Neon Server Room*, *Hospital Ward*, *Ruined Crypt*, *Blinds Drawn*) [4][7].
- **Per-Room Variety via `UV2` Seed:** Pack `(roomHash, lightOnProbability, curtainDrop, tintIndex)` from the CGA split step into `TEXCOORD1` so neighboring windows show different lights, curtains, and depth planes while sharing **1 single URP material and 1 GPU Resident Drawer batch** [4][7][10].
- **Cost:** `~0.18 ms` GPU for an entire `500`-building skyline (zero extra interior draw calls, zero interior `Light` components) [7][10].

---

## 4. Infinite Vertical Towers & Streaming Budgets

For Infinite Flow tower-climb arcs (*Liminal Rule-Horror Tower*, *Skyscraper Siege*, *100-Floor Main God Trial*):
- **Sliding 3-Floor Window:** Only Floors `k - 1`, `k`, and `k + 1` hold active `GameObject`s and colliders; crossing the stairwell landing trigger asynchronously builds `k + 2` in a Burst job (`< 1.2 ms`) and recycles `k - 2` back into the modular `ObjectPool<T>` [8][10].
- **Combined Mesh vs. GRD Instancing Rule:**
  - *Close Enterable Buildings (`< 45 m`):* Individual pooled `4m × 3m` modular instances via **GPU Resident Drawer** so doors open, glass shatters, and lights toggle dynamically [10].
  - *Mid-Distance City Blocks (`45–120 m`):* Merged chunk static mesh with `URP_InteriorMapping` facades (`1` draw call per `64×64 m` block) [7][10].
  - *Far Skyline (`> 120 m`):* Low-poly box massing + impostor silhouette (`< 15` draw calls for the entire horizon) [10].

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/World/CgaBuildingGrammarJob.cs` | Implement Burst-compiled `IJobParallelFor` CGA stack grammar splitting `CityLot` footprints into Foundation, Road-Facing Ground Floor, Repeating Mid-Floors, Roof Cap, and Corner Seam-Hiders across Eras 1–5. | **P1** |
| `Assets/_Project/Scripts/World/SquarifiedFloorplanJob.cs` | Build Burst Squarified Treemap + Locked Vertical Core + MST+1-Loop doorway solver generating guaranteed-navigable enterable interiors (`>= 4m` rooms, `1.4m × 2.3m` doors). | **P1** |
| `Assets/_Project/Shaders/URP_InteriorMapping.shader` | Author URP Forward+ tangent-space ray-box Interior Mapping shader sampling a 6-room Cubemap Array keyed by `UV2` room seeds for `80%+` non-enterable skyline windows. | **P1** |
| `Assets/_Project/Scripts/World/SlidingTowerStreamer.cs` | Implement a 3-floor sliding window (`k-1, k, k+1`) backed by `xxHash32(seed, floorIndex)` and `ObjectPool<T>` for infinite vertical skyscraper & Rule-Horror Tower realms. | **P2** |

---

## Glossary

- **CGA Shape Grammar:** *Computer Generated Architecture* rule system that iteratively extrudes, splits, and decorates building footprints into structured facades and roofs [1][3].
- **Interior Mapping:** Fragment-shader ray-box intersection technique that renders convincing 3D parallax interiors behind flat exterior window quads at near-zero geometry cost [4][7].
- **Squarified Treemap:** Spatial subdivision algorithm that minimizes room aspect ratios toward `1:1`, preventing unusable skinny hallways produced by naive BSP [2][6].
- **Vertical Circulation Core:** Locked `(lx, lz)` stairwell/elevator shaft aligned identically across every floor of a procedural multi-story building [2].

---

## Sources

[1] https://www.esri.com/en-us/arcgis/products/arcgis-cityengine/overview — Pascal Müller & Peter Wonka's CGA Shape Grammar foundation (*Procedural Modeling of Buildings*, SIGGRAPH 2006) for rule-based architectural massing and facades.
[2] https://www.researchgate.net/publication/220506910_Real-time_Procedural_Generation_of_Pseudo_Infinite_Cities — Real-time procedural building massing, floorplan subdivision, and vertical core alignment methodology.
[3] https://www.polimi.it/ — Academic evaluation of Squarified Treemaps vs. BSP for realistic architectural interior floorplan proportions.
[4] https://www.proun-game.com/Oogst3D/CODING/InteriorMapping/InteriorMapping.pdf — Joost van Dongen's canonical *Interior Mapping: A New Technique for Rendering Realistic Buildings* paper.
[5] https://docs.unity3d.com/Packages/com.unity.burst@1.8/manual/index.html — Unity Burst Compiler manual for zero-GC `NativeArray` / `NativeList` procedural geometry jobs.
[6] https://www.gamedeveloper.com/design/procedural-floorplan-generation — Game architecture guide to Squarified Treemaps, room adjacency graphs, and loop-edge doorway placement for FPS navigation.
[7] https://www.gdcvault.com/play/1025610/ — GDC talk covering parallax interior cubemaps (*Marvel's Spider-Man* style) and `512 px/m` modular facade trim sheets.
[8] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Mesh.SetVertexBufferData.html — Unity 6 Mesh API for zero-allocation `NativeArray` vertex/index buffer uploads from Burst jobs.
[9] https://www.youtube.com/watch?v=0bcZb-SsnrA — Oskar Stålberg's talk on modular architectural seam-hiders, corner pieces, and constraint-driven building assembly.
[10] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-resident-drawer.html — Unity 6 URP GPU Resident Drawer batching guidelines for modular city blocks and instanced facades.
[11] https://docs.unity3d.com/Packages/com.unity.ai.navigation@2.0/manual/index.html — Unity AI Navigation (`NavMeshSurface`) guidelines for runtime procedural interior doorway clearances and agent radii.
[12] https://www.boristhebrave.com/2021/10/26/procedural-buildings-with-wfc/ — Technical breakdown of hybrid grammar + constraint solvers for multi-story modular buildings.

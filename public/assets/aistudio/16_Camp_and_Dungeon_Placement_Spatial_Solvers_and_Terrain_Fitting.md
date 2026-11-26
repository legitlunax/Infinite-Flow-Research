# Camp & Dungeon Placement: Spatial Solvers, Terrain Fitting & Road Connectivity

Placing *Orc Villages*, *Goblin Dens*, *Azure Wolf Caves*, sunken shrines, and multi-layer underground dungeons across an infinite procedural world is where most PCG projects break — producing floating palisades, cliff-locked dungeon doors, overlapping camps, or dead-end roads. This guide defines the exact **6-stage spatial placement solver** for ZendaUnity, chaining **Stratified Poisson Disk Sampling**, **Terrain Slope/Flatness Predicates**, **Smoothstep Footprint Flattening**, **3D Subterranean Exclusion Volumes**, **Delaunay + MST (+15% Loop) Road Graphs**, and **Slope-Weighted A\* Road Carving** [1][2][3][5].

---

## Key Takeaways

- **Place Sites in Strict Dependency Order (Tier 1 Macro → Tier 2 Dungeons → Tier 3 Camps → Tier 4 Roads):** Never scatter everything in one random pass. Lock **City Plateaus & Sanctuary Spawn** first, then **Dungeon & Cave Entrances** (which require specific hillside/cliff slopes and subterranean `SubLayer0` clearance), then **Surface Faction Camps** (flat highland plateaus with `>= 40 s` travel pacing), and finally route **MST + A\* Roads** that physically connect to every camp's road-facing gate socket [1][2][4][6].
- **Use Stratified Poisson Disk Sampling with Site-Specific Exclusion Radii:** Guarantee organic 30–40 s POI pacing (`01 §1`) without clumping by running Bridson's fast Poisson Disk Sampling (`r_min = 120 m` for camps, `r_min = 240 m` for major dungeons, `r_min = 320 m` for World Boss lairs) filtered by **Biome, Elevation, and Distance-from-Spawn Difficulty Rings** [1][2][7].
- **Prevent Floating Camps AND Ugly Square Terraces via Radial Smoothstep Skirt Blending:** Flatten only the inner functional footprint (`R_inner`), blend back to natural heightmap slope across an outer ring (`R_outer = R_inner + 14–22 m`) using cubic `smoothstep`, and sink every architectural wall `2.0 m` via foundation skirts (`ProjectTips.md`) — eliminating floating palisades without creating artificial Minecraft-like square cliffs [3][8].
- **Validate Underground Dungeon Bounding Volumes Against Surface Water & Neighboring Caves:** Before stamping a `SubLayer0–2` dungeon beneath an entrance anchor `(gx, gz)`, reserve its 3D **Axis-Aligned Bounding Box (AABB)** in a spatial registry so two neighboring Goblin Dens never collide underground and dry crypts never accidentally intersect a `SunkenCity` underwater basin [5][9].

---

## 1. Stage 1: Difficulty-Ring Stratified Poisson Disk Sampling

### Principles
Pure uniform random coordinates (`(randX, randZ)`) clump camps awkwardly next to spawn or leave empty 600 m deserts. **Bridson's Poisson Disk Sampling** runs in $O(N)$ linear time and guarantees every candidate site maintains a strict minimum spacing $r$ while remaining visually organic [1][2].

### Concrete Spatial Pacing Rules (`4,096 × 4,096 m` Realm / `64 × 64` Chunk Sector)
1. **Concentric Difficulty Rings Around Sanctuary Spawn `(cx, cz)`:**
   - **Safe Zone (`0 – 90 m`):** Zero hostile camps or dungeon entrances; clear sightline toward the Realm's primary landmark ("weenie" — `01 §1`).
   - **Tier 1 Ring (`110 – 280 m` — D/C-Rank Branch Sites):** Place `2–3` early camps (*Goblin Outpost*, *Orc Patrol Camp*) within `35–45 s` sprint of spawn so players immediately discover Branch Quests.
   - **Tier 2 Ring (`280 – 520 m` — C/B-Rank Strongholds & Dungeons):** Place fortified *Orc Villages*, *Goblin Den* cave mouths, and *Sunken Shrines* (`r_min = 160 m` apart).
   - **Tier 3 Outer / Core Rift (`520 – 850 m` — B/A-Rank Apex Lairs):** Place *Azure Wolf Cave* / *Dragon Ridge* Boss Lairs (`r_min = 280 m` from spawn) with clear high-elevation sightline framing.
2. **Site-Type Terrain Predicates (Why Camps & Dungeons Need Opposite Slopes!):**

| Site Archetype | Target Elevation (`SeaLevel = 10 m`) | Max / Target Terrain Slope | Required Footprint (`R_inner / R_outer`) | Stratum & Water Constraint |
|---|---|---|---|---|
| **Orc Village (Surface Camp)** | `15 m – 42 m` (dry highlands) | **Flat (`<= 14°`)** across `28 m` radius | `R_inner = 20 m` / `R_outer = 38 m` | `HasSurface`, `>= 16 m` from river/sea |
| **Goblin Den (Hillside Cave Mouth)** | `14 m – 48 m` (foothills) | **Moderate Cliff (`18° – 38°`)** for natural cliff-mouth arch! | `R_inner = 8 m` entry apron / `SubLayer0` `-12 m` | `HasSurface + HasEntrance`, dry `SubLayer0` AABB |
| **Azure Wolf Cave (Boss Cavern)** | `24 m – 68 m` (highland ridge) | **Steep Ridge (`22° – 45°`)** facing valley sightline | `R_inner = 12 m` mouth / `28 m` SDF Boss Dome | `HasEntrance + ZoneCode.BossArena` |
| **Crypt / Ruin Dungeon Entrance** | `12 m – 36 m` (flat clearing) | **Flat (`<= 12°`)** for stair descent shaft | `R_inner = 10 m` / `SubLayer0–2` `-12 m .. -36 m` | `HasEntrance`, non-overlapping 3D dungeon AABB |
| **Sunken Shrine (Underwater POI)** | `-18 m` to `4 m` (`depth >= 6 m`) | **Gentle Seabed (`<= 18°`)** | `R_inner = 14 m` / `R_outer = 26 m` | `IsUnderwater`, spawns `BubbleColumnVent` trail |

---

## 2. Stage 2: Micro-Placement — Terrain Flattening, Cliff Carving & Orientation

### Concrete Techniques
1. **Surface Camp Radial Smoothstep Flattening (`Orc Village`):**
   - Sample the mean height `H_target` across `R_inner`.
   - For every terrain heightmap vertex at distance `d` from camp center:
     - If `d <= R_inner`: set `h = H_target` (guarantees zero floating palisade posts or crooked longhouses) [3].
     - If `R_inner < d < R_outer`: compute `t = smoothstep(R_inner, R_outer, d)` and blend `h = lerp(H_target, h_orig, t)` plus a tiny `0.3 m` Perlin rock-noise break-up along the outer skirt so the seam looks like natural eroded earth [3].
   - Clear `FoliageMask = 0` inside `R_inner + 4 m` and re-seed scorched grass/ash decals around the camp firepit (`10 §3`).
2. **Hillside Cave & Dungeon Portal Orientation (`Goblin Den`, `Azure Wolf Cave`):**
   - Compute the **downhill terrain gradient vector** `G = normalize(-float2(dh/dx, dh/dz))` at the selected hillside anchor `(gx, gz)`.
   - Align the cave mouth (`Goblin_CliffMouth_TimberFrame` or `Jagged_Cavern_Mouth`) to face **`+G` (pointing downhill out of the hillside)**! That guarantees players walk straight *into* the mountain rather than walking into a doorway buried backward inside solid rock [6][9].
   - Apply a small flattened **Entry Apron** (`8 m` radius immediately in front of `+G`) for guard totems, warning skulls, and road termination, and carve an analytical SDF tunnel capsule (`15 §1`) straight along `-G` descending into `SubLayer0` (`-12 m`).
3. **Subterranean 3D Dungeon Volume Reservation (`DungeonVolumeRegistry`):**
   - Before generating multi-room `SubLayer0–2` dungeons (`08 §2`), project each dungeon's maximum `(minX, minY, minZ) .. (maxX, maxY, maxZ)` bounds into a flat `NativeList<AABB>`.
   - Reject or rotate (`90° / 180° / 270°`) any candidate dungeon layout that intersects another dungeon's AABB, breaches `y > surfaceElevation - 5.0 m` (which would punch holes in surface roads above!), or clips into an unintended underwater basin [5][9].

---

## 3. Stage 3: Connecting Camps & Dungeons via Delaunay + MST + Weighted A\* Roads

### Principles
Isolated camps feel pasted onto a heightmap. Every major surface camp, city gate, and dungeon entrance apron should connect to the realm's road or trail hierarchy using **Delaunay Triangulation → Minimum Spanning Tree (MST) + `15%` Loop Edges → Slope-Weighted A\* Carving** [4][5].

### Exact Algorithm (`RoadNetworkSolverJob`)
1. **Build Sparse Candidate Graph (Delaunay Triangulation):** Connect Sanctuary Spawn, Dry City gates, Orc Villages, and Dungeon/Cave Entry Aprons via Delaunay triangulation (eliminates ugly crossing roads) [4].
2. **Extract Minimum Spanning Tree (Prim/Kruskal) + `15%` Shortest Loop Edges:**
   - MST guarantees 100% of camps and dungeon entrances are reachable on foot with minimum road mileage [4].
   - Re-inject `15%` of the shortest discarded Delaunay edges so the world forms natural tactical loops — allowing players to flank around an Orc Village blockade instead of being forced down a single corridor [4].
3. **Differentiate Road Tiers (Highway vs. Dirt Trail):**
   - *Primary Highway (`City <-> Spawn <-> Main Boss Apron`):* `10 m` wide cobblestone/packed stone, builds `RiverBridge` modules across water (`ZoneCode.Road`, `HasBridge`).
   - *Secondary Dirt Trail (`Highway <-> Orc Village / Goblin Den`):* `4 m` wide muddy wagon track with broken crates, skull signposts, and patrol waypoints — leading players diegetically without minimap clutter (`01 §4`) [4][10].
4. **Slope-Weighted A\* Cost Function (Burst Job):**
   - `stepCost(a -> b) = dist * (1.0 + 60.0 * pow(slopeDeg / 45.0, 2)) + riverBridgePenalty + campInteriorPenalty` [5].
   - Steep slopes (`> 26°`) incur exponential cost so trails wind organically around cliffs via switchbacks rather than climbing vertical walls.
   - **Road-Facing Gate Snap:** Terminate every branch trail directly onto the camp's nearest perimeter cell and rotate the camp's `Gate_TuskArch` / entrance socket to face the incoming A\* tangent vector (`facing ∈ {0, 1, 2, 3}`)!
5. **Roadbed Smoothing Pass:** Flatten a `4–10 m` spline corridor along the final A\* polyline with a `6 m` outer feather blend and set `FoliageMask = 0` so trees never sprout in the middle of roads [3][5].

---

## 4. Stage 4: Automated Solvability & Sightline QA Gate

Run a headless `100`-seed CI validator (`PlacementSolverTests.cs`) asserting zero placement failures before shipping any new realm or camp blueprint:
1. **Reachability (Burst BFS):** `100%` of stamped Camps, Dungeon Entrances, and Boss Arenas reachable from Sanctuary Spawn across walkable cells (`slope <= 34°` or `HasBridge` / `HasEntrance`).
2. **Zero Underground Collisions:** `0` overlapping `DungeonVolumeRegistry` AABBs and `>= 5.0 m` vertical earth cover between `SubLayer0` ceilings and surface roads.
3. **Zero Floating or Buried Sockets:** Every placed `Gate_TuskArch` and `CliffMouth_TimberFrame` has ground delta `<= 0.35 m` at its threshold and `>= 4.0 m` clear forward raycast along its facing vector.
4. **40-Second Pacing Check:** Median travel time between nearest neighboring POIs sits inside `28–48 s` at player sprint speed (`7.5 m/s` → `210–360 m`) [7][10].

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/World/StratifiedPoiPlacer.cs` | Implement Bridson's $O(N)$ Poisson Disk Sampling with Sanctuary difficulty rings (`90 / 280 / 520 / 850 m`) and opposite slope predicates for flat surface camps (`<= 14°`) vs. hillside cave mouths (`18°–45°`). | **P0** |
| `Assets/_Project/Scripts/World/TerrainFootprintFitter.cs` | Add radial cubic `smoothstep` terrain flattening (`R_inner` / `R_outer`), downhill gradient `-grad(h)` cave-mouth orientation, and 3D `DungeonVolumeRegistry` AABB overlap rejection. | **P1** |
| `Assets/_Project/Scripts/World/DelaunayMstRoadSolver.cs` | Build Burst Delaunay + MST (`+15%` loop edges) + Slope-Weighted A\* trail router connecting Sanctuary, Dry Cities, Orc Villages, and Dungeon Aprons with automatic gate-facing socket rotation. | **P1** |
| `Assets/_Project/Scripts/Tests/PlacementSolverTests.cs` | Add `100`-seed EditMode CI test asserting 100% BFS reachability, `0` underground dungeon AABB overlaps, `<= 0.35 m` threshold ground fit, and `28–48 s` POI spacing. | **P2** |

---

## Glossary

- **Bridson's Poisson Disk Sampling:** Fast $O(N)$ blue-noise point generator that enforces a strict minimum distance $r$ between every pair of placed camps or dungeons [1][2].
- **Delaunay Triangulation + MST:** Planar graph connecting nearby POIs without crossing edges, pruned to a Minimum Spanning Tree plus `15%` loop edges for organic exploration routes [4].
- **Downhill Gradient Orientation (`-∇h`):** Rotating a hillside cave or dungeon entrance along the negative heightmap gradient so the portal always faces cleanly out of the slope [6].
- **Radial Smoothstep Flattening:** Leveling a camp's inner footprint (`R_inner`) while smoothly blending back into natural terrain across an outer skirt ring (`R_outer`) to prevent square terrace scars [3].

---

## Sources

[1] https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph07-poissondisk.pdf — Robert Bridson's canonical SIGGRAPH 2007 paper *Fast Poisson Disk Sampling in Arbitrary Dimensions*.
[2] https://www.redblobgames.com/articles/noise/introduction.html — Amit Patel's guide to blue-noise / Poisson disk POI distribution and distance-field filtering for game maps.
[3] https://www.gdcvault.com/play/1025610/ — GDC environment engineering talk on radial terrain flattening, smoothstep heightmap blending skirts, and foundation sink depths.
[4] https://www.gamedeveloper.com/programming/procedural-dungeon-generation-algorithm — Canonical Delaunay Triangulation + Minimum Spanning Tree (`+15%` loop restoration) road and room graph methodology.
[5] https://www.redblobgames.com/pathfinding/a-star/introduction.html — Amit Patel's authoritative reference on terrain-weighted A* pathfinding with slope and obstacle cost functions.
[6] https://www.gdcvault.com/play/1027564/ — GDC open-world PCG talk covering slope-gradient cave mouth orientation, terrain footprint validation, and sightline framing.
[7] https://www.gdcvault.com/play/1024231/ — *Breath of the Wild* & open-world POI density talk establishing the 30–40 second travel pacing rule and concentric landmark rings.
[8] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/TerrainData.SetHeights.html — Unity 6 `TerrainData` heightmap modification and smoothing workflow for runtime/editor footprint fitting.
[9] https://www.boristhebrave.com/2020/04/13/wave-function-collapse-tips-and-tricks/ — Engineering guide to 3D bounding-volume reservation and subterranean connectivity guarantees for procedural dungeons.
[10] https://www.youtube.com/watch?v=TlLIOgWYvIY — GDC talk on *Skyrim* / *Fallout* radiant camp placement predicates, road-facing gates, and diegetic trail breadcrumbs.

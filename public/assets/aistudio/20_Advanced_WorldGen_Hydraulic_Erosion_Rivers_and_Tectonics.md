# Advanced World Generation: Tectonics, Hydraulic Erosion & River Hydrology

Pure multi-octave simplex noise (`08 §2`) produces recognizable "egg-carton" rolling hills that lack directional mountain chains, realistic drainage basins, scree slopes, and continuous downhill rivers. To make Infinite Flow realms feel like handcrafted continents (*Elden Ring*, *Breath of the Wild*, *Valheim*) while staying `100%` deterministic and streamable in Unity 6, ZendaUnity upgrades its macro terrain pipeline with **Tectonic Uplift Plates, Barnes' Priority-Flood Depression Filling, Hans Beyer's Particle Hydraulic Erosion, and Strahler River/Waterfall Carving** [1][2][3][5].

---

## Key Takeaways

- **Break "Perlin Egg-Carton" Symmetry with Voronoi Tectonic Plates & Continentalness Splines:** Partition each `4,096×4,096 m` realm into `12–18` deterministic Voronoi tectonic plates with assigned drift vectors (`float2 velocity`). Convergent boundaries raise jagged subduction mountain chains (`80–160 m`), divergent boundaries carve rift canyons, and piecewise-cubic **Continentalness Splines** guarantee flat coastal shelves and inland plateaus rather than uniform wavy terrain [4][5][8].
- **Solve Unbroken Downhill Rivers via Barnes' `O(N log N)` Priority-Flood Hydrology:** Raw noise heightmaps contain hundreds of closed inland pits where simulated rivers die prematurely. Running **Barnes' Priority-Flood depression-filling** (2014) inward from realm ocean borders guarantees a strict monotonic downhill path from every mountain cell to sea level — enabling true **Strahler-ordered river networks** (`Order 1` brooks → `Order 4` navigable rivers) and dramatic cliffside waterfalls [1][2][9].
- **Carve Organic Valleys & Ridges in `< 6 ms` Using Particle-Based Hydraulic & Thermal Erosion:** Run **Hans Beyer's droplet hydraulic erosion** (`60,000–100,000` seeded droplets in a Compute Shader or `[BurstCompile]` job across `512×512 m` macro sectors) paired with **Thermal Talus Slippage** (`> 42°` cliff scree deposition) to generate crisp dendritic gullies, eroded mountain ridges, and smooth alluvial floodplains ready for camp placement (`16 §1`) [3][6][7].
- **Feed Hydrology Directly into `SurfaceCell.WaterLevel` & Automatic Bridge Stamping:** Write carved river channel depths, flow velocity vectors (`float2 flowDir`), and floodplain wetness directly into the `16-byte SurfaceCell` matrix (`08 §2`), automatically spawning arched stone/timber bridges whenever a `DelaunayMstRoadSolver` highway (`16 §3`) crosses an `Order >= 2` river cell [5][10].

---

## 1. Macro Geology: Tectonic Plates & Continentalness Splines

### Principles
Players navigate large open worlds by **macro-geological silhouettes** — a distant volcanic spine, a river gorge slicing a plateau, or a sheltered coastal bay (`01 §1`). Generating macro elevation in two explicit passes (Tectonic Uplift + Spline Shaping) before adding micro-noise preserves dramatic negative space and flat buildable valleys [4][5][8].

### Concrete Macro Pipeline (`TectonicContinentJob`)
1. **Voronoi Plate Partitioning (`12–18` Plates per `4 km` Realm):**
   - Hash `16` deterministic plate centroids across the macro realm and assign each plate an `isOceanic` flag, base crust elevation, and normalized drift vector `v_i`.
   - At every macro heightmap vertex `(wx, wz)`, find the two nearest plates `(A, B)` (using `±48 m` domain-warped coordinates so fault lines curve naturally, `18 §1`) and compute boundary convergence `C = dot(v_A - v_B, normalize(pos_B - pos_A))` [4][8].
   - **Convergent (`C > 0.25`):** Add ridged multifractal mountain uplift (`+45` to `+130 m`) along the suture line (*Dragon Spine*, *Nine-Heavens Sword Peaks*).
   - **Divergent (`C < -0.25`):** Carve deep rift valleys or lava trenches (`-20` to `-45 m`) ideal for subterranean cave entrances (`15 §1`, `16 §1`).
2. **Piecewise-Cubic Continentalness & Peaks-and-Valleys (PV) Splines:**
   - Following *Minecraft 1.18+*'s multi-noise spline architecture [8], remap raw continental noise through designer-authored control curves (`AnimationCurve` baked into a `64`-sample Burst LUT) so `35%` of land forms playable lowland plateaus (`12–24 m` elevation for *Orc Villages* and *Dry Cities*), `25%` forms stepped highland terraces, and `15%` forms dramatic impassable peaks (`90–180 m`) [5][8].

---

## 2. Particle-Based Hydraulic & Thermal Erosion (Burst / Compute)

### Principles
Full shallow-water Navier-Stokes fluid simulation on a `2048²` grid is too slow for real-time world generation. **Hans Beyer's 2015 particle droplet model** (popularized in Unity by Sebastian Lague) achieves indistinguishable geological sharpness in milliseconds by simulating tens of thousands of independent rain droplets rolling downhill with inertia [3][6].

### Exact Droplet Parameters (`HydraulicErosionCompute.compute`)

| Parameter | Recommended Value | Geological Effect |
|---|---:|---|
| **Droplets per `512×512 m` Sector** | `65,000` (deterministic `xxHash32` spawns) | Carves visible dendritic ridges without erasing macro plateaus [3][6]. |
| **Inertia (`inertia`)** | `0.15 – 0.25` | Prevents single-pixel zigzagging; carves sweeping curved canyon bends [3]. |
| **Sediment Capacity (`capacityFactor`)** | `4.0 – 6.0` | Scales carrying power by `max(-deltaH, minSlope) * speed * water` [3][6]. |
| **Erosion / Deposition Rates** | `erode = 0.28`, `deposit = 0.25` | Balances deep alpine gullies with smooth, camp-ready alluvial deltas [6]. |
| **Erosion Brush Radius** | `3` cells (`Gaussian` kernel weights) | Eliminates razor-thin 1-texel trenches that break player movement & NavMesh [3][6]. |
| **Thermal Talus Angle (`talusAngle`)** | `42°` (`maxDeltaH = cellSize * 0.90`) | Transfers loose rock from overly steep cliffs into natural boulder scree slopes at cliff bases [7]. |

### Cross-Chunk Seam Determinism Rule
- Always compute erosion on **`512×512 m` macro sectors with a `32 m` overlap apron** (`576×576` working grid) and discard the outer `32 m` border on commit — preventing visible height seams where two adjacent macro sectors meet [5][6].

---

## 3. Priority-Flood Hydrology, Continuous Rivers & Waterfalls

### Principles
Fake painted river noise strips frequently run uphill or terminate randomly in dry hills. True computational hydrology requires only two fast algorithms executed once per `4,096×4,096 m` realm at `8 m` macro resolution (`512×512` grid = `262,144` cells, solving in **`< 14 ms`** inside Burst) [1][2][9].

### 4-Step Hydrology Solver (`HydrologyRiverSolverJob`)
1. **Barnes' Priority-Flood Depression Filling (`O(N log N)`):**
   - Seed a min-heap priority queue with all ocean/border cells (`elevation <= SeaLevel`).
   - Pop the lowest cell `c`, visit its `8` neighbors `n`, and whenever `n.h < c.h + epsilon` (`epsilon = 0.002 m`), raise `n.h = c.h + epsilon` (recording `c` as `n`'s downstream drainage parent) and push `n` [1][2].
   - Result: Every single inland pit is converted into a valid **Highland Lake** with an exact spillway exit to the sea, guaranteeing `100%` continuous downhill flow [1][2].
2. **D8 Flow Accumulation & Strahler Stream Ordering:**
   - Traverse cells in descending elevation order, accumulating `flowArea[parent] += flowArea[cell] + rainfall(cell)`.
   - Promote cells exceeding `flowArea >= 180` to **River Streams** and assign **Strahler Stream Orders** (`Order 1` mountain brook `4 m` wide → `Order 2` creek `8 m` → `Order 3` river `16 m` → `Order 4` major navigable waterway `28 m`) [2][9].
3. **Parabolic Riverbed Carving & Waterfall Detection:**
   - Smooth river centerline elevations with a monotonic downstream clamp (`h[i+1] <= h[i]`) and carve a parabolic channel cross-section (`depth = 1.8–6.0 m`, `bankFeather = 8 m`).
   - Whenever two consecutive river spine nodes drop more than `>= 4.5 m` across one `8 m` span, tag the cell `StratumFlags.HasWaterfall` and stamp a **Waterfall Ribbon Mesh + Plunge Pool Mist VFX** instead of a steep stretched water quad [5][10].
4. **Automatic Bridge & Ford Integration (`08 §2`, `16 §3`):**
   - Store the carved water surface height in `SurfaceCell.WaterLevel` and `FoliageMask = 0`.
   - When `DelaunayMstRoadSolver` (`16 §3`) crosses an `Order 1` brook (`depth < 0.7 m`), spawn a **Stone Stepping Ford**; when crossing `Order 2–4` rivers (`depth >= 0.7 m`), automatically stamp `Bridge_Span_4m` piers (`StratumFlags.HasBridge`) raised `+1.5 m` above `WaterLevel` [5][10].

---

## 4. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/World/TectonicContinentJob.cs` | Implement `12–18` Voronoi tectonic plates with drift convergence uplift and baked `64`-sample Continentalness / Peaks-and-Valleys spline LUTs. | **P1** |
| `Assets/_Project/Shaders/Compute/HydraulicErosion.compute` | Run Hans Beyer's deterministic droplet hydraulic erosion (`65,000` droplets/sector, `32 m` overlap apron) + `42°` thermal talus slippage in `< 6 ms`. | **P1** |
| `Assets/_Project/Scripts/World/HydrologyRiverSolverJob.cs` | Execute Barnes' `O(N log N)` Priority-Flood depression filling, D8 flow accumulation, Strahler stream width carving, waterfall tagging, and `SurfaceCell.WaterLevel` export. | **P1** |
| `Assets/_Project/Scripts/World/RiverMeshAndBridgeBuilder.cs` | Generate flow-mapped URP river ribbon meshes (`float2 flowDir` UVs), waterfall plunge-pool VFX, and automatic ford/bridge snapping where `DelaunayMstRoadSolver` crosses rivers. | **P2** |

---

## Glossary

- **Continentalness Spline:** Piecewise curve mapping macro noise values to realistic continental shelves, flat buildable lowlands, stepped plateaus, and alpine mountain peaks [8].
- **D8 Flow Accumulation:** Hydrological routing step directing each grid cell's drainage into the steepest of its `8` neighboring cells to measure upstream watershed area [2].
- **Hydraulic Erosion (Droplet Model):** Particle simulation rolling virtual water droplets downhill with inertia, eroding steep slopes and depositing alluvial sediment in flat valleys [3][6].
- **Priority-Flood Algorithm (Barnes 2014):** `O(N log N)` min-heap terrain pass filling closed inland depressions inward from map edges so every cell drains continuously to sea level [1][2].
- **Strahler Stream Order:** Hydrological hierarchy numbering headwater brooks as `Order 1` and incrementing order whenever two streams of equal order merge into a wider river [9].
- **Thermal Talus Slippage:** Terrain relaxation pass sliding material downhill wherever local slope exceeds a rock's angle of repose (`~42°`), forming natural cliff scree aprons [7].

---

## Sources

[1] https://arxiv.org/abs/1511.04463 — Richard Barnes, *Priority-Flood: An Optimal Depression-Filling and Watershed-Labeling Algorithm for Digital Elevation Models* (*Computers & Geosciences*, 2014).
[2] https://ragingnexus.com/creative-code-lab/experiments/algorithms-hydraulic-erosion/ — Practical breakdown chaining Barnes' Priority-Flood depression filling with particle-based hydraulic erosion.
[3] https://www.firespark.de/resources/downloads/implementation%20of%20a%20methode%20for%20hydraulic%20erosion.pdf — Hans Theobald Beyer (2015), *Implementation of a Method for Hydraulic Erosion* (canonical droplet inertia & brush erosion model).
[4] https://www.redblobgames.com/maps/mapgen4/ — Amit Patel (Red Blob Games), *Mapgen4* tectonic ridge/elevation architecture and watershed drainage visualization.
[5] https://gdcvault.com/play/1025480/Terrain-Rendering-in-Far-Cry — GDC open-world terrain production pipeline covering macro geology, erosion passes, and water/road integration.
[6] https://github.com/SebLague/Hydraulic-Erosion — Sebastian Lague's Unity Compute Shader & C# reference implementation of Hans Beyer's particle hydraulic erosion.
[7] https://dl.acm.org/doi/10.1145/74334.74337 — Musgrave, Kolb & Mace (SIGGRAPH 1989), *The Synthesis and Rendering of Eroded Fractal Terrains* (foundational thermal + hydraulic erosion).
[8] https://www.youtube.com/watch?v=CSa5O6knuwI — Henrik Kniberg (Mojang), technical walkthrough of *Minecraft 1.18* Continentalness, Erosion, and Peaks-and-Valleys spline shaping.
[9] https://en.wikipedia.org/wiki/Strahler_number — Mathematical specification of Strahler Stream Ordering for procedural river width and tributary branching.
[10] https://catlikecoding.com/unity/tutorials/flow/looking-through-water/ — Catlike Coding Unity URP flow-map river rendering, depth absorption, and waterfall foam techniques.

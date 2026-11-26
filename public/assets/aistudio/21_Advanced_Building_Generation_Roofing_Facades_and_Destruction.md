# Advanced Building Generation: Straight-Skeleton Roofs, Facade Depth, Furnishing & Modular Destruction

Document 14 established ZendaUnity's baseline CGA Shape Grammars, Squarified Treemap interiors, and Parallax Interior Mapping for skyline windows. However, real open-world cities and sect compounds (*Demihuman Kingdoms*, *Nine-Heavens Sword Sect*, *Quarantine Megacity*, *Backlund Eldritch Harbor*) quickly look artificial if every building is a flat-roofed box with empty rooms and static indestructible walls. This guide covers the **four advanced architectural PCG systems** that elevate procedural buildings to AAA craft: **Weighted Straight-Skeleton Roofs (including upturned Eastern *XieShan* eaves), Deep Multi-Layer Facade Grammars, Semantic Interior Furnishing, and Support-Graph Modular Destruction** [1][2][5][8].

---

## Key Takeaways

- **Generate Watertight Complex Roofs (`L`, `T`, `U`, Courtyard) via Weighted Straight Skeletons:** Naive box-extruded hip roofs fail on compound plots. Running an event-driven **Weighted Straight Skeleton** (Felkel & Obdrzálek / Kelly & Wonka) inside Burst computes exact ridge lines, valleys, dormers, and pitched overhangs for arbitrary polygons — and adding a quadratic upward eave flare curve produces authentic Xianxia *XieShan* (`歇山顶`) and pagoda roofs [1][2][3][10].
- **Replace Flat Sticker Walls with 3-Layer Recessed Facades & Sloped Plinth Grounding:** Flat tiled quads kill silhouette readability. Enforce a `3`-depth facade rule — **Structural Frame** (corner quoins, vertical pilasters, horizontal belt courses at `+0.15 m`), **Primary Wall Surface** (`0.0 m`), and **Recessed Apertures** (windows/doors inset `-0.22 m` with sills, lintels, and shutters) — plus automatic sloped-terrain foundation aprons (`-2 m` to `-6 m`) so buildings never hover on hills [3][4][5].
- **Populate Enterable Treemap Rooms via Semantic Wall/Center/Corner Anchors:** Transform bare Squarified Treemap rooms (`14 §2`) into combat-ready spaces (*Armory*, *Alchemy Hall*, *Hospital Ward*, *Server Vault*) using deterministic **Clearance-Ring Furnishing Rules** that snap large props (`Tables`, `Shelves`, `Pillars`) to non-door wall segments while reserving a strict `>= 1.4 m` central combat & NavMesh corridor [6][7].
- **Implement Lightweight Support-Graph Structural Destruction (`Intact → Cracked → Breached`):** Avoid expensive real-time Voronoi fracture physics in multiplayer. Give key modular wall bays, wooden barricades, and balconies `3` pre-authored LOD damage states driven by a **Valheim-style vertical structural support graph** (`0` load = Foundation, `1–5` hops = Unsupported collapse) so rocket/melee breaches feel visceral at `< 0.2 ms` CPU and sync cleanly over NGO [8][9].

---

## 1. Weighted Straight-Skeleton Roof Synthesis (Western, Gothic & Eastern *XieShan*)

### Principles
A roof silhouette defines `50%` of a building's era identity from `200 m` away. A **Straight Skeleton** shrinks every edge of a 2D footprint polygon inward at a constant (or per-edge weighted) speed, recording **Edge Events** (an edge shrinks to zero) and **Split Events** (a reflex vertex hits an opposite edge) to produce strictly planar, watertight roof faces for any `L`-, `T`-, `U`-, or courtyard footprint [1][2].

### Architectural Roof Archetypes Built on One Solver (`StraightSkeletonRoofJob`)

| Roof Style & Era | Straight-Skeleton Edge Weights & Profile | Used In Realms |
|---|---|---|
| **Hip & Dormer Roof (Era 2–3)** | Uniform pitch weight `w = 1.0` (`32°–38°` slope), `0.45 m` eave overhang, `20%` chance of gabled dormer inset on spans `>= 8 m` [2][3]. | *Demihuman Kingdoms*, *Backlund Harbor* |
| **Gable & Gambrel Roof (Era 2–3)** | Assign weight `w = 0.0` (vertical wall plane) to two opposite narrow end-edges while side edges pitch inward at `40°` [2]. | *Orc Frontier Timber Halls*, *Medieval Taverns* |
| **Mansard & Gothic Spire (Era 3)** | Two-tier sweep-plane extrusion (`Kelly & Wonka` 2011): lower segment `72°` slate skirt + upper `18°` flat deck with iron cresting [3]. | *Backlund Eldritch Harbor*, *Ghost Spirit Realm* |
| **Eastern *XieShan* / Pagoda Eaves (Xianxia)** | Start from weighted hip skeleton, clip upper ridge into gable end-caps (`歇山顶`), extend eaves `1.1 m`, and apply a **quadratic upward corner lift** `dy = 0.42 * pow(cornerDist, 2.0)` to outer eave vertices [10]. | *Nine-Heavens Sword Sect*, *Ghost Spirit Realm* |
| **Flat Parapet + Rooftop Clutter (Era 4–5)** | Zero-pitch deck bordered by a `1.1 m` parapet wall (`cover height` for FPS gunfights!) populated by deterministic rooftop pools (`AC_Chiller`, `WaterTank`, `NeonBillboard`, `Helipad`, `SniperSkylight`) [4][5]. | *Quarantine Megacity*, *Neon Kowloon Megaspire* |

---

## 2. Multi-Layer Facade Depth, Street Grounding & Visual Variety

### Principles
Procedural cities look "copy-pasted" when adjacent buildings share the same flat wall plane and uniform height. Adding **3-tier relief depth**, **parcel-variation curves**, and **street-level commercial ground floors** breaks repetition immediately while keeping `100%` of geometry on our `56` shared Era trim-sheet shells (`11 §2`, `14 §1`) [3][4][5].

### Concrete Facade & Grounding Rules
1. **3-Plane Relief Hierarchy (Zero Flat Quads):**
   - **Protrusion Layer (`+0.12 m` to `+0.35 m`):** Corner quoins, vertical structural pilasters every `4 m` bay, horizontal floor belt-courses hiding vertical tile seams, wrought-iron balconies, and hanging storefront signs/awnings (`+1.2 m` over sidewalks) [4][5].
   - **Core Wall Layer (`0.0 m`):** Trim-sheet masonry, timber-frame plaster, corrugated concrete, or brushed composite panels tinted per-parcel via `PerInstanceData` (`_TintColor`, `_WeatheringMask`, `_DirtHeight`).
   - **Recessed Aperture Layer (`-0.20 m` to `-0.28 m`):** Inset window frames (`URP_InteriorMapping.shader` for non-enterable bays, transparent shatterable panes for enterable rooms) plus deep-set entry doorways (`1.4 m × 2.3 m`) framed by threshold steps [4][5].
2. **Sloped-Terrain Plinth & Entrance Stair Adaptation:**
   - Sample all 4 footprint corners `(h00, h10, h01, h11)` against the terrain heightmap. Anchor ground floor elevation at `h_floor = max(h_roadSocket, avg(corners))` and extrude a heavy stone/concrete **Basement Skirt** down to `min(corners) - 2.0 m` — automatically inserting exterior `0.2 m`-riser entrance stairs whenever `h_floor - h_roadSocket > 0.25 m` [4][5].
3. **Rule-Driven Rooftop & Courtyard Micro-Clutter:**
   - Reserve `20%` of urban footprints as **interior courtyards or side alleys (`>= 3 m` wide)** so FPS/melee fights always have flanking loops instead of solid impenetrable city blocks (`01 §1`, `14 §2`).

---

## 3. Semantic Interior Furnishing & Combat Clearance Rules

### Principles
Once `SquarifiedFloorplanJob` (`14 §2`) partitions an enterable building into rooms (`Lobby`, `Hallway`, `Armory`, `AlchemyRoom`, `HospitalWard`, `ServerVault`, `Bedroom`), naive random prop scatter blocks doorways and breaks AI NavMesh. Use **Anchor-Slot Semantic Furnishing** [6][7].

### 3-Pass Furnishing Solver (`InteriorFurnishingJob`)
1. **Pass 1 — Door & Navigation Lane Carving:** Mark a `1.4 m`-radius semicircular clearance zone in front of every doorway and stair landing, plus a `1.4 m`-wide shortest-path corridor connecting all doors in each room as **`NoPropMask = 1`** [6][7].
2. **Pass 2 — Wall-Bound Functional Anchors:** Walk every unobstructed wall segment (`>= 2.0 m` long) and snap role-matched large furniture flush against the wall normal (`offset = depth / 2 + 0.05 m`):
   - *Armory / Guardhouse:* `WeaponRack`, `ArmorStand`, `AmmoCrate`
   - *Xianxia Alchemy Hall:* `BronzeCauldron` (centerpiece), `HerbCabinet`, `ScrollRack`, `IncenseBrazier`
   - *Quarantine Hospital Ward:* `MetalBedFrame`, `IV_Stand`, `BiohazardLocker`, `SupplyCart`
   - *Cyberpunk Server Vault:* `GlowingServerRack`, `CoolingDuct`, `TerminalDesk`
3. **Pass 3 — Centerpiece & Tactical Cover Props:** If a room's open interior rectangle exceeds `5×5 m`, place `1` hero centerpiece (`LongTable`, `Altar`, `ControlConsole`, `Pillars`) providing waist-high (`1.1 m`) FPS tactical cover without narrowing any walk lane below `1.2 m`, and spawn ceiling light fixtures on a `4×4 m` grid [6][7].

---

## 4. Lightweight Structural Destruction & Support-Graph Stability

### Principles
Full real-time physics fracture (*Teardown* / *Blast* voxel tearing) destroys multiplayer bandwidth and CPU budgets. Instead, ZendaUnity adopts a **Modular State-Swap + Vertical Support Graph** architecture (*Valheim* / *Fortnite* / *Rainbow Six* hybrid) for destructible cover, camp palisades, and breachable building walls [8][9].

### Concrete Multiplayer Destruction Pipeline
- **3 Pre-Authored Mesh States per Destructible Bay:** `State 0 (Intact)` → `State 1 (Cracked / Splintered at 50% HP)` → `State 2 (Breached Frame / Rubble Pile at 0% HP)` — swapping `BRG` instance mesh IDs in `O(1)` time plus spawning a client-only GPU debris particle burst (`0` networked physics shards!) [8][9].
- **Integer Support-Graph Propagation (`StructuralSupportSolver`):** Each structural piece holds a `byte supportValue` (`100` for Foundation pieces touching terrain). When a wall/pillar is breached (`State 2`), run a bounded local BFS (`max 16` hops) recalculating `support = max(neighborSupport - materialDecay)` (`Stone = 18`, `Timber = 24`, `Steel = 12`). Any roof or balcony dropping to `support == 0` collapses deterministically `0.35 s` later — syncing only `1` compact `uint32 cellIndex + byte state` bitmask over NGO (`02 §2`) [8][9].
- **Local NavMesh Obstacle Carve:** Toggle a `NavMeshObstacle (Carving = false → true)` or trigger a single `32×32 m` `UpdateNavMeshDataAsync` tile (`17 §3`) when a breach creates a new doorway so enemy squads immediately flank through blown-open walls!

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/World/StraightSkeletonRoofJob.cs` | Implement Burst Weighted Straight Skeleton roof generator supporting Hip, Gable, Mansard, Flat-Parapet, and curved upturned Eastern *XieShan* pagoda roofs on arbitrary `L`/`T`/`U` footprints. | **P1** |
| `Assets/_Project/Scripts/World/FacadeDepthAndPlinthBuilder.cs` | Upgrade `CgaBuildingGrammarJob` with 3-plane relief depth (`+0.15 m` pilasters/belt courses, `-0.22 m` recessed windows), sloped-terrain `-2 m` to `-6 m` plinth skirts, and auto entry stairs. | **P1** |
| `Assets/_Project/Scripts/World/InteriorFurnishingJob.cs` | Build 3-pass semantic room furnisher (`NoPropMask` door/corridor clearance `>= 1.4 m`, role-matched wall anchors, and waist-high combat cover centerpieces) for enterable Squarified Treemap rooms. | **P2** |
| `Assets/_Project/Scripts/World/ModularDestructionController.cs` | Implement 3-state (`Intact → Cracked → Breached`) `BRG` mesh swaps, bounded `16`-hop vertical support-graph collapse, client-only debris VFX, and compact NGO bitmask sync. | **P2** |

---

## Glossary

- **Belt Course / Quoin:** Horizontal masonry band or corner stone block protruding `+0.10–0.18 m` from a building wall to hide modular tile seams and break up flat silhouettes [4][5].
- **Clearance-Ring Furnishing:** Procedural interior placement rule that reserves mandatory doorway swing arcs and `>= 1.2–1.4 m` combat/NavMesh paths before snapping furniture to walls [6][7].
- **Straight Skeleton (Felkel & Obdrzálek 1998):** Event-driven polygon-shrinking graph composed purely of straight line segments, forming the mathematical ridges and valleys of a watertight roof [1][2].
- **Support-Graph Stability:** Lightweight structural-integrity graph assigning decaying stability values upward from ground foundations so destroyed load-bearing walls trigger believable local collapses without rigid-body physics overhead [8][9].
- **Weighted Straight Skeleton (Kelly & Wonka 2011):** Generalized roof/extrusion skeleton allowing different pitch angles, overhangs, vertical gables, and dormers per footprint edge [3].
- ***XieShan* Roof (`歇山顶`):** Traditional Chinese hip-and-gable roof featuring extended sweeping eaves and upturned corner ridges, iconic to Xianxia sect halls and pagodas [10].

---

## Sources

[1] https://en.wikipedia.org/wiki/Straight_skeleton — Formal geometric definition of straight skeletons, edge/split events, and hip-roof triangulation.
[2] https://www.scirp.org/reference/referencespapers?referenceid=1498761 — Petr Felkel & Štěpán Obdrzálek (SCCG 1998), *Straight Skeleton Implementation* (LAV event-driven algorithm).
[3] https://dl.acm.org/doi/10.1145/1944846.1944854 — Tom Kelly & Peter Wonka (ACM TOG / SIGGRAPH 2011), *Interactive Architectural Modeling with Procedural Extrusions* (weighted straight skeletons, dormers, overhangs).
[4] https://dl.acm.org/doi/10.1145/1141911.1141931 — Pascal Müller, Peter Wonka et al. (SIGGRAPH 2006), *Procedural Modeling of Buildings* (CGA Shape Grammar facade splits, recessed apertures, and ground alignment).
[5] https://gdcvault.com/play/1025558/Procedural-World-Generation-of-Far — GDC procedural architecture talk detailing multi-layer facade relief, sloped terrain plinths, and rooftop combat clutter.
[6] https://dl.acm.org/doi/10.1145/1964921.1964981 — Paul Merrell, Eric Schkufza, Zeyang Li, Maneesh Agrawala & Vladlen Koltun (SIGGRAPH 2011), *Interactive Furniture Layout Using Interior Design Guidelines* (wall alignment & clearance constraints).
[7] https://www.gdcvault.com/play/1026124/Building-Procedural-Interiors-for-Action — GDC level-design breakdown on semantic room furnishing with guaranteed FPS/AI movement lanes and tactical cover placement.
[8] https://gdcvault.com/play/1028836/Destruction-in-The-Finals — GDC / studio engineering insights on server-authoritative structural destruction, stress graphs, and low-bandwidth state sync.
[9] https://valheim.fandom.com/wiki/Building_stability — Practical game-design reference for hop-based structural support graphs (Foundation → Stone/Wood decay → unsupported collapse).
[10] https://dl.acm.org/doi/10.1145/1531326.1531390 — Yong et al. / SIGGRAPH & Eurographics procedural modeling studies on traditional Chinese *Dougong* brackets and curved *XieShan* roof geometry.

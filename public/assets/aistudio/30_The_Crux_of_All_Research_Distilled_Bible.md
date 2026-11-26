# The Crux of All Research (Distilled Solo-Dev Bible)

> **The 3-minute synthesis & cross-context deduplication of all 29 research guides (~8,400 lines).**  
> **Game Vision:** A single-player, low-visibility **First-Person Exploration & Hunt** game in Unity 6 (`URP 17`)—dense anti-vista forests, readable moonlit nights, directional predator eye-shine, heavy *God of War*-style first-person melee, and a proximity-fade Transparent Blue Cube edge. Every number below is the **canonical solo-dev truth** reconciled across overlapping docs (see [§7 Crisscross Matrix](#7-cross-context-overlap-conflict-crisscross) for every repeated topic & resolved conflict).

---

## 1. World, Biomes & Anti-Vista Crux
*(Distilled from [01](01_OpenWorld_Design.md), [16](16_Camp_and_Dungeon_Placement_Spatial_Solvers_and_Terrain_Fitting.md), [24](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md), [26](26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md), [27](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md))*

- **Start Finite (`512 × 512 m`):** Build one hand-sculpted Unity Terrain first—skip infinite chunk streaming, hydraulic erosion, and floating origin until one map feels unforgettable.
- **15–20% Mountains, 80% Huntable Ground:** Replace wall-to-wall ridges with 1–2 isolated mountain landmarks containing prefabricated caves (Unity **Terrain Paint Holes** + 4 snapped tunnel pieces)—never fake perimeter ring cliffs.
- **3-Layer Anti-Vista Occlusion:** Never let a mountaintop reveal camps or villages like a checklist.
  - **Ground Brush (`0–2 m`):** Ferns, logs, and rocks hide crouching prey, traps, and flanking hostiles.
  - **Staggered Trunks (`2–8 m`):** Dense tree spacing breaks straight ground sightlines past `25–40 m`.
  - **Interlocking Canopy (`8 m+`):** Overlapping treetops form an opaque roof from above, hiding trails and camps underneath.
- **Built-In Exponential Squared Fog (`~140 m` cutoff):** High peaks orient you to macro-geography (lake basin vs. forest belt) while fog swallows micro-tactics (tents, fires, patrols).
- **Pocketed POIs:** Tuck Hostile Camps into depressions/under trees (keep campfire smoke `<= 6 m` so it dissipates beneath `8 m+` leaves), cap Sentry Towers at `~6 m` (peeking over mid-brush, never above the canopy), and give Mountain Caves `2+` exits.
- **Transparent Blue Cube World Edge:** Encapsulate the map with 4 perimeter collider walls + a 6-node URP Shader Graph (`alpha = 0` past `30 m`, smooth translucent cyan-blue + subtle grid fade-in at `<= 25 m`). Inset all POIs `>= 50 m` inside the boundary so biomes run naturally to the edge.

| Map Type | Signature Lake | Traversal & Hazard Role | Fog & Canopy Identity |
|---|---|---|---|
| **Temperate Forest** *(Build First)* | **Water Lakes** | Swimmable shortcuts, noisy shallows, prey drinking spots | Misty slate-grey fog (`~140 m`), dense 3-layer canopy, tall ferns |
| **Volcanic / Ashlands** *(v1.1)* | **Lava Lakes** | Lethal area denial, narrow basalt bridges & choke points | Amber ash haze (`~130 m`), obsidian spires, deadwood thickets |
| **Glacial / Tundra** *(v1.1)* | **Ice Lakes** | Slippery footing, loud cracking ice that alerts prey | Pale cyan spindrift (`~140 m` / `80 m` gust), tight pine clusters |
| **Toxic / Mire** *(v1.1)* | **Slime Lakes** | Sticky sludge drag, jump disabled, corrosion & gas pockets | Sickly green miasma (`~115 m`), mangrove roots, giant mushrooms |
| **Flooded Bog / Basin** *(v1.1)* | **Mud Lakes** | Sinking silt drag (no sprint/dodge), loud squelching (`+20 m`), `2×` crisp tracking prints, driftwood islands | Overcast sepia-brown mist (`~130 m`), tall reeds, tangled willows, marsh wisps |
| **Blighted Marsh** *(v1.1)* | **Poison Swamps** | Shallow wadeable toxic bog building a Poison meter (herb cure), rotting boardwalks & cypress root islands | Low chartreuse-violet ground fog (`~105 m`), hanging moss curtains, deadwood canopy |

---

## 2. Night, Moonlight, Bioluminescence & Eye-Shine Crux
*(Distilled from [18](18_Dynamic_Biomes_Weather_Lighting_and_Procedural_Foliage.md), [24](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md), [25](25_Nocturnal_Gameplay_Loop_Stealth_Lighting_and_EyeShine_Detection.md), [27](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md))*

- **Readable Mesopic Night (`EV -1.2`):** Pitch-black nights stall exploration or force stealth-breaking torches. Replace black shadows with Unity's built-in **Trilight Ambient** (Sky `#1E2C42`, Equator `#162336`, Ground `#0E1622`) so terrain, trunks, and trails stay legible without a torch.
- **Directional Moonlight Silhouettes:** Set one cool moon directional light (`#8CB4E8`, intensity `0.5`) at `45°` elevation to carve crisp edge highlights along foliage, rock ledges, and moving creatures while casting deep shadow-lanes for stealth.
- **True-Dark Caves (`EV -4.0`):** Place a Box **Local URP Volume** (`4 m` blend distance, Post-Exposure `-4.0`) at every cave mouth so interiors drop to real darkness—giving torches, lanterns, and glow-fungi genuine tactical weight.
- **Diegetic Bioluminescence:** Emissive trail/cave mushrooms (with URP Bloom), faint marsh-gas wisps over mud lakes, violet-green poison swamp fungi, and looping firefly particle pockets for **MVP**; reactive firefly alarms, spore-pod tagging, and dim-on-step fungi stay **v1.1 optional** (`25 §1`).
- **Species-Coded Eye-Shine (`Tapetum Lucidum`):** Attach two tiny unlit emissive spheres to creature heads, enabled only at night when facing the player (`dot(headForward, toPlayer) > 0.70`) at `8–32 m` passive (`45 m` under flashlight):
  - **Pale Blue (`#38BDF8`):** Huntable Prey · **Emerald Green (`#4ADE80`):** Pack Wolves & Stalkers · **Amber / Red (`#FBBF24` / `#F87171`):** Apex & Cave Bosses · **None:** Humanoid Bandits (telegraphed by warm under-canopy campfires and voices).

---

## 3. Hunting, Stealth & Living Ecology Crux
*(Distilled from [09](09_AI_Director_Boss_Encounters_and_Squad_Behavior.md), [24](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md), [25](25_Nocturnal_Gameplay_Loop_Stealth_Lighting_and_EyeShine_Detection.md), [27](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md))*

- **Simple Visibility Score:** Track one float (`crouch + brush = 0.2`, `walk = 0.5`, `sprint = 1.0`, `torch/flashlight = +0.5`) checked against enemy sight cones and hearing radii—skip heavy 3-bone LightProbe SH samplers for solo MVP.
- **Compensate Low Sightlines with Tracking & Audio:**
  - **Ground Tracking:** Prey and predators drop pooled, fading footprint decals every `3 m` (`90 s` fade) plus local den tells (bones, claw marks, snapped brush).
  - **Directional Audio & Alarm Wildlife:** Camp chatter, fire crackle, and creature calls travel `~35–45 m` so players locate targets by ear; flushing birds and silencing insects warn of nearby movement (`24 §4`).
- **4-State Solo AI (`NavMeshAgent`):** `Patrol → Alert → Chase/Flee → Attack`. Keep a lightweight **`1–2` Attacker Token cap** (`09 §3`, `28 §3`) so melee packs circle menacingly instead of stunlocking you from off-screen.

---

## 4. God-of-War-Style First-Person Combat & Feel Crux
*(Distilled from [03](03_Shooter_Gunplay_and_Netcode.md), [04](04_Melee_Combat_Design.md), [06](06_Production_GameFeel_and_LiveOps.md), [28](28_First_Person_View_God_of_War_Camera_and_Combat_Feel.md))*

- **URP Dual-FOV Camera Stack (Zero Wall-Clipping):** Render the world on the Main Camera (`80°` FOV) and render hands/weapons on a `Viewmodel` Overlay Camera (`58°` FOV, `Near Clip 0.01 m`) so blades and axes feel massive and physical without ever clipping into trees or cave walls.
- **Weighted Camera & Spring Weapon Lag:** Add subtle figure-eight footstep bob (with a `100% / 50% / Off` comfort toggle) and `Quaternion.Slerp` weapon lag behind mouse look so every turn feels grounded rather than floaty.
- **The 4-Beat Heavy Impact Loop:**
  1. **Wind-Up (`120–220 ms`):** Pull the weapon off-axis with subtle `-1.5°` roll so players feel its mass.
  2. **Swept Hit:** Detect impacts with a forgiving `SphereCast` / capsule arc + `120 ms` input buffer + `+2.5°` swing FOV punch.
  3. **Local-Only Hitstop (`45–85 ms`):** Freeze **only** the weapon and hit enemy's `Animator.speed = 0` (never global `Time.timeScale` or mouse look) to sell meaty crunch.
  4. **Directional Impulse & Audio:** Fire a `CinemachineImpulseSource` directional kick + layered impact SFX.
- **First-Person Ambush Survival:** Pair a compact **Radial Threat Ring** around the reticle (`White = nearby`, `Yellow = windup`, `Red = rear attack`) with a **`0.18 s` Quick-180° turn** (`X` / `Down+Sprint`) so dense-forest ambushes feel thrilling and fair.
- **Signature Optional Upgrade (v1.1):** Add a Leviathan-style **Axe Throw & Bezier-Arc Recall** with a hand-catch camera kick once basic melee and bow feel great (`28 §2`, `29 T5.1`).

---

## 5. Solo Unity 6 Tech, Assets & Scope Rules
*(Distilled from [05](05_Unity6_Performance_and_Architecture.md), [11](11_AI_3D_Asset_Pipeline_TRELLIS2_vs_Tripo3D.md), [12](12_Zero_Sacrifice_Performance_Budget_and_Streaming.md), [22](22_Engineering_Best_Practices_PCG_Architecture_Testing_and_LiveOps.md), [27](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md), [29](29_Solo_Dev_Timeline_Todo_Tracker_and_Necessity_Audit.md))*

- **~28-Prefab Asset Discipline:** Route static props, camp pieces, trees, rocks, and melee weapons to **TRELLIS.2** (`.glb`); route rigged creatures and humanoids to **Tripo3D** (Quad + Auto-Rig `.fbx`). Reuse relentlessly with scale, rotation, and tint variation.
- **Built-In Unity 6 Speed Wins:** Turn on URP **Forward+**, **GPU Resident Drawer**, and **Texture Mipmap Streaming**. Object-pool footprints, projectiles, and hit VFX to keep combat GC-free.
- **Solo Execution Order:** Follow the 6-stage checklist in [Timeline & AI To-Do List](29_Solo_Dev_Timeline_Todo_Tracker_and_Necessity_Audit.md): `T0` Specs (Done) → `T1` 512m Forest + Fog + Blue Cube → `T2` GoW FPV + Night/Cave + Eye-Shine → `T3` Stealth + Footprints + 4 AI + POIs → `T4` Hitstop + Threat Ring + JSON Save + Playtest → `T5` Optional v1.1 Expansions.

---

## 6. One-Line Crux of the Archived Deep-Dives
*All 26 archived guides stay one click away under **Full Archive**, but here is the single golden rule from each area if you ever scale up:*

| Archived Area | Docs | The 1-Sentence Golden Rule to Remember |
|---|---|---|
| **Multiplayer / MMO** | `02`, `03`, `04` | Never trust client damage/loot—keep hit validation, economy, and saves server-authoritative if you add co-op later. |
| **Infinite Flow & Extraction** | `07`, `10`, `13` | Keep a safe home hub and risk only run-loot; drive replayability with small world-rule mutators rather than huge new maps. |
| **Procedural World & Caves** | `08`, `14`, `15`, `20`, `21` | Seed everything deterministically via hash (`xxHash32`, never `UnityEngine.Random`), and place camps on flat ground vs. caves on steep slopes. |
| **Loot, Builds & Xianxia** | `19`, `23` | Prefer horizontal tools/abilities over raw stat inflation, and hard-cap combined damage multipliers (`<= 1.60×`) to prevent broken builds. |
| **Scale Perf & Studio QA** | `12`, `17`, `22` | Time-slice heavy streaming work (`<= 1.2 ms/frame`), lock regression tests to fixed seeds, and write short ADRs for big pivots. |

---

## 7. Cross-Context Overlap & Conflict Crisscross
*Many topics were researched multiple times from different angles (World Design vs. Stealth vs. Biomes vs. Combat vs. Solo MVP). Use this crisscross table to see every overlap, reconcile minor number drifts, and know which single rule wins:*

| Repeated Topic | Docs Covering It (Different Contexts) | What Overlapped or Conflicted | Canonical Solo Rule (Use This!) |
|---|---|---|---|
| **Anti-Vista Sightlines vs. Open Vistas** | [01](01_OpenWorld_Design.md) · [24 §2](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md) · [26 §2–4](26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md) · [27 §1](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) | `01` pushed *BotW* open vistas (contradicts your game); `24` & `26` repeated the exact same 3-layer forest & fog rules (`<= 7.5 m` smoke vs. `27`'s `<= 6 m`, custom RenderGraph fog vs. built-in fog). | **Anti-Vista wins over `01`.** Use built-in **Exponential Squared Fog (`~140 m`)**, `25–40 m` trunk sightlines, `8 m+` canopy, `<= 6 m` smoke, and `6 m` watchtowers. |
| **Less-Dark Night & Pitch-Dark Caves** | [18 §3](18_Dynamic_Biomes_Weather_Lighting_and_Procedural_Foliage.md) · [24 §1](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md) · [25 §1](25_Nocturnal_Gameplay_Loop_Stealth_Lighting_and_EyeShine_Detection.md) · [26 §1](26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md) · [27 §1](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) | Repeated 5 times (APV scenarios vs. Purkinje LUTs vs. 4 biome tables vs. built-in Trilight); cave exposure drifted between `EV -5.0` (`24`/`25`) and `EV -4.0` (`27`/`29`). | Built-in **Trilight (`#1E2C42 / #162336 / #0E1622`)** + `45°` `#8CB4E8` moon (`0.5` intensity) + Box **Local Volume (`4 m` blend, `EV -4.0`)** at cave mouths. |
| **Creature Eye-Shine Colors & Angle** | [24 §1](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md) · [25 §2](25_Nocturnal_Gameplay_Loop_Stealth_Lighting_and_EyeShine_Detection.md) · [27 §1–2](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) · [29 §2](29_Solo_Dev_Timeline_Todo_Tracker_and_Necessity_Audit.md) | `25` wrote a full dual-mode HLSL shader + 4 species colors; `27` cut it to a 15-line script; gaze dot drifted (`0.72` vs. `0.70`) and boss color drifted (Amber vs. Red). | **15-line `EyeShine.cs` (`dot > 0.70`, `8–32 m` / `45 m` flashlight):** **Blue** = Prey, **Green** = Wolves, **Amber/Red** = Boss, **None** = Humanoids. |
| **Bioluminescence (Fungi & Fireflies)** | [24 §1,§4](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md) · [25 §1](25_Nocturnal_Gameplay_Loop_Stealth_Lighting_and_EyeShine_Detection.md) · [26 §1](26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md) · [27 §1](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) · [29 §2](29_Solo_Dev_Timeline_Todo_Tracker_and_Necessity_Audit.md) | `24`/`26` treated it as static landmarks; `25` added reactive firefly alarms, dim-on-step fungi, spore tagging & hooded bio-lantern; `27`/`29` split static vs. reactive. | **MVP:** Emissive mushrooms + URP Bloom + looping firefly particles. **v1.1 Optional (`T5.3`):** Reactive firefly alarms & spore-pod tagging. |
| **Stealth, Footprints & Pack AI** | [09 §1–3](09_AI_Director_Boss_Encounters_and_Squad_Behavior.md) · [24 §4](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md) · [25 §3](25_Nocturnal_Gameplay_Loop_Stealth_Lighting_and_EyeShine_Detection.md) · [27 §1](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) · [28 §3](28_First_Person_View_God_of_War_Camera_and_Combat_Feel.md) | Covered from AI Director (`09`), Ecology (`24`), Light-Probe Stealth (`25`), FPV Ambush (`28`), and Solo MVP (`27`); footprint lifetime drifted (`120 s` vs. `90 s`). | Single `visibility` float (`27`) + pooled `90 s` footprints every `3 m` + 4-state `NavMeshAgent` + keep **`1–2` Attacker Token cap** (`09`/`28`). |
| **Heavy Melee Hitstop & Camera Feel** | [04 §1–3](04_Melee_Combat_Design.md) · [06 §5,§8](06_Production_GameFeel_and_LiveOps.md) · [28 §1–4](28_First_Person_View_God_of_War_Camera_and_Combat_Feel.md) · [29 §2](29_Solo_Dev_Timeline_Todo_Tracker_and_Necessity_Audit.md) | `04` (networked melee), `06` (trauma shake & accessibility), and `28` (*God of War* FPV) all cover swept hits, local hitstop, camera impulses, and motion comfort. | Treat **[28](28_First_Person_View_God_of_War_Camera_and_Combat_Feel.md)** as the unified combat-feel spec: Dual-FOV stack, `45–85 ms` local animator hitstop, `CinemachineImpulseSource`, Threat Ring, Quick-180°. |
| **Caves, Mountains & Camp Placement** | [10 §2](10_Quest_Driven_WorldGen_Faction_Camps_and_MainGod_Missions.md) · [15 §1](15_Infinite_Caves_3D_Noise_Voxels_and_Subterranean_Biomes.md) · [16 §1–2](16_Camp_and_Dungeon_Placement_Spatial_Solvers_and_Terrain_Fitting.md) · [24 §3,§5](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md) · [27 §1](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) | `15` (voxel caves) and `16` (Poisson disk solvers) solve procedural infinite placement; `24` adds `15–20%` mountain cap & valley concealment; `27` makes it manual. | Keep `24`'s layout rules (`15–20%` mountains, valley camps, `2+` cave exits), built with **`27`'s Unity Terrain Holes + 4 cave prefabs + hand-placed camps**. |
| **World Boundary vs. Infinite Streaming** | [01 §4](01_OpenWorld_Design.md) · [17 §1–5](17_Performance_Optimization_Infinite_World_Generation.md) · [24 §6](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md) · [27 §1](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) | `01`/`17` assume infinite chunk streaming + `2,048 m` floating origin; `24`/`27` replace both with a finite map inside a Blue Cube (`55 m` vs. `50 m` POI inset). | **Finite `512 × 512 m` map** + **Transparent Blue Cube** (`alpha = 0` past `30 m`, **`50 m` POI inset**). Ignore chunk streaming & floating origin. |
| **3D Assets & Unity 6 Performance** | [05 §1–5](05_Unity6_Performance_and_Architecture.md) · [11 §1–4](11_AI_3D_Asset_Pipeline_TRELLIS2_vs_Tripo3D.md) · [12 §1–4](12_Zero_Sacrifice_Performance_Budget_and_Streaming.md) · [27 §2](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) | `11` lists `226` models (`125` M1); `27` slashes to `~28` core prefabs using the same tool split; `05`/`12` specify deep GPU streaming vs. `27`'s built-in checkboxes. | **`~28` prefabs** (**TRELLIS.2** static `.glb` + **Tripo3D** rigged `.fbx`) + turn on **Forward+**, **GPU Resident Drawer**, **Mipmap Streaming**, and basic object pooling. |
| **Multiplayer, Meta-Loop & Progression** | [02](02_MMORPG_Architecture_and_Design.md) · [07](07_InfiniteFlow_Progression_and_Extraction_Design.md) · [13](13_Infinite_Worlds_Multiverse_Catalog_and_Rule_Mutators.md) · [19](19_Procedural_Loot_Itemization_Bloodlines_and_Buildcrafting.md) · [23](23_Xianxia_Infinite_Flow_Cultivation_Realms_Sects_and_Tribulations.md) · [27 §1](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md) | Early brainstorms modeled an MMO multiverse/extraction economy; `27` & `29` pivoted to a grounded solo hunt loop. | **Single-player `JsonUtility` save + campfire upgrades** for v1.0; keep `<= 1.60×` damage-cap hygiene (`19`); defer co-op to v2.0. |

---

## Sources
1. Unity Technologies — *URP 17 Camera Stacking & Overlay Rendering (Unity 6)*: https://docs.unity3d.com/Packages/com.unity.render-pipelines.universal@17.0/manual/camera-stacking.html
2. Unity Technologies — *URP 17 Local & Global Volumes (Exposure & Fog)*: https://docs.unity3d.com/Packages/com.unity.render-pipelines.universal@17.0/manual/Volumes.html
3. Unity Technologies — *GPU Resident Drawer & Forward+ Performance in Unity 6*: https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-resident-drawer.html
4. GDC Vault — *God of War: Combat Design, Camera Intimacy & Hit-Feel*: https://www.gdcvault.com/search.php#&category=free&firstfocus=&keyword=god+of+war+combat+camera
5. GDC Vault — *The Art of Lighting & Stealth Readability in Nocturnal Worlds*: https://www.gdcvault.com/
6. Unity Technologies — *Cinemachine 3 Impulse & Procedural Camera Feedback*: https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineImpulse.html

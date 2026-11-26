# Solo Developer Simplification Playbook: Shipping the Exploration & Hunt MVP

The other 26 documents in this library describe AAA-scale engineering systems — custom RenderGraph passes, Burst Marching Cubes, Voronoi tectonics, MMORPG netcode, and 226-model asset pipelines. **If you are a single developer, building all of that will stop you from ever shipping.** This playbook strips the project down by **80%+ in engineering complexity** while keeping **100% of the core game feel**: dense low-visibility forests, less-dark moonlit nights, eye-shine stalking, hazard lakes, hidden camps & caves, and the transparent blue cube boundary [1][2].

---

## Key Takeaways

- **Ship Single-Player First (`Cut 70%` of Complexity Overnight):** Drop MMORPG architecture, dedicated servers, hitbox rewind, spatial AOI grids, and ACID economies for v1.0. Build a tight, atmospheric single-player exploration & hunt loop first (add 2–4 player Steam/Relay co-op *only* after single-player is fun) [1][2].
- **Use Built-In Unity 6 / URP Features Instead of Custom Rendering Pipelines:** Skip custom RenderGraph fog shaders, APV Lighting Scenarios, Purkinje LUT math, and GPU skinning/VAT crowds. Unity's built-in **Trilight Ambient**, **Directional Light**, **Exponential Squared Fog**, **Local Post-Processing Volumes**, and **NavMeshAgent** achieve 90% of the visual result in a single afternoon [3][4].
- **Build One `512×512 m` Biome Map First (Finite, Not Infinite):** Drop infinite world streaming, floating-origin rebasing, hydraulic erosion, and 3D voxel Marching Cubes. Hand-sculpt or noise-generate **one finite `512×512 m` Temperate Forest** with 1 Water Lake, 1 isolated Mountain with a **prefab-assembled cave**, 3 hidden camps, and 1 scaled Cube boundary — then swap textures/hazards later for Volcanic, Glacial, and Toxic maps [1][5].
- **Slash the Asset List from `226` Models Down to `~28` Core Prefabs:** You only need `2` trees, `2` bushes/ferns, `3` rocks, `4` modular cave tunnel pieces, `4` camp pieces, `2` weapons, `1` huntable prey, `1` pack predator, `1` camp guard, and `1` cave boss to make a complete, playable game [1][2].

---

## 1. The Ruthless Cut List: AAA Spec vs. Solo Dev Replacement

Use this table whenever you feel overwhelmed by the deeper reference docs — always pick the **Solo Dev Shortcut** unless a real playtest proves you need more [1][2].

| Game Pillar | Complex AAA Spec (Skip for Solo v1.0) | Simple Solo Dev Shortcut (Build This!) | Time Saved |
|---|---|---|---|
| **World & Biomes** | Infinite chunk streaming, floating origin, Voronoi tectonics, hydraulic erosion, 16 multiverse realms (`13`, `17`, `20`). | **1 finite `512×512 m` Unity `Terrain` per biome** (start with Forest only). Keep mountains to ~15–20% of the map by hand. Drop a flat plane + trigger box for the **Hazard Basin** (Water, Lava, Ice, Slime, **Mud Lake**, or **Poison Swamp**). | Months → **2 days** |
| **Less-Dark Night & Caves** | APV Lighting Scenarios, Purkinje shift LUTs, dynamic exposure curves (`24 §1`, `25 §1`). | **Built-in Environment Trilight** (`#1E2C42 / #162336 / #0E1622`) + **1 Directional Moon Light** (`45°`, `#8CB4E8`, intensity `0.5`) + URP Bloom. At cave mouths, place 1 **Local URP Volume** (`Blend Distance = 4 m`, Post-Exposure `-4.0`). | Weeks → **2 hours** |
| **Anti-Vista Fog & Forest** | Custom RenderGraph half-res height fog, GPU `RenderMeshIndirect` compute culling, CI 100-seed raycast tests (`18`, `26`). | Turn on **Unity's built-in Exponential Squared Fog** (tune density so camps disappear around `140 m`). Paint dense trees & waist-high ferns with **Unity's Terrain Tree/Detail Painter** (`LODGroup` on trees). Tuck camps in low dips, cap campfire smoke height to `5–6 m`, keep watchtowers shorter than trees. | Weeks → **1 day** |
| **Bioluminescence** | Reactive firefly AI, dimming fungi trails, spore-tagging status system (`25 §1`). | **Emissive material + URP Bloom** on cave/trail mushrooms, plus 1 looping Unity Particle System for fireflies near lakes and trails. Zero custom code needed! | Days → **1 hour** |
| **Eye-Shine Detection** | Dual-mode coaxial retroreflection HLSL shader + `OnSpotlighted` server sync (`25 §2`). | Place **2 tiny emissive spheres** (or eye-mask material) on creature heads. Run a **15-line `EyeShine.cs`** script: enable glow only when `Vector3.Dot(head.forward, dirToPlayer) > 0.7f` and distance is `8–32 m` (increase range to `45 m` if player flashlight is on). Green = wolf, Blue = prey, Red = boss. | Days → **1 hour** |
| **Stealth & Hunting AI** | 3-bone CPU LightProbe SH sampling, ADSR suspicion hub, downwind scent cones, IAUS Utility AI (`09`, `25 §3`). | **1 simple `visibility` float** (`0.2` crouched in bush trigger, `0.5` walking, `1.0` sprinting or torch on) + **4-state `NavMeshAgent` script** (`Patrol → Alert → Chase → Attack`). For tracking, spawn a simple pooled footprint decal prefab every `3 m` behind prey that fades after `90 s`. | Months → **3 days** |
| **Caves & Camps** | 3D Marching Cubes voxel caves, WFC crypts, Bridson Poisson solvers, MST+A* roads (`15`, `16`). | Snap together **4–6 modular rock/tunnel prefabs** inside a mountain with a hole painted using Unity's built-in **Terrain Holes** tool (`Paint Holes`). Place 3–4 camps by hand in valleys using 1 camp prefab! | Months → **2 days** |
| **Transparent Blue Cube** | Custom impact-ripple barrier system + automated 55 m placement solvers (`24 §6`). | Scale **1 hollow Cube mesh** around the map (`4` wall quads with `BoxCollider`s). Use a **6-node Shader Graph** (`Distance(CameraPos, WorldPos)` → `Smoothstep(30, 5)` → cyan tint + grid texture → Alpha). Just don't place camps near the edges! | Days → **2 hours** |
| **Multiplayer & Progression** | Dedicated NGO MMO servers, lag rewind, ACID economy, 4-bucket loot tables (`02`, `03`, `19`). | **Single-player `JSON` save file** (`Application.persistentDataPath`), simple fixed loot drops from hunted prey/bosses, and a clean 5-item crafting/upgrade bench at camp. | 6+ Months → **2 days** |

---

## 2. The Minimal Viable Solo Asset List (`~28` Prefabs Total)

Do **not** generate or buy 200+ models up front. Build the entire first playable map with **28 reusable assets** (kitbashed from Unity Asset Store packs, Kenney/Quaternius, or a small batch of TRELLIS.2 / Tripo3D models) [1][6]:

- **Environment (`9`):** `2` tall canopy trees (overlapping crowns), `2` ground cover meshes (waist-high fern + dense shrub), `3` cliff/boulder rocks, `1` glowing mushroom cluster, `1` modular wooden bridge/plank.
- **Modular Cave Kit (`4`):** `1` cave mouth arch, `1` straight rock tunnel, `1` curved tunnel, `1` wide cavern boss room (snap together behind a Unity Terrain Hole).
- **Hostile Camp & POI Kit (`5`):** `1` hide tent/hut, `1` short wooden palisade wall, `1` campfire (short smoke + `14 m` point light), `1` short sentry tower (`6 m` tall — below treetops!), `1` bone/claw den marker prop.
- **Creatures (`4`):** `1` huntable prey (*Stag/Grazer* — blue eye-shine), `1` pack predator (*Wolf* — green eye-shine), `1` camp hostile (*Bandit/Orc* — no eye-shine, carries lantern), `1` cave/den apex boss (*Dire-Bear/Alpha* — amber/red eye-shine).
- **Player Gear (`6`):** `1` melee weapon (axe/sword), `1` silent ranged weapon (bow or rifle), `1` toggleable flashlight/lantern, `1` footprint decal quad, `1` loot pouch/herb pickup, `1` transparent blue cube wall material.

---

## 3. Your 4-Week Solo Vertical Slice Roadmap (`12` Simple Tasks)

Focus **only** on these 12 tasks until you have a genuinely tense, playable 15-minute hunting loop on **one Temperate Forest map** [1][2]:

### Week 1 — Map, Anti-Vista Forest, Lake & Blue Cube
1. Create **one `512×512 m` Unity Terrain** with ~15–20% hills/mountains on one side and a central **Water Lake** plane (shallow splash trigger + deep swim trigger).
2. Paint **dense 3-layer forest cover** (overlapping tall trees + staggered trunks + ferns) and enable **built-in Exponential Squared Fog** (`~140 m` visibility) — climb your tallest mountain and verify you **cannot** spot camps below.
3. Wrap the terrain in the **Transparent Blue Cube** (`4` collider walls + 6-node distance-fade Shader Graph invisible beyond `30 m`, keeping all camps inset `50 m` from the edges).

### Week 2 — Less-Dark Night, Cave Darkness & Eye-Shine
4. Build a simple **`DayNightCycle.cs`** (10-minute day, 8-minute night) blending Unity Trilight Ambient into cool slate-blue (`#1E2C42`) and a `45°` directional moon (`#8CB4E8`) so night is completely playable without a torch.
5. Carve **1 mountain cave** using Unity's Terrain Hole tool + 4 snapped tunnel prefabs, and drop a **Local URP Volume** (`Blend 4 m`, Exposure `-4.0`) at the mouth so caves are truly pitch-black.
6. Add **glowing trail/cave mushrooms** (emissive + Bloom) and attach the **15-line `EyeShine.cs`** script to creature heads (blue for prey, green for wolves, red for the cave boss).

### Week 3 — Hunting, Stealth & Close-Discovery POIs
7. Implement a simple **`PlayerStealth.cs`** (`visibility` float driven by crouch, bush trigger, sprint, and flashlight toggle) plus a simple noise radius when sprinting or splashing in shallow water.
8. Add **1 huntable prey** (`NavMeshAgent` wandering near the lake, spawning simple fading footprint quads every `3 m`, bolting if spooked) and **1 pack of wolves** (prowling at night, green eye-shine through trees).
9. Place **2 valley-hidden Hostile Camps** (campfire audio audible at `40 m`, short smoke trapped under trees, `1` short `6 m` sentry tower) and **1 Cave Apex Boss** with scattered bones outside the entrance.

### Week 4 — Combat Feel, Simple Loop & Biome Skinning
10. Hook up crisp **first-person melee + bow/gun combat** (simple raycast/hitbox, camera shake, hit audio, bow stealth bonus) and basic health/stamina HUD.
11. Add **simple loot & crafting** (collect hides, herbs, and boss trophies to upgrade bow/armor/lantern at your safe campfire; save via `JsonUtility`).
12. **Playtest with 3 friends** (`06 §3`): watch where they get lost, bored, or spot camps too early — fix *only* what breaks fun! Only after Map 1 feels awesome, duplicate the scene and swap materials/lake trigger scripts for **Volcanic (Lava)**, **Glacial (Ice)**, **Toxic (Slime)**, **Flooded Bog (Mud Lakes — sink/slow + squelch)**, and **Blighted Marsh (Poison Swamps — poison meter + boardwalk islands)** [1][2].

---

## 4. Golden Solo-Dev Rules to Stay Sane

- **Rule of One:** One map, one biome, one playable loop before adding a second biome, procedural generation, or multiplayer [1][2].
- **Fake It Until It Breaks:** A 15-line C# script + Unity's built-in Fog/Volumes beats a 1,000-line custom RenderGraph shader every single time if it ships 3 months faster [3][4].
- **Use the Other 26 Docs as a Reference Shelf, Not a To-Do List:** Only open a deep engineering doc (like `15. Infinite Caves` or `17. Performance Optimization`) if your real Profiler shows a bottleneck or you decide to scale up *after* your solo MVP is already fun [1][6].

---

## Sources

[1] https://www.gdcvault.com/play/1025695/Solo-Indie-Game-Development-Surviving — GDC solo developer postmortem on aggressive scope cutting, vertical-slice discipline, and shipping single-player loops before adding multiplayer.
[2] https://www.gdcvault.com/play/1023482/Small-Team-Big-World-How — GDC small-team open-world talk on reusing a minimal prefab palette (`< 30` core props) and handcrafted-plus-noise maps over heavy custom PCG engines.
[3] https://docs.unity3d.com/6000.0/Documentation/Manual/lighting-window.html — Unity 6 built-in Environment Trilight Ambient and Exponential Squared Fog documentation (zero custom shader setup).
[4] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/Volumes.html — Unity 6 URP Local Volume trigger documentation for effortless 4 m outdoor-to-cave darkness transitions.
[5] https://docs.unity3d.com/6000.0/Documentation/Manual/terrain-PaintHoles.html — Unity 6 Terrain Paint Holes documentation for building modular prefab caves without 3D voxel Marching Cubes.
[6] https://docs.unity3d.com/6000.0/Documentation/Manual/nav-BuildingNavMesh.html — Unity AI Navigation (`NavMeshSurface` + `NavMeshAgent`) guide for fast solo-dev wildlife, patrol, and boss AI.

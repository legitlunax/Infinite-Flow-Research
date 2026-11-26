# Project Timeline, AI-Ready To-Do Tracker & Necessity Audit

This document is your single source of truth as a **solo developer**: it tracks **what is already done**, **what still needs to be built in Unity 6**, which features are **genuinely needed vs. optional suggestions**, and includes structured **`[AI-FILL]`** slots so future AI coding sessions can implement and check off tasks step by step [1][2].

---

## Key Takeaways

- **Planning Is Done; Implementation Has Not Started Yet:** All core design specs (Exploration & Hunt vision, Less-Dark Night, Eye-Shine, Anti-Vista Biomes, *God of War*-style First-Person View, and the Solo Dev Playbook) are complete. Zero Unity gameplay scenes, scripts, or prefabs from this plan are marked done yet — they are queued below for AI-assisted implementation.
- **~80% of the Earlier Research Library Was Exploration & Suggestions, NOT Mandatory:** MMORPG servers, infinite chunk streaming, Voronoi tectonics, 3D voxel Marching Cubes caves, CGA buildings, 16 multiverse worlds, Xianxia tribulations, and 226-model pipelines are **suggestions for large teams** — skip them completely for your solo v1.0 [1].
- **Only `10` Core Systems Are Truly Needed to Ship a Fun Solo MVP:** One `512×512 m` forest map, built-in Unity fog + trilight night + dark cave volume, 15-line eye-shine, simple crouch/sound stealth, *God of War*-style FPV camera + hitstop + threat ring, 28 prefabs, 4 AI archetypes, and a JSON save/upgrade loop [1][2].

---

## 1. Honest Necessity Audit: Really Needed vs. Just Suggestions

Use this audit to prevent scope creep. Anything marked **Suggestion Only** should stay untouched unless your finished solo game succeeds and you decide to expand later [1].

| System / Research Topic | Verdict | Why? | Reference Doc |
|---|---|---|---|
| **1 Finite `512×512 m` Forest Map + Water Lake + `15–20%` Mountains** | **REALLY NEEDED (MVP)** | Gives you a complete, testable hunting ground in 2 days without streaming bugs. | `27 §1`, `24 §3` |
| **Built-In Exponential Fog + Dense 3-Layer Painted Trees/Ferns** | **REALLY NEEDED (MVP)** | Enforces your anti-vista design (no mountain X-ray scouting) with zero custom shaders. | `27 §1`, `24 §2` |
| **Less-Dark Trilight Night + `45°` Moon + `4 m` Dark Cave Volume** | **REALLY NEEDED (MVP)** | Core identity: playable stealth nights outdoors vs. tense torch-required caves. | `27 §1`, `25 §1` |
| **15-Line Creature Eye-Shine + Emissive Mushrooms / Fireflies** | **REALLY NEEDED (MVP)** | Delivers the signature nighttime hunting tension with ~30 minutes of setup. | `27 §1`, `25 §2` |
| **Simple Visibility Stealth + Fading Footprints + `NavMeshAgent` AI** | **REALLY NEEDED (MVP)** | Makes ground tracking and stalking work reliably without over-engineered AI. | `27 §1`, `24 §4` |
| **Modular Prefab Cave + Valley Camps (`<= 6 m` Smoke) + Short Tower** | **REALLY NEEDED (MVP)** | Close-discovery POIs that reward exploration without procedural cave complexity. | `27 §1`, `24 §5` |
| **Transparent Blue Cube (`4` Collider Walls + 6-Node Distance Fade)** | **REALLY NEEDED (MVP)** | Cleanly bounds the playable map edge-to-edge without fake perimeter mountains. | `27 §1`, `24 §6` |
| **GoW-Style FPV Camera (Dual-FOV Stack, Hitstop, Threat Ring, 180°)** | **REALLY NEEDED (MVP)** | Prevents weapon clipping, makes melee feel heavy, and solves dense-forest blindspots. | `28 §1–4` |
| **Minimal `~28` Core Prefabs + Single-Player JSON Save / Upgrades** | **REALLY NEEDED (MVP)** | Achievable by one person; creates a complete hunt → harvest → upgrade loop. | `27 §2–3` |
| **Leviathan-Style Axe Throw & Bezier Recall** | **OPTIONAL (v1.1 Polish)** | Awesome signature mechanic, but only build *after* basic melee & bow feel great. | `28 §2` |
| **Extra Biome Maps (Lava, Ice, Slime, Mud Lakes, Poison Swamps)** | **OPTIONAL (v1.1 Content)** | Duplicate Map 1 and swap materials/fog/lake trigger scripts *after* Forest Map 1 is playtested fun. | `24 §3`, `26 §1`, `30 §1` |
| **Reactive Firefly Alarms, Spore-Pod Tagging & Blizzard Gusts** | **OPTIONAL (v1.1 Polish)** | Cool depth layer, not required to prove the core hunting loop works. | `25 §1`, `26 §1` |
| **2–4 Player Steam/Relay Co-Op** | **OPTIONAL (v2.0)** | Multiplies dev & debugging time 3×; only consider after single-player is rock solid. | `27 §1` |
| **MMORPG Servers, AOI Grids, Hitbox Rewind & ACID Economy** | **SUGGESTION ONLY (SKIP)** | Studio-scale MMO engineering; completely unnecessary for a solo hunting game. | `02`, `03` |
| **Infinite Chunk Streaming, Floating Origin & Toroidal Pools** | **SUGGESTION ONLY (SKIP)** | Only needed for multi-kilometer infinite worlds; finite `512×512 m` maps need none of this. | `17` |
| **Voronoi Tectonics, GPU Hydraulic Erosion & Priority-Flood Rivers** | **SUGGESTION ONLY (SKIP)** | Hand-sculpting or simple Perlin terrain looks better and takes 1% of the time. | `20` |
| **3D Voxel Marching Cubes Caves & WFC Underground Crypts** | **SUGGESTION ONLY (SKIP)** | Unity Terrain Holes + 4 snapped tunnel prefabs deliver better caves in 2 hours. | `15`, `08` |
| **CGA Buildings, Straight-Skeleton Roofs & Support Destruction** | **SUGGESTION ONLY (SKIP)** | Your game is wilderness exploration & camps, not procedural skyscrapers. | `14`, `21` |
| **Custom URP RenderGraph Fog, Purkinje LUTs & 3-Bone SH Samplers** | **SUGGESTION ONLY (SKIP)** | Unity's built-in Fog, Trilight, Volumes, and a simple visibility float cover 90% of the feel. | `25`, `26` |
| **16-World Multiverse, Xianxia Cultivation & 4-Bucket Loot Engine** | **SUGGESTION ONLY (SKIP)** | Early brainstorming scope bloat; stick to your grounded hunting biomes first. | `13`, `19`, `23` |
| **`226`-Model Asset Manifest, GPU VAT Crowds & `100`-Seed CI Audits** | **SUGGESTION ONLY (SKIP)** | Overkill for a solo dev; start with `~28` prefabs and manual playtests. | `11`, `12`, `22` |

---

## 2. Timeline To-Do List (Done vs. To-Do — Ready for AI Fill)

### Phase 0 — Design & Architecture Specs (**DONE**)
- [x] **`T0.1` [REQUIRED]** Lock core game direction (low-visibility Exploration & Hunt, less-dark night, anti-vista forests, hazard lakes, Transparent Blue Cube) — *Done (`Doc 24`).*
- [x] **`T0.2` [REQUIRED]** Document nocturnal lighting, bioluminescence, and eye-shine detection rules — *Done (`Doc 25`).*
- [x] **`T0.3` [REQUIRED]** Document four-biome visual lighting & sightline contrast profiles — *Done (`Doc 26`).*
- [x] **`T0.4` [REQUIRED]** Document *God of War*-style First-Person View camera, heavy melee hitstop, and Radial Threat Ring — *Done (`Doc 28`).*
- [x] **`T0.5` [REQUIRED]** Cut AAA bloat into a realistic solo-dev vertical slice (`~28` prefabs, built-in Unity 6 tools) — *Done (`Doc 27`).*

### Week 1 — Finite Forest Map, Anti-Vista Fog & Blue Cube (**TO-DO**)
- [ ] **`T1.1` [REQUIRED] [AI: Partial — Heightmap/Setup Script + Human Terrain Sculpt]** Create one `512×512 m` Unity 6 Terrain (`15–20%` mountains on one flank, valley pockets, central Water Lake plane with shallow splash & deep swim triggers). `[AI-FILL: pending]`
- [ ] **`T1.2` [REQUIRED] [AI: Partial — Foliage Rule / Human Painting]** Paint dense 3-layer forest (`0–2 m` ferns, `2–8 m` staggered trunks, `8 m+` interlocking canopies) and tune Unity's built-in **Exponential Squared Fog** (`~140 m` visibility) so camps cannot be spotted from the mountain peak. `[AI-FILL: pending]`
- [ ] **`T1.3` [REQUIRED] [AI: Full — Shader Graph + Script]** Build the **Transparent Blue Cube** (`4` perimeter wall quads with `BoxCollider`s + 6-node proximity-fade shader invisible past `30 m`, keeping all POIs inset `50 m` from walls). `[AI-FILL: pending]`

### Week 2 — *God of War* First-Person Camera, Less-Dark Night & Eye-Shine (**TO-DO**)
- [ ] **`T2.1` [REQUIRED] [AI: Full — C# Scripts]** Implement `FirstPersonGodOfWarCamera.cs`: URP Main (`80°` FOV) + `Viewmodel` Overlay Camera (`58°` FOV, zero wall-clipping), movement/crouch, figure-eight bob with comfort toggle, `CinemachineImpulseSource` kicks, and `0.18 s` Quick-180° turn. `[AI-FILL: pending]`
- [ ] **`T2.2` [REQUIRED] [AI: Full — C# Script + Lighting Preset]** Build `DayNightCycle.cs` (`10 min` day / `8 min` night) blending built-in Trilight Ambient (`#1E2C42 / #162336 / #0E1622`) and `45°` cool moonlight (`#8CB4E8`) so outdoor night is readable without a torch. `[AI-FILL: pending]`
- [ ] **`T2.3` [REQUIRED] [AI: Partial — Trigger Setup + Human Cave Assembly]** Paint 1 Unity **Terrain Hole** on the mountain, snap 4 modular cave tunnel prefabs behind it, and place a **Local URP Volume** (`Blend 4 m`, Exposure `-4.0`) at the mouth for true pitch-dark caves. `[AI-FILL: pending]`
- [ ] **`T2.4` [REQUIRED] [AI: Full — C# Script + Emissive Material]** Add glowing trail/cave mushrooms (emissive + Bloom), firefly particle emitter, and the 15-line `EyeShine.cs` script (`8–32 m` passive / `45 m` flashlight, species color-coded). `[AI-FILL: pending]`

### Week 3 — Stealth Hunting, Wildlife Tracking & Close-Discovery POIs (**TO-DO**)
- [ ] **`T3.1` [REQUIRED] [AI: Full — C# Scripts]** Implement `PlayerStealth.cs` (single `visibility` float for crouch/bush/walk/sprint/flashlight + simple footstep/water noise spheres) and `FootprintTrailSpawner.cs` (pooled fading decals every `3 m` behind prey). `[AI-FILL: pending]`
- [ ] **`T3.2` [REQUIRED] [AI: Full — C# AI + NavMesh]** Bake Unity `NavMeshSurface` and implement 4-state `SimpleHuntAI.cs` (`Patrol → Alert → Chase/Flee → Attack`) for `1` huntable prey (*Stag*, blue eyes), `1` nocturnal predator pack (*Wolves*, green eyes), `1` camp guard (lantern, no eye-shine), and `1` cave boss (red/amber eyes). `[AI-FILL: pending]`
- [ ] **`T3.3` [REQUIRED] [AI: Partial — Camp Prefab + Human Placement]** Assemble and place `2` valley-hidden Hostile Camps (`40 m` campfire audio, `<= 6 m` canopy-trapped smoke, `1` short `6 m` watchtower) and dress the Cave Boss entrance with bones/claw props. `[AI-FILL: pending]`

### Week 4 — Visceral Combat Feel, Threat Ring, Save Loop & Playtest (**TO-DO**)
- [ ] **`T4.1` [REQUIRED] [AI: Full — C# Scripts]** Implement `ViewmodelSpringAndHitstop.cs` (melee swing arc + `45–85 ms` local hitstop + directional impulse + silent bow/rifle shot with stealth bonus) and `RadialThreatRingHUD.cs` (White/Yellow/Red off-screen warning arcs). `[AI-FILL: pending]`
- [ ] **`T4.2` [REQUIRED] [AI: Full — C# Scripts + UI]** Add minimal HUD (health, stamina, subtle stealth eye/pip), loot pickups (hides, herbs, boss trophy), campfire upgrade bench, and `JsonUtility` single-player save/load. `[AI-FILL: pending]`
- [ ] **`T4.3` [REQUIRED] [AI: Human Only]** Run a blind 15-minute playtest with 2–3 testers: verify mountain peaks do *not* expose camps, night feels readable yet tense, and melee feels weighty. Fix only real playtest friction. `[AI-FILL: pending]`

### Post-MVP v1.1 — Optional Expansions (**ONLY AFTER WEEK 4 IS FUN**)
- [ ] **`T5.1` [OPTIONAL] [AI: Full — C# Script]** Add Leviathan-style `ThrownWeaponRecallController.cs` (aim zoom, physical embedding, curved Bezier return arc + catch kick). `[AI-FILL: deferred]`
- [ ] **`T5.2` [OPTIONAL] [AI: Partial]** Duplicate Forest Map 1 into **Volcanic (Lava Lake)**, **Glacial (Ice Lake + cracking audio)**, **Toxic (Slime Lake + corrosion)**, **Flooded Bog (Mud Lake — sinking slow + loud squelch + `2×` footprint lifetime)**, and **Blighted Marsh (Poison Swamp — shallow poison buildup meter + herb cure + boardwalk islands)** scenes by swapping textures, fog colors, and lake trigger scripts. `[AI-FILL: deferred]`
- [ ] **`T5.3` [OPTIONAL] [AI: Full — C# Scripts]** Add reactive firefly alarms, spore-pod visibility tagging, and periodic blizzard/fog weather shifts. `[AI-FILL: deferred]`

---

## 3. AI Handoff Log (To Be Filled Automatically by Future AI Sessions)

When you ask an AI coding assistant to implement a task (for example: *"Implement `T2.1` and `T2.4` from Document 29"*), have it check off the box above and record its output below [3][4]:

| Task ID | Status | Created Scripts / Assets | Play-Mode Verification | AI / Dev Notes |
|---|---|---|---|---|
| `T0.1–T0.5` | **DONE** | Docs `24`, `25`, `26`, `27`, `28`, `29` | Verified in Library | Specs & solo scope locked. |
| `T1.1–T1.3` | `TODO` | *(AI to fill)* | *(Pending)* | Start here: 1 finite `512×512 m` map. |
| `T2.1–T2.4` | `TODO` | *(AI to fill)* | *(Pending)* | GoW FPV camera + less-dark night + eye-shine. |
| `T3.1–T3.3` | `TODO` | *(AI to fill)* | *(Pending)* | Stealth float, footprints, 4 AI types, POIs. |
| `T4.1–T4.3` | `TODO` | *(AI to fill)* | *(Pending)* | Hitstop, threat ring, JSON save, playtest. |
| `T5.1–T5.3` | `DEFERRED` | *(Optional v1.1)* | *(Deferred)* | Only start after `T4.3` playtest passes. |

---

## Sources

[1] https://www.gdcvault.com/play/1025695/Solo-Indie-Game-Development-Surviving — GDC solo developer guidance on ruthless MVP scoping, separating mandatory core loops from speculative features.
[2] https://www.gdcvault.com/play/1023482/Small-Team-Big-World-How — GDC small-team production breakdown emphasizing finite vertical slices and minimal prefab reuse before scaling content.
[3] https://docs.unity3d.com/6000.0/Documentation/Manual/best-practice-guides.html — Unity 6 official best-practice hub for structuring clean, modular C# scripts and playable vertical slices.
[4] https://www.atlassian.com/agile/project-management/user-stories — Structured task-acceptance and Definition-of-Done tracking conventions suitable for human + AI collaborative execution.

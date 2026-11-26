# Low-Visibility Exploration & Hunt: Playable Night, Anti-Vista Sightlines, Hazard Lakes, Living Ecology & Transparent Cube Barrier

Traditional open-world games turn exploration into a passive checklist: climb one tall mountain or radio tower, scan the entire map, and sprint straight from icon to icon. This specification defines ZendaUnity's **low-visibility, high-immersion Exploration & Hunt pillar** — shifting Infinite Flow realms into tense ground-level tracking environments where **readable moonlit nights**, **three-layer interlocking forest occlusion**, **hazard lakes (`15–20%` mountain cap)**, **reactive alarm wildlife**, **canopy-tucked POIs**, and a **proximity-fading Transparent Blue Cube boundary** make every discovery earned up close [1][3][5][9].

> **Cross-Context Note:** This is the full world-design spec. Its night/eye-shine details expand in [25. Nocturnal Gameplay Loop](25_Nocturnal_Gameplay_Loop_Stealth_Lighting_and_EyeShine_Detection.md), its 4-biome fog/canopy specs expand in [26. Biome Lighting & Sightlines](26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md), and its reconciled solo-dev MVP values live in [The Crux of All Research](30_The_Crux_of_All_Research_Distilled_Bible.md#7-cross-context-overlap-conflict-crisscross) & [Solo Dev Playbook](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md).

---

## Key Takeaways

- **Make Night a Playable Stealth State, Not Pitch-Black Blindness:** Replace `#000000` shadows with a raised cool slate-blue/indigo ambient fill (`EV100 ≈ -1.2`), a high-angle moonlight rim directional light (`45°`), diegetic biome low-light landmarks (bioluminescent fungi, lava under-glow, pale slime luminescence, ice moon-bounce), and retro-reflective predator eye-shine (`8–32 m`) — reserving true darkness (`EV -5.0`) strictly for mountain caves [1][2][8].
- **Kill Passive Mountain Scouting with 3-Layer Forest Occlusion, Valley-Weighted Fog & Pocketed POIs:** Combine `0–2 m` ground brush, `2–8 m` staggered trunks (capping ground sightlines to `25–40 m`), and `8 m+` interlocking canopies (`>= 82%` top-down coverage) with biome-tinted exponential height fog dissolving micro-tactics past `120–180 m`. Place camps/dens inside valley depressions and canopy pockets (`h_cell <= h_localMean + 3 m`) with canopy-trapped campfire smoke (`<= 7.5 m` rise) [3][4][5].
- **Cap Mountains at `15–20%` Map Area & Use Hazard Lakes as Biome Bottlenecks:** Free `80–85%` of the map for dense hunting ground and signature biome basins (**Water**, **Lava**, **Ice**, **Slime**, **Mud Lakes**, and **Poison Swamps**) that create natural choke points, acoustic/sinking traps, poison buildup mazes, and prey drinking zones while reserving isolated mountains for multi-exit cave shortcuts and apex boss dens [5][6].
- **Turn Flora & Fauna into a Diegetic Intel Network Inside a Proximity-Fade Blue Cube:** Drive ground tracking via flushing canopy birds, quieting insects, directional mud/snow tracks, rubbed bark, and local den signs (bones, claw marks). Encapsulate the map in a **Transparent Blue Cube** (`alpha = 0` beyond `30 m`, smoothly revealing a subtle blue grid/ripple within `20–30 m`) with a hard **`40–60 m` encounter inset buffer** so fights never pin enemies against the wall [7][9][10].

---

## 1. Playable Moonlit Night Lighting (Readable Stealth vs. True-Dark Caves)

### Principles
Pitch-black nights stall exploration — forcing players either to AFK through a timer or ignite bright torches that ruin stealth and flatten atmosphere. A **readable moonlit night** changes *how* you hunt rather than blinding you, while creating dramatic visual contrast against pitch-dark mountain caves [1][2].

### Concrete URP 17 Lighting & Shader Contract (`NightLightingProfile`)

| Lighting Layer | Outdoor Moonlit Night (`URP 17` + APV) | Mountain Cave Interior (`SubLayer0`, `15 §2`) | Gameplay Purpose |
|---|---|---|---|
| **Ambient Fill Floor** | Cool slate-blue / indigo (`Sky #1E2C42`, `Equator #162336`, `Ground #0E1622`, `EV100 -1.2`) | Near-zero dark bounce (`#05070B`, `EV100 -5.0`, `4 m` portal fade) | Ground slope, trunks, and trails stay legible outdoors without torches; caves demand light/Spiritual Sense [1][2]. |
| **Directional Moonlight & Rim** | High-angle moon (`42°–55°` pitch, `#8CB4E8`, intensity `0.55`) + Fresnel silhouette rim (`pow(1 - NdotV, 3.5) * 0.25`) | Disabled (`0.0`) inside cave bounds | Crisp edge highlights along foliage, rock ledges, and stalking prey silhouettes [1][2]. |
| **Diegetic Biome Low-Light** | Forest fungi/fireflies (`4–8 m`), Lava under-glow (`<= 28 m`), Slime/Poison swamp vents (`6–12 m`), Mud marsh-gas wisps (`5–8 m`), Ice moon-bounce (`roughness 0.16`) | Rare bioluminescent cave mushrooms (`5–9 m`) marking water/branching paths | Natural navigation landmarks without artificial HUD waypoints [2][8]. |
| **Hunting Contrast Cues** | Predator retro-reflective **eye-shine** (`dot(V, -HeadFwd) > 0.72` at `8–32 m`); campfires capped to `14 m` point light | Audio echoes + close-quarters eye-shine glints (`< 18 m`) | Warm firelight bleeds between trunks only at `< 45 m`; night rewards slow visual & audio scanning [2][8]. |

---

## 2. Anti-Vista Sightline Control & Three-Layer Forest Occlusion

### Principles
If climbing a peak lets a player spot every *Orc Village*, *Goblin Den*, and sentry road across the map, exploration collapses into an open-world icon sweep. Sightline resistance must be engineered mathematically into **foliage stratification, fog attenuation, and POI placement predicates** [3][4][5].

### The 3-Layer Vertical Forest Occlusion Stack (`ForestStrataBuilder`)
1. **Layer 1 — Ground Brush (`0.0 – 2.2 m`):** Broad-leaf ferns, fallen mossy logs, low boulders, and berry shrubs (`0.55–0.75` instances/m² via `GpuFoliageSystem` `18 §2`, masked out on roads/camp pads). Conceals crouching hunters, traps, and low-slung predators (*Azure Wolves*, *Mire Hoppers*) [3][5].
2. **Layer 2 — Staggered Trunk Density (`2.2 – 8.0 m`):** Blue-noise Poisson trunk spacing (`r_min = 4.2–6.0 m`, diameters `0.45–0.95 m`) breaks straight-line ground corridors so players can rarely see beyond **`25–40 m`** at eye level — verified automatically in CI via `16`-ray horizontal visibility sampling [3][4].
3. **Layer 3 — Interlocking Canopy Roof (`8.0 – 18.0 m`):** Overlapping tree crowns (`crownRadius = 4.5–6.5 m`, achieving **`>= 82%` top-down sky coverage** at angles steeper than `30°`). Looking down from an adjacent mountain reveals an **opaque sea of treetops** that hides camps, trails, and dens underneath [3][5].

### Atmospheric Distance Haze & Pocketed POI Rules
- **Valley-Weighted Exponential Height Fog:** Configure biome-tinted fog (*Misty Grey* in forests, *Warm Ash Haze* in volcanic zones, *Frozen Spindrift* in tundra, *Green Miasma* in toxic mires) starting softly at `45 m` and swallowing micro-tactics (tents, campfires, moving patrols) completely beyond **`120–180 m`**. Weight fog density higher in lowland basins (`heightFalloff`) so standing on a peak shows macro biome belts while clouding valley details below [1][4].
- **Anti-Vista Pocket Predicate (`StratifiedPoiPlacer` Upgrade, `16 §1`):** Reject any Hostile Camp or Den candidate whose height exceeds the local `96 m`-radius mean elevation by more than `+3.0 m` (`h_cell <= h_localMean + 3.0f`). Bias placement into **terrain depressions, canyon bends, cliff overhangs, and `>= 75%` canopy-cover pockets** [3][5].
- **Canopy-Trapped Campfire Smoke:** Limit camp smoke VFX particle rise to `<= 7.5 m` (`lifetime 2.8–3.5 s`, low opacity) so smoke dissipates beneath the `8 m+` canopy roof rather than acting as a `60 m` map-wide flare [3].

---

## 3. Biome Landform Split (`15–20%` Mountains) & Hazard Lake Architecture

### Principles
Covering `50%` of a map in jagged mountains wastes traversal space and creates unintended lookout towers everywhere. Shrinking mountain massifs to **`15–20%`** of total map footprint makes every isolated mountain a meaningful **landmark & subterranean cave hub**, while **`15–20%` Hazard Lakes** act as organic barriers, hunting bottlenecks, and map-identity anchors (`45–55%` dense hunting cover + `10–15%` clearings/transitions) [5][6].

### Biome Hazard Lake & Cover Matrix

| Map Type | Primary Lake Feature | Traversal, Physics & Hazard Mechanics | Sightline & Cover Profile |
|---|---|---|---|
| **Temperate Forest** | **Water Lakes** | Swimmable shortcuts; noisy shallow crossings (`+18 m` sprint audio alert); muddy banks stamping crisp footprints; dawn/dusk prey drinking zones [6][7]. | Heavy `3`-layer interlocking canopy (`8 m+`), waist-high ferns (`0–2 m`), rolling depressions, valley ground mist (`120–180 m`). |
| **Volcanic / Ashlands** | **Lava Lakes** | Lethal area denial (`45 DPS` + burn DoT), heat-shimmer refraction, narrow `4–8 m` basalt land bridges forming sentry choke points, warm emissive under-glow [6]. | Jagged obsidian spires, drifting cinder/ash haze (`110–150 m`), charred deadwood thickets breaking ground sightlines. |
| **Glacial / Tundra** | **Ice Lakes** | Low-friction skating slide (`dynamicFriction = 0.08`), **thin-ice fracture patches** emitting loud `55 m` cracking audio (flushing prey!) before dropping into freezing water (`ThermalExposureRule` `13 §3`) [6]. | Low sculpted snowdrifts, dense snow-laden pine clusters, periodic blizzard spindrift gusts collapsing mid-range visibility (`60–110 m`). |
| **Toxic / Mire** | **Slime Lakes** | Viscous movement drag (`moveSpeed × 0.48`, jump disabled), progressive corrosion/armor debuff, telegraphed bubbling gas pockets (`2.5 s` pop), narrow traversable mangrove root walkways [6]. | Gnarled mangrove roots, hanging moss curtains (`2–6 m` screen), giant luminous mushrooms, and green spore miasma (`90–140 m`). |
| **Flooded Bog / Basin** | **Mud Lakes** | Deep sinking silt drag (`moveSpeed × 0.55`, sprint & dodge-roll disabled; standing still slowly sinks), loud wet squelching steps (`+20 m` audio), **`2×` longer-lasting crisp footprints & blood trails**; route across driftwood & rock islands [6][7]. | Tall reeds & cattails (`0–2.2 m` ambush cover), crooked willows/alders, wet glossy mud catching moon bounce, overcast sepia mist (`110–150 m`), faint amber marsh wisps (`5–8 m`). |
| **Blighted Marsh** | **Poison Swamps** | Shallow waist-deep toxic bog (`moveSpeed × 0.72`) steadily building a **Poison meter** (`+12%/s` submerged → DoT until cured by swamp herbs or dry high ground); navigable via rotting boardwalks & cypress root mounds [6]. | Dense low chartreuse-violet ground haze (`0–3 m`, `85–130 m` cutoff), bald-cypress knees, hanging dead-moss curtains (`2–6 m`), deadwood overhead canopy (`>= 80%`), violet-green fungi (`6–10 m`). |

---

## 4. Diverse Living Flora & Fauna (The Ground-Level Intel Network)

### Principles
When dense forests and fog strip away minimap icons and mountain vistas, **reactive nature replaces the HUD** (`01 §3`, `06 §6`). Every animal and plant class feeds actionable tactical signals into the hunting loop [7][8].

### 4 Functional Ecosystem Layers
1. **Ambient Wildlife — The Alarm Layer (`WildlifeAlarmDirector`):**
   - **Flushing Canopy Birds:** Flocks perched in `8 m+` treetops burst skyward with sharp wing-flap calls whenever *any* player, patrol, or predator sprints within `18 m` — alerting observant hunters to hidden hostile squads `60 m` away (and punishing reckless sprinting!) [7].
   - **Silencing Insects & Frogs:** Ambient forest cicadas and mire frogs fade abruptly to dead silence within a `20 m` radius of an approaching **Apex Predator**, creating unmistakable diegetic dread [7][8].
2. **Huntable Prey — The Tracking Layer (`TrackTrailSystem`):**
   - **Biome-Matched Prey:** *Forest Grazers* (water lake edges), *Obsidian Scale-Runners* (lava rim heat-baskers), *Frost-Shelf Burrowers* (ice lake banks), *Mire Striders* (slime flats), *Mud-Backed Boars* (submerged mud lakes), and *Venom Lurkers* (poison swamp shallows).
   - **Physical Tracking Breadcrumbs:** Every `2.5–4.0 m`, moving prey stamp pooled decals/micro-meshes: **directional footprints** in mud/snow/ash (fading by age over `120 s` so hunters gauge trail freshness), **snapped brush/bent ferns**, **rubbed bark** at trunk height, and **directional audio calls** [7][8].
3. **Apex Predators & Territorial Food-Chain AI (`09 §2`):**
   - Anchored to **Hostile Dens** and **Mountain Caves**, territorial apex beasts (*Azure Wolf Patriarch*, *Magma Stalker*, *Glacial Dire-Bear*, *Mire Hydra*) actively patrol hunting circuits, stalk local prey, and clash with nearby Hostile Camps — letting clever hunters follow bloody drag-trails or lure predators into camps!
4. **Functional & Tactical Flora:**
   - **Sightline Blockers:** Dense shrubs, broad-leaf ferns, hanging vines (`0–2 m` crouch stealth).
   - **Acoustic & Environmental Hazards:** Loud dry-leaf patches (`+15 m` crouch-noise penalty), slowing bramble thorns, and volatile spore pods that burst into brief obscuring clouds when shot or stepped on.
   - **Night Landmarks & Harvestables:** Luminous trail-edge fungi (`4–8 m` glow) and biome-specific medicinal/alchemy herbs (`23 §3`).

---

## 5. Close-Discovery POIs (Camps, Dens, Modest Sentry Towers & Caves)

| POI Archetype | Placement & Concealment Rule | Local Discovery Telegraphs (`15–45 m`) | Tactical Role |
|---|---|---|---|
| **Hostile Camps** | Valley depressions, canyon bends, or `>= 75%` canopy pockets; smoke capped `<= 7.5 m` [3][5]. | Localized audio (`35–45 m`: voices, hammering, crackling fire) + warm campfire glints through trunks (`< 45 m`). | Grounded stealth/assault outposts with `2–3` roving perimeter patrols. |
| **Hostile Dens** | Root hollows, basalt clefts, snow overhangs, or swamp mounds (`16 §1–2`). | `25 m` environmental storytelling ring: scattered bones, claw-gouged tree bark, shed scales, trampled inward funnel [7]. | High-risk predator/beast lairs guarding rare Bloodline shards & hides. |
| **Sentry Towers** | Natural choke points (lava/water bridges, trail forks, camp edges). **Height strictly `5.5–7.5 m`** (peeking over `2 m` brush, **below `8 m+` canopy**!). | Spotlight/lantern sweep cone + wooden creaks + sentry whistle calls (`30 m`). | Localized detection threats rewarding flanking & stealth — *never* skyline radio towers [3][5]. |
| **Mountains with Caves** | Isolated `15–20%` mountain landmarks; downhill `-grad(h)` entrances (`15 §1`, `16 §2`). | Cool draft/mist audio, glowing cave fungi at mouth, true darkness (`EV -5.0`) beyond `4 m`. | Multi-exit shortcuts between biomes, sheltered Boss Dens, rare ores, and tense close-quarters torch/Spirit-Sense hunts. |

---

## 6. World Boundary: The Proximity-Fade Transparent Blue Cube

### Principles
Surrounding every procedural map with artificial unscalable ring mountains wastes **`~30%` of usable area** and visually boxes the player inside a crater. Encapsulating the playable zone inside a **Transparent Blue Cube** lets forests, lava lakes, and ice sheets extend naturally edge-to-edge while keeping the boundary completely invisible during normal exploration [9][10].

### Concrete Shader & Placement Engineering (`URP_WorldCubeBarrier.shader`)
1. **Zero Horizon Spoiling (`alpha == 0` Past `30 m`):**
   - Only enable rendering of a cube wall face when `distToPlane < 35.0 m`.
   - Compute proximity alpha in fragment shader:
     `alpha = smoothstep(30.0, 4.0, distToPlane) * (0.22 + 0.38 * hexGridPattern + rippleWave)`
   - At `> 30 m` (and from any mountain peak), the barrier is **100% invisible** — never spoiling map dimensions or breaking skybox immersion [9].
2. **Tactile Proximity Feedback (`20–30 m → 0 m`):**
   - Between `20–30 m`, a delicate translucent cyan-blue plane (`#38BDF8`) with a soft geometric hex/grid pulse fades in centered around `_PlayerWorldPos`.
   - At `< 2 m`, a localized concentric impact ripple expands from the contact point with a subtle resonant hum (diegetic *Main God Arena Containment Field*!), smoothly clamping player/projectile motion without harsh physics snagging [9][10].
3. **`40–60 m` Encounter Inset Buffer (`StratifiedPoiPlacer` Invariant):**
   - Enforce a hard `boundaryInset = 55.0 m` margin from all `4` vertical cube planes for **Hostile Camps, Hostile Dens, Sentry Towers, Boss Arenas, and Prey Patrol Waypoints** (`x, z ∈ [55, mapSize - 55]`) so predator chases and firefights never awkwardly pin an enemy flat against the transparent wall [5][10].

---

## 7. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/Environment/MoonlitNightProfile.cs` | Configure raised slate-blue APV night ambient (`EV -1.2`), `45°` moonlight Fresnel rim, predator retro-reflective eye-shine shader, and `4 m` cave-mouth `EV -5.0` darkness transition. | **P0** |
| `Assets/_Project/Scripts/World/AntiVistaSightlineSolver.cs` | Enforce `15–20%` mountain cap, 3-layer forest occlusion (`0–2 m` brush, `25–40 m` trunk visibility, `>= 82%` `8 m+` canopy), valley-weighted `120–180 m` biome fog, pocketed POI elevation predicates, and `<= 7.5 m` canopy-trapped smoke. | **P0** |
| `Assets/_Project/Scripts/World/HazardLakeAndEcologySystem.cs` | Implement 4 biome hazard lakes (Water/Lava/Ice/Slime physics & audio traps), `WildlifeAlarmDirector` (flushing birds & quieting insects), `TrackTrailSystem` (aging footprints/snapped brush), and `5.5–7.5 m` under-canopy Sentry Towers. | **P1** |
| `Assets/_Project/Shaders/URP_WorldCubeBarrier.shader` | Author the proximity-fade Transparent Blue Cube shader (`alpha = 0` past `30 m`, hex grid + ripple within `20–30 m`) and enforce the `40–60 m` encounter/camp inset buffer in `StratifiedPoiPlacer`. | **P1** |

---

## Glossary

- **Anti-Vista Level Design:** Terrain, fog, and canopy engineering ensuring high ground reveals macro biome orientation without exposing micro-tactical POI positions (`camps`, `dens`, `patrols`) [3][5].
- **Hazard Lake:** Biome-defining liquid or frozen basin (*Water*, *Lava*, *Ice*, *Slime*) functioning simultaneously as traversal obstacle, choke point, acoustic trap, and wildlife anchor [6].
- **Pocketed POI Placement:** Constrained placement rule tucking camps and dens into terrain depressions, canyon bends, or `>= 75%` canopy cover (`h_cell <= h_localMean + 3 m`) rather than exposed hilltops [3][5].
- **Proximity-Fade Barrier:** Translucent world-edge cube shader completely invisible past `30 m` that fades in smoothly within `20–30 m` of the player, preserving edge-to-edge biomes without fake perimeter mountains [9].
- **Retro-Reflective Eye-Shine:** Subtle view-angle-aligned shader glint on nocturnal fauna/predators (`dot(V, -HeadFwd) > 0.72` at `8–32 m`) creating tense stealth readability in dark undergrowth [1][2].
- **Three-Layer Forest Occlusion:** Stratified vertical vegetation design (`0–2 m` brush, `2–8 m` staggered trunks, `8 m+` interlocking canopy) blocking both horizontal corridor sightlines (`25–40 m`) and top-down mountain scouting [3][4].

---

## Sources

[1] https://gdcvault.com/play/1025688/Dynamic-Weather-and-Lighting-in — GDC open-world lighting talk on playable night luminance floors, cool moonlight fill, and biome atmospheric haze.
[2] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/probevolumes-lighting-scenarios.html — Unity 6 URP 17 Adaptive Probe Volumes (APV) Lighting Scenarios for smooth Moonlit-Night vs. Cave-Darkness indirect GI transitions.
[3] https://gdcvault.com/play/1024829/Level-Design-Workshop-Designing-Dense — GDC level-design workshop on dense forest sightline control, multi-strata canopy occlusion, and close-discovery camp concealment.
[4] https://www.gdcvault.com/play/1025558/Procedural-World-Generation-of-Far — GDC procedural open-world talk covering exponential valley fog, undergrowth occlusion, and breaking long-range scouting sightlines.
[5] https://book.leveldesignbook.com/process/blockout/sightlines — *The Level Design Book* reference on sightline occlusion, macro orientation vs. micro concealment, and pocketed encounter layouts.
[6] https://www.gdcvault.com/play/1024957/Chemistry-and-Environmental-Hazards-in — GDC environmental systems design reference for biome hazards (water noise, lava denial, thin ice, movement-slowing mire) as tactical traversal anchors.
[7] https://www.gdcvault.com/play/1026183/Building-a-Living-Ecosystem-in — GDC hunting & ecosystem design talk on ambient alarm wildlife (flushing birds, quieting insects), footprint tracking trails, and predator-prey food chains.
[8] https://gdcvault.com/play/1024067/Atmospheric-Audio-in-Open-World — GDC open-world audio talk detailing localized camp discovery audio (`35–45 m`), thin-ice acoustic alerts, and wildlife silence cues.
[9] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/writing-custom-shaders-urp.html — Unity 6 URP custom transparent shader reference for proximity-fade distance culling and impact-ripple world barriers.
[10] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-occlusion-culling.html — Unity 6 URP Hi-Z GPU Occlusion Culling documentation enabling dense 3-layer forest rendering without overdraw collapse.

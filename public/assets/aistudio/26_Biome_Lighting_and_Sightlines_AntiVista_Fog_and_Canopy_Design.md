# Biome Lighting & Sightlines: Four-Biome Color Scripts, Atmospheric Height Fog & Canopy Anti-Vista Engineering

Dense, atmospheric hunting biomes live or die by two linked visual systems: **distinct biome lighting color scripts** (so *Temperate*, *Volcanic*, *Glacial*, and *Toxic* maps feel unmistakable without monochrome eye fatigue) and **engineered sightline control** (so neither flat ground corridors nor high mountain peaks turn exploration into an open-world checklist). This specification defines ZendaUnity's **URP 17 RenderGraph height-fog math**, **four-biome daylight/night lighting profiles**, **biome-adapted three-layer canopy/cover budgets**, and **automated CI anti-vista raycast audits** [1][2][5][7].

> **Cross-Context Note:** This expands the 4-biome visuals and anti-vista fog/canopy rules introduced in [24 §2–3](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md). For solo MVP, replace the custom RenderGraph fog & CI audits with built-in Exponential Squared Fog (`~140 m`) — see [The Crux §7 Crisscross](30_The_Crux_of_All_Research_Distilled_Bible.md#7-cross-context-overlap-conflict-crisscross) & [Solo Dev Playbook](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md).

---

## Key Takeaways

- **Establish Distinct Value Hierarchies Across All Four Biomes (Day & Mesopic Night):** Separate **Temperate Forest**, **Volcanic / Ashlands**, **Glacial / Tundra**, and **Toxic / Mire** through calibrated sun/moon Kelvin temperatures, APV indirect bounce hues, hazard-lake specular reflections, and value-first contrast rather than flat full-screen color tints [3][4][6].
- **Use Valley-Weighted Exponential Height Fog (`URP 17` RenderGraph) to Allow Orientation Without X-Ray Scouting:** Compute integrated optical depth along each view ray at half-resolution with bilateral depth upscaling (`~0.35 ms`), pooling thick biome-tinted mist in lowland basins so mountain peaks reveal macro-geography while swallowing micro-tactics (camps, tents, patrols) beyond `110–180 m` [1][2][5].
- **Adapt Three-Layer Anti-Vista Occlusion to Non-Forest Biomes Too:** Maintain the same `25–40 m` ground sightline cap and mountain-peak concealment across every biome — pairing `>= 82%` broadleaf canopies in *Temperate* with obsidian fins & ash clouds in *Volcanic*, snow-laden spruce clusters & spindrift in *Glacial*, and mangrove root curtains & giant mushroom caps in *Toxic* [5][6][7].
- **Verify Anti-Vista Compliance Mathematically in CI:** Gate procedural world seeds through `AntiVistaSightlineAuditTests` asserting `>= 90%` of pocketed camps/dens are masked from mountain summits by canopy geometry or `>= 0.85` fog opacity, while keeping immediate `0–4 m` player clearance and subtle negative-space trails clean for traversal [5][7][10].

---

## 1. Visual Characteristics & Color Scripts for the Four Core Biomes

### Principles
Monochrome biomes cause rapid visual fatigue — a "sea of endless green" in forests or blinding flat white in tundra erases enemy silhouettes and terrain elevation reads [6]. Each ZendaUnity biome pairs a **controlled cool-vs-warm color script** with strict **luminance value separation**: desaturated mid-dark cover layers (`20–45%` value) contrasted against readable trail edges, subsurface-lit canopy rims, and diegetic hazard-lake reflections [3][6].

### Master Four-Biome Visual & Lighting Specification

| Visual Axis | Temperate Forest | Volcanic / Ashlands | Glacial / Tundra | Toxic / Mire |
|---|---|---|---|---|
| **Daylight Key & Shadow Fill** | Warm dappled sun (`5,600 K`, `#FFF0D6`) · cool emerald-slate bounce (`#2A423C`) | Filtered ember sun (`3,400 K`, `#FFB87A`) · charcoal soot shadows (`#1C191B`) | Crisp low-angle arctic sun (`7,800 K`, `#DCEBFF`) · cobalt snow bounce (`#344E73`) | Overcast diffused sky (`6,200 K`, `#BFD1B4`) · murky olive-teal shadows (`#1D2E27`) |
| **Moonlit Night (`EV -1.2`, `25 §1`)** | Slate-blue sky (`#1E2C42`) + silver-blue rim (`#8CB4E8`) + warm `14 m` campfires | Deep indigo ash (`#1A1B26`) + orange lava rim-bounce (`#FF6B2B`) from basins | High-albedo pale cyan moon-bounce (`#263B59`) + bright ice specular glints | Dark swamp teal (`#122624`) + eerie pale lime-cyan spore haze (`#6EE7B7`) |
| **Primary Atmospheric Fog** | **Misty Grey-Green** (`#8DA399` day / `#1F3038` night) · `120–180 m` cutoff | **Warm Ash Haze** (`#6E554B` day / `#2B1F21` night) · `110–150 m` cutoff | **Frozen Spindrift** (`#C5D9EB` day / `#1E2F44` night) · `60–110 m` gust / `140 m` clear | **Toxic Spore Miasma** (`#5C7A5E` day / `#162E26` night) · `90–140 m` cutoff |
| **Diegetic Low-Light Landmarks** | Trail-edge bioluminescent fungi (`4–8 m`), firefly pockets, moonlit water ripples | Glowing magma lakes (`<= 28 m` bounce), rising cinder embers, thermal cracks | Moon-reflective frozen lakes (`roughness 0.16`), frost-crystal cave mouths | Pale luminescent slime vents (`6–12 m`), glowing giant mushroom undersides |
| **Anti-Fatigue Value Contrast** | Subsurface emerald leaf scatter + wet dark bark + pale limestone/mud trails | Matte black basalt rock (`roughness 0.88`) framing high-emissive molten cracks | Blue-shadowed snowdrifts contrasting dark evergreen needles and dark grey rock | Wet glossy root surfaces (`roughness 0.25`) cutting through matte hanging moss |

### Per-Biome Visual & Tactical Signatures
1. **Temperate Forest (Layered Green Canopy & Morning Ground Mist):** Relies on **dappled caustic light shafts** piercing gaps in the `8 m+` canopy roof to break up green monotony without lifting shadow depth. Water lakes provide mirror-like sky openings that concentrate prey and create rare medium-range sightlines across shorelines (`24 §3`) [6].
2. **Volcanic / Ashlands (Backlit Obsidian Silhouettes & Upward Ember Bounce):** Because volcanic soil lacks lush green foliage, upward warm indirect bounce from **Lava Lakes** illuminates the undersides of jagged basalt spires and narrow land bridges — silhouetting sentry patrols starkly against drifting ash clouds [3][8].
3. **Glacial / Tundra (High-Albedo Snow Compression & Dynamic Spindrift):** Bright snow threatens to clip highlights and expose hunters from far away; clamp snow albedo below `0.78` linear (`#C8D2DC`) with cool blue AO crevices so footprints stay crisp, and schedule periodic `20–35 s` **blizzard spindrift gusts** (`18 §3`) that compress sightlines down to `60–85 m` [6][8].
4. **Toxic / Mire (Vertical Screen Occlusion & Bioluminescent Depth Cues):** Dense hanging vine curtains (`2–6 m`) and low-hanging green spore fog obscure horizontal depth rapidly (`90–140 m`). Luminous mushroom caps and bubbling slime pockets provide vertical depth anchors so players navigate root walkways without losing spatial orientation [4][6].
5. **Flooded Bog / Mud Lakes (Sepia Overcast, Wet Silt Reflections & Reed Sightlines):** Overcast muddy-amber fog (`#7B7062` day / `#1E2326` night, `110–150 m` cutoff) pairs with wet dark mud flats (`roughness 0.22`) that mirror faint moonlight and reveal `2×` crisp footprints. Waist-to-chest reeds (`0–2.2 m`) and crooked willow thickets cap horizontal ground sightlines at `22–38 m`, with pale amber marsh-gas wisps (`5–8 m`) marking solid driftwood islands at night [6][8].
6. **Blighted Marsh / Poison Swamps (Low Ground Miasma & Cypress Root Islands):** Heavy chartreuse-violet ground fog (`#5A6E5C` day / `#1B2428` night, `85–130 m` cutoff, steep `heightFalloff = 0.095`) clings tightly to the toxic water surface (`0–3 m`) so players read elevated cypress root islands and rotting boardwalks above the mist while dead-moss curtains (`2–6 m`) and interlocking deadwood canopies (`>= 80%`) preserve anti-vista concealment [4][6][8].

---

## 2. Atmospheric Exponential Height Fog as an Anti-Vista Shield (`URP 17` RenderGraph)

### Principles
Uniform linear fog wraps the player in a claustrophobic grey bubble and makes mountain peaks look broken. **Valley-weighted exponential height fog** solves the anti-vista paradox cleanly: standing on an isolated mountain (`15–20%` map footprint, `24 §3`) keeps distant ridgelines and biome silhouettes visible for macro-orientation, while high lowland optical density dissolves hostile camps, tents, and patrols tucked inside valley pockets (`h_cell <= h_localMean + 3 m`) [1][2][5].

### Mathematical Optical-Depth & RenderGraph Contract
Implement `AtmosphericAntiVistaFogFeature.cs` as a **Unity 6 URP 17 RenderGraph `ScriptableRenderPass`** injected at `RenderPassEvent.BeforeRenderingPostProcessing` (half-resolution depth pass + depth-aware bilateral upsample, `~0.35 ms` GPU, skybox far-plane `depth == 0` excluded) [1][2]:
- **Exponential Height Density:** `rho(y) = rho_0 * exp(-heightFalloff * max(0.0, y - valleyBaseY))`
- **Ray-Integrated Optical Depth:** For camera `C`, reconstructed world pixel `P`, view ray `v = P - C`, distance `d = length(v)`:
  `opticalDepth = rho_0 * exp(-heightFalloff * (C.y - valleyBaseY)) * ((1.0 - exp(-heightFalloff * v.y)) / max(0.0001, heightFalloff * v.y)) * max(0.0, d - startDist)`
- **Transmittance & Mie In-Scattering:** `T = exp(-opticalDepth)`; blend `lerp(inScatterColor, sceneColor, max(1.0 - maxOpacity, T))` where `inScatterColor` subtly boosts along `pow(saturate(dot(normalize(v), -sunOrMoonDir)), 8.0)` for sun/moon aerial glow [1].

### Per-Biome Fog & Anti-Vista Cutoff Table (`BiomeFogProfile`)

| Biome | `startDist` | Base `rho_0` | `heightFalloff` (`b`) | `maxOpacity` | Micro-Tactic Cutoff (`T <= 0.15`) | Peak Macro-Visibility |
|---|---|---|---|---|---|---|
| **Temperate Forest** | `18 m` | `0.0125` | `0.065` | `0.94` | `120 – 180 m` (valley floor) | Mountain crests & lake basins legible to `420 m`. |
| **Volcanic / Ashlands** | `14 m` | `0.0155` | `0.048` | `0.96` | `110 – 150 m` (ash basins) | Obsidian peak silhouettes & glowing lava vents to `380 m`. |
| **Glacial / Tundra** | `12 m` | `0.0140` (`0.026` gust) | `0.055` | `0.95` | `140 m` clear · `60 – 110 m` gust | Crisp blue-white ridges between snow squalls. |
| **Toxic / Mire (Slime Lakes)** | `10 m` | `0.0185` | `0.085` | `0.97` | `90 – 140 m` (mire floor) | Giant canopy mushroom domes & tall dead cypress tops. |
| **Flooded Bog (Mud Lakes)** | `14 m` | `0.0150` | `0.070` | `0.95` | `110 – 150 m` (mud flats) | Dark willow ridges & wet silt horizon reflections to `360 m`. |
| **Blighted Marsh (Poison Swamps)** | `8 m` | `0.0210` | `0.095` | `0.97` | `85 – 130 m` (swamp floor) | Dead cypress crowns & elevated boardwalk/hill ruins above low mist. |

Blend all `BiomeFogProfile` uniforms smoothly from `BiomeClimateField` weights (`18 §1`) via `BiomeLightingBlender` over `3.0 s` smoothed intervals so crossing a biome frontier shifts haze hue and density seamlessly without hard pop transitions [1][3].

---

## 3. Canopy Density, Vertical Stratification & Biome Sightline Engineering

### Principles
Atmospheric fog stops long-range mountain scouting (`110–180 m`), while **stratified vertical cover** controls close-to-mid ground sightlines (`25–40 m`). However, naive 100% dense foliage traps first-person cameras, snags traversal, and kills combat readability [5][6]. The solution is **three-layer stratification paired with controlled negative-space corridors**: dense overhead roofs and staggered mid-trunks block long rays while subtle `2.5–3.5 m` game trails (`SurfaceCell.FoliageMask`) keep foot-level navigation fluid [6][7].

### Per-Biome Three-Layer Occlusion & Sightline Budget (`BiomeSightlineStrataBuilder`)

| Biome | Layer 1: Ground Cover (`0 – 2.2 m`) | Layer 2: Mid-Sightline Breakers (`2.2 – 8.0 m`) | Layer 3: Upper Anti-Vista Roof (`8.0 m+`) | Ground Sightline Target |
|---|---|---|---|---|
| **Temperate Forest** | Broad-leaf ferns, mossy fallen logs, shrubs (`0.60/m²`; cleared on trails) | Staggered blue-noise trunks (`r_min = 4.2–6.0 m`, `0.5–0.9 m` dia.) | Interlocking broadleaf crowns (`>= 82%` top-down coverage at `> 30°`) | `25 – 40 m` horizontal; camps opaque from peaks [5][7]. |
| **Volcanic / Ashlands** | Jagged basalt boulders, cooled lava crusts, low cinder mounds (`0.38/m²`) | Vertical obsidian fins, tilted columns & charred deadwood thickets (`r_min = 5.5 m`) | Ash-cloud particle strata (`10–16 m` height) + cliff overhangs sheltering camps | `28 – 45 m` horizontal; camps tucked in basalt bowls [5]. |
| **Glacial / Tundra** | Sculpted wind snowdrifts (`0.8–1.8 m` ridges) & ice hummocks breaking prone/crouch LOS | Dense snow-weighted spruce/pine pockets (`r_min = 4.0 m`, low drooping boughs to `1.5 m`) | Layered spruce crowns (`>= 72%` inside timber belts) + drifting spindrift veil | `25 – 42 m` in pine belts; `60–90 m` on exposed ice lakes [6]. |
| **Toxic / Mire (Slime Lakes)** | Gnarled mangrove knee-roots, sunken bog logs, spore pods (`0.65/m²`) | Hanging moss curtains & vine drapes (`2–6 m` semi-opaque screens) + stilt trunks | Giant overlapping mushroom caps & cypress canopies (`>= 85%` top-down coverage) | `18 – 32 m` horizontal; near-total top-down concealment [6][7]. |
| **Flooded Bog (Mud Lakes)** | Dense reeds, cattails, driftwood hummocks & half-sunken logs (`0.60/m²`) | Crooked willow/alder trunks & low drooping branch screens (`r_min = 4.5 m`) | Interlocking willow crowns (`>= 78%` over banks) + overcast sepia mist over flats | `22 – 38 m` horizontal; mud islands obscured past `130 m` [6]. |
| **Blighted Marsh (Poison Swamps)** | Cypress knees, toxic bog reeds & dry root-mound stepping stones (`0.58/m²`) | Hanging dead-moss curtains (`2–6 m`) + warped cypress trunks (`r_min = 4.2 m`) | Tangled deadwood & moss-draped canopies (`>= 80%` top-down coverage) | `18 – 30 m` horizontal; camps hidden on raised root pockets [6][7]. |

### Canopy Indirect Bounce & Subsurface Readability
Under `>= 82%` canopy roofs, uncalibrated directional shadows collapse into flat grey mud. Pair **Unity 6 APV** indirect light probes (`18 §3`) with a lightweight leaf translucency term (`dot(-L, V)` warm emerald/amber subsurface transmission on foliage shaders) so treetops glow softly when backlit while ground brush retains crisp stealth contrast (`25 §3`) [3][6].

---

## 4. Enforcing Anti-Vista Integrity, Performance & CI Sightline Audits

### Five-Lock Anti-Vista Contract
1. **Canopy + Fog Synergy:** No single system carries the entire burden — `8 m+` roofs conceal camps vertically from mountain peaks (`> 30°` look-down angle), while valley-weighted height fog swallows unroofed clearings and glacial/volcanic basins beyond `110–180 m` (`24 §2`) [1][5].
2. **Elevation & Vertical Cap Invariants:** Every Hostile Camp and Den enforces `h_cell <= h_localMean + 3.0 m`, campfire smoke dissipates below `<= 7.5 m`, and Sentry Towers stay strictly `5.5–7.5 m` tall (peeking over `2 m` brush without piercing the `8 m+` canopy ceiling) (`24 §5`) [5][7].
3. **GPU Frame Budget (`<= 1.4 ms` Combined Foliage + Fog):** Enable **GPU Resident Drawer** + **Hi-Z GPU Occlusion Culling** (`05 §1`, `12 §2`) so foreground trunks/boulders automatically cull distant forest meshes; render `0–2 m` ground clutter through compute-culled `RenderMeshIndirect` (`18 §2`); transition `8 m+` crowns past `95 m` to **Octahedral Impostor LOD3** cards that preserve opaque top-down canopy silhouettes from peaks at `2` triangles per tree [9][10].
4. **Automated CI `AntiVistaSightlineAuditTests` (`22 §3`):** On every world-gen PR, run headless Burst raycasts across `100` seeds from the top `5` mountain summits toward all stamped Camps, Dens, and Sentry Towers plus `16`-direction ground-level eye-height fans (`y = 1.65 m`). Fail CI if:
   - Peak-to-POI unoccluded clear visibility (`no canopy/terrain hit` AND `fog transmittance T > 0.15`) exceeds **`10%`** of POIs, or
   - Mean forest/mire ground-level unobstructed sightline exceeds **`42 m`** (too sparse) or drops below **`16 m`** (claustrophobic wall) [7][10].

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/Environment/BiomeVisualProfileSO.cs` & `BiomeLightingBlender.cs` | Author the 4 biome color-script assets (*Temperate*, *Volcanic*, *Glacial*, *Toxic*) driving daylight/night Kelvin, APV tint, snow-albedo clamp (`<= 0.78`), subsurface leaf tint, and `3.0 s` frontier blending from `BiomeClimateField`. | **P0** |
| `Assets/_Project/Rendering/AtmosphericAntiVistaFogFeature.cs` & `URP_BiomeHeightFog.shader` | Build the URP 17 RenderGraph half-res valley-weighted exponential height fog pass with bilateral depth upscaling (`~0.35 ms`), skybox exclusion, Mie sun/moon in-scattering, and `110–180 m` micro-tactic cutoffs. | **P0** |
| `Assets/_Project/Scripts/World/BiomeSightlineStrataBuilder.cs` | Implement biome-adapted 3-layer occlusion generation (broadleaf canopies, volcanic obsidian fins, glacial snowdrifts/spruce pockets, mire hanging vines/giant mushrooms) with `SurfaceCell.FoliageMask` trail corridors and LOD3 top-down impostors. | **P1** |
| `Assets/_Project/Scripts/Tests/AntiVistaSightlineAuditTests.cs` | Add `100`-seed CI raycast verification asserting `>= 90%` summit-to-POI anti-vista occlusion (canopy or `T <= 0.15` fog) and `25–40 m` mean ground-level sightlines across all four biomes. | **P1** |

---

## Glossary

- **Aerial Perspective:** Atmospheric scattering effect reducing contrast and shifting distant terrain silhouettes toward sky/horizon hue with distance [1].
- **Biome Color Script:** Coordinated palette, light-temperature, shadow-hue, and luminance-value budget defining a biome's visual identity across day, night, and weather states [6].
- **Controlled Negative-Space Corridor:** Narrow, subtly cleared game trail or dry streambed (`2.5–3.5 m` wide) carved through dense brush to preserve fluid movement and subtle visual leading lines without creating long-range scouting highways [5][6].
- **Exponential Height Fog Optical Depth:** Line integral of height-decaying atmospheric density (`rho_0 * exp(-b * y)`) along a camera ray, pooling opaque haze in lowland valleys while leaving mountain summits crisp [1][2].
- **Subsurface Canopy Translucency:** View-dependent backlit leaf transmission shading preventing dense `>= 82%` overhead canopies from collapsing into flat dark ceilings [3][6].
- **Value Hierarchy:** Deliberate luminance separation between dark/mid-value cover, readable ground trails, and high-value accents/landmarks to prevent monochrome visual fatigue [6].

---

## Sources

[1] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/render-graph-writing-render-pass.html — Unity 6 URP 17 RenderGraph API guide for writing custom full-screen `ScriptableRenderPass` atmospheric height-fog features with RTHandle memory aliasing.
[2] https://iquilezles.org/articles/fog/ — Inigo Quilez analytical derivation of ray-integrated exponential height fog optical depth and directional sun/moon Mie in-scattering.
[3] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/probevolumes-lighting-scenarios.html — Unity 6 URP 17 Adaptive Probe Volumes (APV) indirect GI documentation for multi-biome bounce lighting and day/night scenario blending.
[4] https://gdcvault.com/play/1025688/Dynamic-Weather-and-Lighting-in — GDC lighting talk on per-biome atmospheric fog tuning, value-hierarchy color scripts, and dynamic weather visibility compression.
[5] https://book.leveldesignbook.com/process/blockout/sightlines — *The Level Design Book* reference on anti-vista sightline occlusion, negative-space trails, and macro-landmark vs. micro-POI visibility separation.
[6] https://gdcvault.com/play/1024829/Level-Design-Workshop-Designing-Dense — GDC level-design postmortem on dense forest stratification, preventing green/white visual fatigue, and keeping ground-level navigation readable.
[7] https://www.gdcvault.com/play/1025558/Procedural-World-Generation-of-Far — GDC procedural world-generation talk detailing multi-layer foliage density rules, sightline breaking, and automated world-gen validation metrics.
[8] https://www.gdcvault.com/play/1024957/Chemistry-and-Environmental-Hazards-in — GDC environmental design reference on volcanic, glacial, and toxic biome lighting cues, thermal/blizzard visibility shifts, and hazard readability.
[9] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-occlusion-culling.html — Unity 6 URP Hi-Z GPU Occlusion Culling documentation enabling dense 3-layer canopy and spire occlusion without overdraw spikes.
[10] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-resident-drawer.html — Unity 6 URP GPU Resident Drawer documentation for instancing stratified multi-biome trunks, rocks, and distant Octahedral Impostor canopies.

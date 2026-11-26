# Nocturnal Gameplay Loop: Less-Dark Night, Directional Moonlight, Bioluminescence & Eye-Shine Detection

Nighttime in open-world survival and hunting games usually fails in one of two ways: either it drops to unplayable pitch-black darkness (forcing players to skip time or spam bright torches that kill stealth), or it simply tints daytime blue without changing how players hunt. This specification defines ZendaUnity's **Nocturnal Gameplay Loop** — detailing how **mesopic "less dark" night lighting (`EV100 -1.2`)**, **directional moonlight shadow-lanes & silhouettes**, **reactive diegetic bioluminescence**, **retro-reflective Tapetum Lucidum eye-shine (`8–45 m`)**, and **sample-point stealth AI** turn every sunset into a tense, readable stealth-hunting state [1][2][5][8].

> **Cross-Context Note:** This is the deep-dive nocturnal stealth spec (overlapping night lighting in [24 §1](24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md) & [26 §1](26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md)). For the simplified solo-dev version (built-in Trilight, `EV -4.0` cave volume, 15-line `EyeShine.cs`, single visibility float), see [The Crux §7 Crisscross](30_The_Crux_of_All_Research_Distilled_Bible.md#7-cross-context-overlap-conflict-crisscross) & [Solo Dev Playbook](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md).

---

## Key Takeaways

- **Use Mesopic Readability (`EV -1.2`) + Controlled Purkinje Shift Instead of Pitch Black:** Keep silhouettes, ground slope, and tree trunks legible without torches using cool slate-blue/indigo APV fill while limiting red-channel Purkinje desaturation to `35–45%` so warm campfires, embers, and lava glow retain crisp contrast against cool moonlight [1][2][3].
- **Turn Directional Moonlight & Bioluminescence into Active Stealth Geography:** Angle the directional moon at `42°–55°` with Fresnel rim highlights (`pow(1 - NdotV, 3.5) * 0.25`) to carve readable **shadow-lanes** beneath trees vs. exposed moonlit gaps (`+0.18` visibility), and use **bioluminescent fungi, firefly swarms, and spore pods** as both low-light landmarks and reactive movement/stealth hazards [1][3][6].
- **Engineer Eye-Shine as True Directional Retroreflection, Not Glowing Lightbulbs:** Drive `URP_TapetumEyeShine.shader` from eye-gaze alignment (`dot(V, G_eye)`) for faint intermittent moonlit glints (`8–32 m`) and light-view alignment (`pow(dot(L, V), 36)`) for bright active-beam flashes (`<= 45 m`), masked by natural blink cycles, foliage Z-depth, and species color coding (*Emerald* pack carnivores, *Amber* apexes, *Cyan* prey, *Crimson* corrupted, *None* for humanoids) [4][5].
- **Drive Stealth AI with `3`-Point Light Sampling, `OnSpotlighted` Triggers & Anti-Gamma Culling:** Evaluate APV light probes, directional moonlight shadows, bioluminescent pools, campfires, and `SurfaceCell` brush across `3` player bones (`Head`, `Torso`, `Pelvis`) at `5 Hz`, feeding an ADSR suspicion curve, downwind scent cones, and server sightline culling so monitor-gamma cheats cannot bypass stealth [5][6][7][9][10].

---

## 1. The "Less Dark" Night Architecture: Mesopic Readability & Controlled Purkinje Shift

### Principles
Human twilight and moonlit night vision operates in the **mesopic regime** (where both rods and cones fire): fine surface detail and color saturation drop, yet large silhouettes, horizon shapes, and movement remain unmistakably readable [1][2]. Replicating mesopic vision — rather than crushing shadows to `#000000` — removes the incentive to AFK until dawn or abuse monitor gamma sliders while preserving true pitch darkness strictly for mountain caves (`24 §1`) [1][3].

### Concrete URP 17 Lighting & Grading Contract (`MesopicNightGradeController`)

| Visual Layer | Tuned Outdoor Night Parameter (`URP 17`) | Cave Transition (`SubLayer0`, `4 m` Portal) | Gameplay Readability Effect |
|---|---|---|---|
| **Exposure Floor (`EV100`)** | Clamped `[ -1.2, +0.4 ]` (never plunges to pure black) | Smoothly interpolates to `-5.0` past `4 m` inward | Preserves ground trails, roots, and rock ledges outdoors without artificial night-vision UI [1][3]. |
| **APV Trilight Ambient** | Sky `#1E2C42`, Equator `#162336`, Ground `#0E1622` | Near-zero `#05070B` indirect bounce | Eliminates flat black voids under `8 m+` canopies while keeping shadows deep enough for crouch cover [3]. |
| **Controlled Purkinje Shift** | `-38%` red/orange shadow saturation; `+12%` cyan-blue luminance lift in shadows only | Neutral dark grading (preserves warm torch/bioluminescent hue) | Avoids Ubisoft's documented full-Purkinje blue-washout trap so campfires (`< 14 m`), lava rims, and crimson eye-shine still pop dramatically [1][2]. |
| **Moonlight Rim & Phases** | `42°–55°` directional moon (`#8CB4E8`) + Fresnel rim `pow(1 - NdotV, 3.5) * 0.25`; synced via `WorldEnvState` (`01 §9`) | Disabled (`0.0`) inside subterranean bounds | **Full Moon** (`EV -0.9`, `1.15×` silhouette range), **Crescent Moon** (`EV -1.5`, stronger eye-shine/fungi contrast), **Blood Moon** (`EV -1.1`, crimson rim + `+25%` predator roam) [1][3]. |

### Directional Moonlight Silhouettes & Shadow-Lane Stealth
Directional moonlight does more than illuminate trees — it creates a dynamic **light-and-shadow chess board** that changes across the `18`-minute night cycle:
- **Crisp Edge Silhouettes (`42°–55°` Pitch):** Rather than overhead noon-like moonlight that flattens figures, a `42°–55°` lunar pitch casts elongated trunk shadows across forest trails and wraps moving prey, rock ledges, and crouching stalkers in a cool Fresnel rim highlight (`#8CB4E8`). Hunters positioned inside dark canopy pockets can read backlit movement crossing bright moonlit gaps (`15–35 m`) without revealing themselves [1][5].
- **Shadow-Lane Traversal (`StealthLightSampler` Coupling):** Passing from under an `8 m+` canopy shadow (`-0.25` moonlight reduction) into an open moonlit clearing or across a reflective **Water/Ice Lake** shoreline raises player `VisibilityScore` by `+0.18` (and `+0.24` on Full Moons), rewarding hunters who chain trunk-to-trunk shadow pockets instead of sprinting down open clearings [6][7].
- **Cloud-Break Tension Windows:** Synchronized cloud drift (`DeterministicWeatherDirector`, `18 §3`) periodically dims directional moonlight by `45%` for `12–20 s`, giving stealth players brief dark-sky windows to cross exposed bridges, lava causeways, or sentry tower arcs (`5.5–7.5 m`) safely.

### Diegetic Bioluminescence Mechanics (Navigation, Stealth Hazards & Low-Signature Gear)
Bioluminescence replaces floating HUD waypoints with **living low-light landmarks** that interact directly with stealth and tracking across every biome [3][8]:

| Bioluminescent Feature | Biome & Radius | Lighting & Shader Role | Hunting & Stealth Gameplay Function |
|---|---|---|---|
| **Trail-Edge Luminous Fungi** (*Glow-Caps*, *Cave Moss*) | Temperate Forest & Mountain Caves (`4–8 m`) | Soft teal-cyan emissive + low-range non-shadow point fill (`intensity 0.35`) | Marks safe trails and branching cave water forks (`EV -5.0` contrast) while keeping crouch visibility low (`<= 0.24`); **crushing fungi underfoot dims them for `4 s`**, leaving a darkened breadcrumb trail trackers can read [3][8]. |
| **Firefly Swarms & Glow-Moths** | Temperate Clearings & Water Lakes (`6–10 m`) | GPU-instanced warm lime-gold particle clusters | Hover peacefully over untouched brush; **burst outward and flare `2.5×` brighter for `3 s`** if a player, patrol, or predator sprints through (`> 3.5 m/s`), functioning as a nighttime visual alarm alongside flushing birds (`24 §4`) [8]. |
| **Bioluminescent Spore Vents & Pods** | Toxic / Mire (`6–12 m`) | Pale green-cyan fog scatter + emissive mushroom gills | Illuminates mangrove root walkways; rupturing a **Volatile Spore Pod** coats nearby entities in glowing dust for **`12 s` (`+0.30` visibility penalty)** — exposing ambushing predators or punishing careless hunters until washed off in water [6][8]. |
| **Frost-Crystal Veins & Ember Cracks** | Glacial Caves (`6–10 m`) & Volcanic Rims (`<= 28 m`) | Specular moon-bounce / warm upward magma bounce | Serve as non-organic low-light equivalents in treeless biomes — framing sentry silhouettes on basalt bridges and marking thin-ice cave exits [3]. |
| **Crafted Hooded Bio-Lantern** (*Glow-Spore Vial*) | Player Gear (All Biomes, `16–24 m` narrow `35°` cone) | Cool bioluminescent spotlight (zero smoke, zero fire crackle) | Crafted from harvested nocturnal fungi; cuts stealth exposure nearly in half vs. a full torch (`0.48` vs. `0.95`) and softly reveals eye-shine up to `24 m` without triggering distant apex charges [5][6]. |

---

## 2. Tapetum Lucidum Eye-Shine Detection System (Shader + Hunting Loop)

### Principles
Real nocturnal mammals, reptiles, and spiders possess a reflective **tapetum lucidum** behind the retina that acts as a biological retroreflector, bouncing incident light straight back toward its source [4]. In a low-visibility forest where trunks cut sightlines to `25–40 m` (`24 §2`), directional eye-shine becomes the signature nighttime tension mechanic: you never see permanent glowing orbs floating in the dark — you catch a **split-second twin glint** when a hidden beast turns its head toward you or crosses your lantern beam [4][5].

### Dual-Mode Retroreflection Shader Contract (`URP_TapetumEyeShine.shader`)
Attach a dedicated cornea/tapetum sub-material (masked strictly to pupil UV discs) using two additive terms multiplied by standard Z-buffer occlusion (so `0–2 m` ferns and `2–8 m` trunks physically break eye-shine into chilling intermittent flashes):
1. **Passive Moonlit Glint (`8 – 32 m`, No Player Light Needed):**
   - `gazeAlign = pow(saturate(dot(V, G_eye)), 18.0)` — fires *only* when the creature's head/eye forward vector `G_eye` points within `~±24°` of the player's camera `V` (zero visibility from behind or side flanks!).
   - `distWindow = smoothstep(34.0, 22.0, d) * smoothstep(3.0, 7.5, d)` — fades softly in distant fog and yields to normal lit eyeball shading at melee range.
   - `blinkGate = step(0.03, frac(time * blinkFreq + entitySeed))` — deterministic `140 ms` blinks every `3.5–7.0 s` prevent static artificial dots.
2. **Active Beam Retroreflection (`4 – 45 m`, Torch / Hooded Lantern / Tactical Light):**
   - `retroBounce = pow(saturate(dot(L_beam, V)), 36.0) * saturate(dot(G_eye, L_beam)) * beamConeAtten` — peaks sharply when a player's head-mounted or handheld light aligns nearly coaxially with their camera (`L_beam ≈ V`), flashing hidden eyes back through dark undergrowth at `2.5×` passive intensity [4][5].

### Species Eye-Shine Palette, Behavior & `OnSpotlighted` Response Matrix

| Species Archetype | Tapetum Color (Hex + Shape Cue) | Passive Glint / Active Beam Range | `OnSpotlighted` AI Response (`dot(L, G_eye) > 0.80`) |
|---|---|---|---|
| **Huntable Nocturnal Prey** (*Moon-Stag*, *Frost Burrower*, *Mire Strider*) | **Pale Cyan / Ice Blue** (`#38BDF8`, wide horizontal slit) | `8–24 m` / `38 m` | Freezes `0.6 s` ("deer in headlights" clean bow/rifle window), then bolts downwind leaving fresh deep tracks [4][5]. |
| **Pack Carnivores** (*Azure Wolves*, *Forest Stalkers*, *Mire Hounds*) | **Emerald / Lime Green** (`#4ADE80`, paired vertical slits) | `10–32 m` / `45 m` | Drops low into `0–2 m` brush, ducks out of the light cone, and coordinates a `2`-direction flank around the beam [4][5]. |
| **Territorial Apex Predators** (*Dire-Bear*, *Magma Stalker*, *Mire Hydra*) | **Amber / Gold** (`#FBBF24`, wide-set heavy glints) | `12–32 m` / `45 m` | Emits low warning growl + triggers `20 m` insect silence (`24 §4`); sustained beam `> 1.5 s` provokes territorial charge. |
| **Corrupted / Cave Horrors** (*Bloodline Mutants*, *Void Stalkers*) | **Crimson / Ember Red** (`#F87171`, pulsing ember diamond) | `10–28 m` / `42 m` | Immune to torch intimidation; immediately locks onto active light origin and sprints to ambush the light bearer. |
| **Humanoid Hostiles** (*Orcs*, *Goblins*, *Camp Sentries*) | **None** (`0.0` tapetum — humanoids lack reflective tapeta) | N/A | Read via warm lantern/campfire pools, `45°` moonlight silhouette rim, sentry whistle audio, and flushing birds (`24 §5`). |

---

## 3. Nocturnal Stealth Mechanics: Light Sampling, Cover & Acoustic/Scent AI

### Sample-Point Visibility Meter (`StealthLightSampler.cs`)
Never read back rendered screen pixels to drive stealth AI — post-processing, bloom, and GPU stall pipelines make pixel readbacks brittle and frame-delayed [6][7]. Instead, run a deterministic `5 Hz` server/client-aligned visibility evaluator across `3` character bone anchors (`Head`, `Torso`, `Pelvis`) [6]:
1. **Indirect Ambient Baseline:** Sample `LightProbes.GetInterpolatedProbe` / APV SH luminance at each anchor (`~0.16` under open moonlit sky, `~0.09` beneath `>= 82%` interlocking canopy) [6][7].
2. **Real-Time Dynamic Lights:** Query nearby active campfires (`<= 14 m`), sentry lanterns (`<= 18 m`), lava basins, and player light sources; perform `PhysicsScene.Linecast` against `WORLD_STATIC` to respect shadows behind tree trunks and rocks [6].
3. **Vegetation & Stance Modifiers:** Apply `SurfaceCell` ground-brush overlap (`-0.35` when crouched inside `0–2 m` ferns/shrubs), stance silhouette (`Prone/Crouch 0.55×`, `Walk 1.0×`, `Sprint 1.45×`), and active player light override [6][8].

### Stance, Illumination & Detection Envelope Matrix

| Hunter Stealth Profile | `VisibilityScore` | Humanoid Sentry Sight Range | Nocturnal Predator Sight / Scent Range | Eye-Shine Readability Gained |
|---|---|---|---|---|
| **Crouched in `0–2 m` Brush (Dark)** | `0.06 – 0.12` | `5 – 8 m` | `8 – 12 m` sight · `28 m` *downwind* scent | Passive moonlit glints (`8–32 m`) only when beast looks toward you. |
| **Crouched / Slow Walk (Open Moonlit)** | `0.22 – 0.36` | `14 – 20 m` | `16 – 24 m` sight · `28 m` *downwind* scent | Full moonlight silhouettes + passive glints (`8–32 m`). |
| **Hooded Bio-Lantern / Low-Ember Vial** | `0.48 – 0.58` | `24 – 32 m` | `26 – 34 m` sight · narrow `35°` cone | Triggers moderate retro-glint (`<= 24 m`) without instant aggro beyond cone. |
| **Full Torch / Tactical Flashlight Beam** | `0.90 – 1.00` | `48 – 65 m` | `50 – 70 m` sight · triggers `OnSpotlighted` | Instant bright species-coded eye-shine flashes (`<= 45 m`) + cave illumination [5][8]. |

### Multi-Sensory ADSR Suspicion & Downwind Scent (`NocturnalPerceptionHub.cs`)
- **ADSR Suspicion Curve (`0 → 100%`):** Replace binary instant spotting with an **Attack-Decay-Sustain-Release** meter (`Unaware [0%] -> Suspicious/Investigate [1–99%] -> Combat/Hunt [100%]`) [8]:
  `DetectionRate = BaseSpeed * VisibilityScore * DistanceFalloff * MotionScalar`
  Holding completely still in shadow slows buildup by `0.45×`; breaking line of sight behind `2–8 m` trunks transitions the AI into a `6–10 s` *Last Known Position* search before suspicion decays back to patrol [8].
- **Nocturnal Acoustic & Wind Coupling:** Because background daytime noise drops at night, footsteps on dry-leaf patches (`+15 m`), shallow water (`+18 m`), and thin ice (`55 m`) propagate via NavMesh-occluded sound impulses (`24 §3–4`) [6][8]. Predators and prey also project a `25–35 m` **upwind scent sensor** aligned to `DeterministicWeatherDirector` wind (`18 §3`), rewarding hunters who circle downwind before closing for a silent kill.

---

## 4. The Five-Phase Nocturnal Gameplay Loop & Risk-Reward Economy

Night must be **worth hunting in**, not a tax players wait out in Sanctuary. Structure every `18`-minute night cycle around five rhythmic phases integrated with `AIThreatDirector` (`09 §1`):

1. **Phase 1 — Dusk Shift (`18:30 – 20:00` Game Time):** Diurnal herds bed down in thickets while nocturnal prey (*Moon-Stags*, *Mire Striders*) emerge near Water/Slime/Ice lake edges and Apex Predators leave caves. Players choose their light discipline (dark-stalking with bow/melee vs. hooded lantern vs. brief `0.5 s` strobe-check flashlight) and read drifting spores/ash for wind direction.
2. **Phase 2 — Ground-Level Stalk & Bio-Intel:** Move slowly under `EV -1.2` moonlight reading fresh footprints, snapped undergrowth, glowing trail fungi (`4–8 m`), and alarm wildlife (avoiding `18 m` canopy bird flushes while listening for `20 m` insect silence that reveals a nearby Apex) (`24 §4`) [8].
3. **Phase 3 — Eye-Shine Contact & Tactical Read:** Spot a momentary emerald or cyan double-glint flickering through `2–8 m` trunks (`8–32 m`). The hunter faces a crisp micro-decision: **stay dark** and count how many pairs of eyes blink in the undergrowth, or **pulse a light beam** for half a second to verify species/distance at the cost of triggering `OnSpotlighted` [5].
4. **Phase 4 — Ambush, Counter-Hunt & Disengagement:** Open with a silent first-strike bonus (`1.35×` stealth opener crit strictly inside the shared `<= 1.60×` Bucket-2 cap `19 §3`) or drop a distraction flare/torch away from your crouch pocket to bait corrupted beasts and draw sentry patrols away from camp edges. If outflanked by pack carnivores, break LOS into `0–2 m` ferns or drop a volatile spore pod (`24 §4`) to collapse ADSR suspicion.
5. **Phase 5 — Night-Exclusive Harvest & Dawn Extraction:** Night-blooming alchemy herbs (*Lunar Dewcap*, *Shadow-Vein Root*), intact *Tapetum Glands* (crafted into low-signature tracking salves), and nocturnal Apex *Bloodline Essences* spawn exclusively between `20:00` and `04:30`, creating a compelling push-your-luck extraction tension (`07 §2`) as dawn approaches.

---

## 5. Multiplayer Sync, Anti-Gamma Fairness & Accessibility

- **Defeating Gamma/Brightness Cheating Structurally:** Raising monitor brightness breaks pitch-black stealth games because hidden entities are still rendered on screen. ZendaUnity neutralizes gamma exploits through **two complementary layers**: (1) `EV -1.2` mesopic lighting makes legitimate night fully readable (removing player frustration), and (2) server-side spatial AOI + forest/fog sightline culling (`CheckObjectVisibility` `02 §3`, `24 §2`) withholds enemy replication behind dense fog (`> 120–180 m`) and heavy occlusion so brightening pixels reveals nothing illegitimate [9].
- **Compact NGO 2.14.0 Replication (`4 bytes` per entity):**
  - Replicate `PlayerStealthState` (`2 bytes` at `5 Hz`: quantized `visibilityByte`, `noiseRadiusByte`, `activeLightMask`, `stanceFlags`) from server authority so squadmates and AI share exact stealth truth [9].
  - Pack creature `headGazeYaw` and `headGazePitch` (`2 bytes`) into existing `MobStateSnapshot` / `BossStateSnapshot` packets (`09 §5`) so every client independently evaluates `URP_TapetumEyeShine.shader` relative to *their own* camera angle — meaning a wolf staring directly at Player A flashes bright green for Player A while staying nearly dark to flanking Player B!
- **XAG / WCAG Accessibility (`06 §8`):** Pair every eye-shine species color with a distinct **pupil geometry & blink cadence** (horizontal slit vs. paired vertical slits vs. slow pulsing diamond) plus colorblind-safe palette swaps, directional off-screen audio captions for flushing birds / insect silence / thin-ice cracks, and a subtle silhouette-rim accessibility slider bounded so it never exceeds server stealth sightlines [10].

---

## 6. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Shaders/URP_TapetumEyeShine.shader` | Implement dual-mode retroreflection (passive moonlit gaze glint `8–32 m` + active beam `pow(dot(L,V), 36)` flash `<= 45 m`), deterministic blink cycles, Z-depth foliage masking, and 4 species color/shape profiles. | **P0** |
| `Assets/_Project/Scripts/Stealth/StealthLightSampler.cs` & `NocturnalPerceptionHub.cs` | Build `5 Hz` `3`-bone (`Head`/`Torso`/`Pelvis`) APV + dynamic-light + `SurfaceCell` brush visibility evaluator feeding ADSR AI suspicion, `OnSpotlighted` reactions, and downwind scent cones. | **P0** |
| `Assets/_Project/Scripts/Environment/MesopicNightGradeController.cs` | Enforce `EV -1.2` mesopic outdoor exposure floor, `38%` controlled Purkinje shadow desaturation (preserving warm campfire/lava contrast), Moon Phase `WorldEnvState` modifiers, and `4 m` cave-mouth `EV -5.0` blend. | **P1** |
| `Assets/_Project/Scripts/AI/NocturnalHuntDirector.cs` | Orchestrate the 5-phase Dusk-to-Dawn ecology schedule, `1.35×` stealth opener integration (`<= 1.60×` cap), night-exclusive *Tapetum Gland* / herb spawns, and `4-byte` NGO stealth/gaze snapshot sync. | **P1** |

---

## Glossary

- **Active Beam Retroreflection:** Tight specular-like bounce along the exact incoming light vector (`pow(dot(L, V), 36)`) causing animal eyes to flash brightly back toward a flashlight or lantern bearer [4][5].
- **ADSR Suspicion Envelope:** Continuous AI awareness curve (*Attack → Decay → Sustain → Release*) preventing binary instant stealth breaks and driving realistic *Last Known Position* searches [8].
- **Bioluminescent Spore Tagging:** Temporary (`12 s`) luminous dust status applied by ruptured mire spore pods that adds `+0.30` visibility to both hunters and stalked beasts until washed off [6][8].
- **Controlled Purkinje Shift:** Partial (`~35–45%`) shadow red-desaturation mimicking mesopic rod-cone adaptation without washing out warm artificial lights or fiery biome landmarks [1][2].
- **Mesopic Readability Floor:** Calibrated outdoor night exposure (`EV100 ≈ -1.2`) where silhouettes, tree trunks, and terrain contours remain legible without torches while preserving stealth shadow contrast [1][3].
- **Moonlit Shadow-Lane:** Shifting canopy-cast darkness corridor formed by the `42°–55°` directional moon that grants `-0.25` stealth illumination reduction compared to open moonlit clearings [1][6].
- **`OnSpotlighted` Stimulus:** Server-side AI perception event fired when a player's active light cone directly illuminates a creature's eye-shine angle, triggering species-specific freeze/bolt, flank, or charge responses [5].
- **Tapetum Lucidum:** Biological reflective tissue behind nocturnal animal retinas that amplifies low-light vision and produces species-distinct directional eye-shine [4].

---

## Sources

[1] https://www.realtimerendering.com/blog/gdc-2018-mesopic-vision-and-night-rendering/ — Real-Time Rendering / GDC notes on mesopic vision, Purkinje shift color-separation trade-offs in open-world games (including *Far Cry*), and readable moonlit nights.
[2] https://graphics.stanford.edu/courses/cs448b-04-winter/papers/wanat-mesopic.pdf — Stanford Computer Graphics reference on perceptual mesopic tone-mapping, rod-cone contrast compression, and silhouette preservation at low luminance.
[3] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/probevolumes-lighting-scenarios.html — Unity 6 URP 17 Adaptive Probe Volumes (APV) documentation for trilight night ambient floors and smooth outdoor-to-cave indirect lighting transitions.
[4] https://en.wikipedia.org/wiki/Tapetum_lucidum — Biological optics reference on tapetum lucidum retroreflection mechanics and species-specific spectral eye-shine colors (canids, felids, cervids, crocodilians).
[5] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/writing-custom-shaders-urp.html — Unity 6 URP custom shader guide for view-light dot-product retroreflection (`dot(L, V)`), Fresnel silhouette rims, and depth-tested emissive eye masks.
[6] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/LightProbes.GetInterpolatedProbe.html — Unity 6 API reference for deterministic CPU light-probe spherical harmonics sampling on character sample points without GPU screen readbacks.
[7] https://80.lv/articles/building-a-stealth-light-meter-and-ai-vision-system-in-unity/ — Technical breakdown of multi-bone sample-point stealth light meters (`Head`/`Torso`/`Pelvis`), shadow linecasts, and normalized visibility scoring in Unity.
[8] https://www.gdcvault.com/play/1022036/Stealth-Action-AI-Perception-and — GDC stealth AI architecture reference covering ADSR suspicion meters, acoustic NavMesh propagation, and *Last Known Position* investigation loops.
[9] https://docs-multiplayer.unity3d.com/netcode/current/basics/object-visibility/ — Unity Netcode for GameObjects 2.x object visibility documentation for server-authoritative fog/occlusion culling that prevents client gamma/ESP exploits.
[10] https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102 — Xbox Accessibility Guidelines (XAG 102/104) for colorblind-safe shape/cadence visual signifiers and directional audio captions in dark gameplay scenes.

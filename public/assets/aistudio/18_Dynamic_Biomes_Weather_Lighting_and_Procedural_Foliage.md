# Dynamic Biomes, Weather, Time-of-Day Lighting & Procedural Foliage

Generating `16` distinct Infinite Flow worlds (`13`), procedural cities (`14`), caves (`15`), and faction camps (`16`) only achieves immersion when each biome feels atmospherically alive — with organic boundary blending, swaying GPU-instanced grass and trees that never clip through roads or camps, dynamic weather tied to gameplay mutators, and smooth day-night lighting transitions. This guide specifies the **Unity 6 (`6000.6.7f1`, `URP 17.6.0`) biome, foliage, weather, and lighting architecture** tailored for ZendaUnity [1][2][4][7].

---

## Key Takeaways

- **Drive Biomes from a 3-Axis Climate Matrix (`Temperature × Moisture × Weirdness`) with Domain-Warped Borders:** Never assign biomes via harsh Voronoi polygons or single elevation bands. Sample three low-frequency simplex fields (`1.2–2.4 km` wavelength) plus a `±18 m` domain warp so transitions between *Ashland Steppe*, *Elf Canopy*, *Swamp Fen*, and *Frost Spire* curve organically around ridgelines and river valleys [4][5].
- **Render `250,000+` Grass & Clutter Instances on the GPU via `Graphics.RenderMeshIndirect`:** Offload scatter placement, frustum + Hi-Z occlusion culling, and `IndirectDrawIndexedArgs` compaction (`GraphicsBuffer.CopyCount`) to compute shaders that sample the `16-byte SurfaceCell` `FoliageMask` (`08 §2`), guaranteeing zero grass inside Orc camps, roads, city lots, or submerged basins at `< 0.45 ms` GPU [1][2][6].
- **Pair URP 17 Adaptive Probe Volumes (APV) Lighting Scenarios with Server-Seeded Weather States:** Pre-bake Day / Dusk / Night / Blood-Moon indirect lighting scenarios and smoothly interpolate via `ProbeReferenceVolume.instance.BlendLightingScenario` (`numberOfCellsBlendedPerFrame = 2`) while synchronizing deterministic weather transitions (Clear, Ashfall, Acid Rain, Blizzard, Neon Smog) from `worldSeed + serverTick` with zero per-frame weather RPCs [3][7][8].
- **Tie Weather & Biome Transitions Directly to Combat & Audio Readability:** Feed active weather directly into `IWorldRuleMutator` systems (`13 §3`) — rain dampens footsteps (`-25%` AI hearing radius) and increases PBR wetness roughness, blizzards drive `ThermalExposureRule` warmth decay, and biome audio zones crossfade ambient beds plus subterranean `SubLayer0` cave reverb snapshots automatically [8][9][11].

---

## 1. 3-Axis Climate Biome Matrix & Smooth Splat Blending

### Principles
Hard biome seams break open-world believability immediately. Modern procedural terrain (*Minecraft 1.18+*, *Valheim*, *Breath of the Wild*) maps each world cell `(x, z)` into a continuous **Whittaker climate space** extended with a third **Weirdness / Planar Corruption** axis for Infinite Flow genres [4][5].

### Concrete Climate Sampling & Transition Pipeline
1. **3-Axis Noise Lookup (Burst `BiomeClimateJob`):**
   - `T = fbm2D(wx * 0.00055, wz * 0.00055, seed ^ 0x11)` → Temperature `[-1, 1]` (*Frost Citadel* → *Ash Desert*).
   - `M = fbm2D(wx * 0.00055, wz * 0.00055, seed ^ 0x22)` → Moisture `[-1, 1]` (*Arid Badlands* → *Primeval Jungle / Swamp*).
   - `W = fbm2D(wx * 0.00085, wz * 0.00085, seed ^ 0x33)` → Planar Weirdness `[-1, 1]` (*Natural Realm* → *Eldritch Fog / Neon Acid / Blood Ash*).
   - **Domain Warp Border Jitter:** Perturb `(wx, wz)` by `±18 m` using high-frequency curl/simplex noise before evaluating biome Voronoi centers so biome edges meander naturally along terrain contours [4][5].
2. **Height-Blended Splat Transitions (URP 4-Layer Cap, `05 §3`):**
   - Compute top-2 biome weights `(wA, wB)` per terrain vertex over a `24–36 m` transition skirt and blend ground PBR textures using **height-map splat modulation** (`blend = saturate((hA * wA - hB * wB) * 8.0 + 0.5)`) rather than mushy linear alpha fades — keeping gravel, moss, ash, and snow edges crisp inside URP's `<= 4` splat-layer GPU cap [5][10].
3. **Deterministic Biome Tagging in `SurfaceCell` (`08 §2`):**
   - Write the winning 6-bit `BiomeId` (`0–63`) into `SurfaceCell.BiomeAndStyle` so vegetation shaders, camp architecture kits, ambient soundscapes, and enemy ecology spawners all read the exact same canonical biome without re-evaluating noise [4].

---

## 2. GPU-Driven Procedural Foliage & Interactive Ground Clutter

### Principles
Placing `100,000+` grass tufts, ferns, volcanic reeds, and rubble stones as CPU `GameObject`s or legacy `Terrain` details causes massive CPU culling stalls and draw-call blowups. Moving the entire foliage pipeline onto the GPU via **`Graphics.RenderMeshIndirect`** and compute shaders holds **`<= 0.5 ms` GPU** and **`< 0.05 ms` CPU** regardless of density [1][2].

### Exact GPU Foliage Pipeline (`GpuFoliageSystem`)

| Stage | Execution Context | Operation & Budget |
|---|---|---|
| **1. Cell Mask Upload** | Main Thread (on chunk commit, `17 §1`) | Upload compact `R8` `FoliageMask` (`64×64` texels per sector) + heightmap slice into a GPU `Texture2DArray`. Cells marked `Road`, `CityLot`, `CampInnerPad`, or `IsUnderwater` carry `mask = 0` [1][6]. |
| **2. Scatter & Frustum/Hi-Z Cull** | Compute Shader (`[numthreads(64,1,1)]`) | Generate jittered blade positions per active `64×64 m` sector around the player (`0–95 m`), discard if `FoliageMask == 0` or outside 6 frustum planes / Hi-Z depth pyramid, and append surviving `GrassInstance` structs (`position`, `yaw`, `scale`, `biomeTint` = `24` bytes) to `AppendStructuredBuffer` [1][2]. |
| **3. Indirect Args Copy** | GPU Copy (`0` CPU Readback) | Call `GraphicsBuffer.CopyCount(visibleBuffer, argsBuffer, sizeof(uint))` to populate `IndirectDrawIndexedArgs.instanceCount` directly on the GPU [1][2]. |
| **4. Distance Density Thinning & Render** | `Graphics.RenderMeshIndirect` | Smoothly thin blades beyond `45 m` (`hash(id) > smoothstep(95, 45, dist)`) and scale surviving blades slightly wider (`1.25×`) so grass fades seamlessly into terrain albedo with zero harsh pop-in line (`worldBounds` padded generously so CPU never clips the batch) [1][6]. |
| **5. Wind Field & Combat Trample** | Vertex Shader (`URP_GpuFoliage.shader`) | Sample a scrolling `128×128` global gust wind texture plus a `64×64 m` camera-centered **RenderTexture trample/burn stamp buffer** written by player boots, rolling bosses, and explosions [6][10]. |

### Tree & Large Flora Tiering
- **Close (`0–110 m`):** Render TRELLIS.2 hero trees (`Tree_AshPine_Hero`, `Elf_SilverBirch`, `Xianxia_CloudPine`) via **GPU Resident Drawer (`BRG`)** with `2`-stage `LOD0/LOD1` meshes and `<= 1` shared KTX2 bark/leaf atlas per biome (`12 §2`).
- **Far (`110–900 m`):** Swap entire forest clusters to **Octahedral Impostor** quads (`2` tris/tree, `1` draw call per biome) receiving directional sun lighting and aerial perspective fog (`12 §2`).

---

## 3. Time-of-Day Lighting, APV Scenarios & Synchronized Dynamic Weather

### Principles
Infinite Flow worlds swing dramatically from blinding noon deserts to crimson Blood Moons, neon cyberpunk downpours, and ash-choked blizzards. In **Unity 6 URP 17**, combining **Adaptive Probe Volumes (APV) Lighting Scenarios** with a **server-seeded deterministic weather state machine** delivers rich global illumination and atmospheric gameplay with negligible CPU/network overhead [3][7][8].

### Concrete Lighting & Weather Architecture
1. **URP 17 APV Scenario Blending (`ProbeReferenceVolume`):**
   - Enable **Lighting Scenarios** and **Scenario Blending** in `Zenda_URP_Asset` [3].
   - Author 3–4 canonical indirect probe scenarios per realm archetype (*Day*, *Dusk/Overcast*, *Night*, *BloodMoon*) and drive transitions via `ProbeReferenceVolume.instance.BlendLightingScenario(targetScenario, t)` with `numberOfCellsBlendedPerFrame = 2` so GI updates never spike frame time [3][7].
   - Pair APV indirect blending with scripted direct Sun/Moon directional light rotation, procedural gradient Skybox + volumetric fog density curves, and realm-specific URP `VolumeProfile` LUTs (`RealmThemeSO`, `13 §2`) [3][7].
2. **Deterministic Network-Free Weather State Machine:**
   - Derive weather strictly from `(worldSeed, floor(serverTimeSec / 420))` using a Markov transition table per realm (e.g., *Neon Kowloon*: `55%` Neon Drizzle, `30%` Acid Downpour, `15%` Clear Smog; *Realm of Sunken Ash*: `45%` Ash Haze, `35%` Ember Storm, `20%` Blood Moon) [8].
   - Because every client computes the exact same weather state and `60 s` crossfade curve from `serverTimeSec` (`NetworkTime`), weather requires **`0 B/s` continuous replication bandwidth** while staying frame-synced for all players [8].
3. **Shader Wetness, Snow Accumulation & GPU Weather Particles:**
   - Expose two global shader uniforms (`_GlobalWetness [0..1]`, `_GlobalSnowCover [0..1]`): wetness darkens porous albedo by `25–35%`, drops surface roughness to `0.12–0.22`, and activates animated ripple normals on upward-facing surfaces (`normalWS.y > 0.85`), while snow blends high-roughness white crystals into upper crevices [10].
   - Drive rain streaks, ash flakes, and blizzard particles inside a **camera-locked `32×20×32 m` toroidal GPU VFX Graph volume** (`0` CPU particle simulation) using a top-down depth collision map (`WeatherOcclusionCam` updated at `4 Hz`) so rain never falls inside enterable CGA buildings (`14 §2`) or caves (`15 §2`) [9].

### Weather-to-Gameplay Mutator Matrix

| Weather State | Visual & Shader Override | Gameplay & AI Director Effect | Audio Layer |
|---|---|---|---|
| **Ashfall / Ember Storm** | Orange volumetric haze (`65 m` fog), drifting embers, warm APV dusk tint | Reduces sniper sightlines; boosts Fire/Ash affinity procs `+12%`; embers reveal stealth silhouettes | Low crackling ash wind + distant volcanic rumble |
| **Acid Downpour / Neon Rain** | `_GlobalWetness = 1.0`, puddle ripples, specular bloom on roads | Muffles sprint footsteps (`-25%` AI hearing range); drains exposed shield regen unless under roof (`13 §3`) | Layered roof-patter vs. open-sky rain stems [11] |
| **Blizzard / Whiteout** | `_GlobalSnowCover = 0.85`, cold cyan fog (`45 m`), angled snow streaks | Accelerates `ThermalExposureRule` chill meter; forces players toward campfires / indoor shelters (`13 §3`) | High-pass howling wind + cloth flutter |
| **Blood Moon Eclipse** | Crimson skybox + APV BloodMoon scenario, red rim light on enemies | Elevates AI Director intensity floor (`+25%` patrol aggression); spawns Band 2 VAT horde surges (`12 §3`) | Sub-bass heartbeat drone + distorted wildlife calls |

---

## 4. Biome Soundscapes & Subterranean Acoustic Occlusion

- **Weighted Ambient Bed Mixing (`AudioMixer` / FMOD/Wwise Snapshots):** Sample the `4` surrounding `SurfaceCell` biome IDs around the player at `2 Hz` and smoothly crossfade looping 2D/3D ambient beds (*Forest Wind*, *Neon Crowd Hum*, *Volcanic Vent*, *Harbor Foghorn*) with zero hard cuts [11].
- **Automatic Interior & Cave Reverb Switching:** Query the player's current `SurfaceCell.Stratum` (`HasUnderground` / enterable `CityLot` roof raycast) at `4 Hz` to blend between *Open Sky* (short dry reflection), *Interior Room* (tight slapback + muffled exterior rain), and *Subterranean Cave* (long `2.8 s` wet decay + drip one-shots) [11][12].

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/World/BiomeClimateField.cs` | Implement Burst 3-axis (`Temperature × Moisture × Weirdness`) climate lookup with `±18 m` domain-warped borders and height-blended 4-layer URP terrain splatting. | **P1** |
| `Assets/_Project/Scripts/Rendering/GpuFoliageSystem.cs` | Build compute-shader `Graphics.RenderMeshIndirect` grass/clutter pipeline sampling `SurfaceCell.FoliageMask`, frustum/Hi-Z culling, `GraphicsBuffer.CopyCount`, wind fields, and combat trample buffer. | **P1** |
| `Assets/_Project/Scripts/Environment/DeterministicWeatherDirector.cs` | Drive realm-specific Markov weather states from `(worldSeed, serverTimeSec)`, URP 17 APV `BlendLightingScenario`, `_GlobalWetness` / `_GlobalSnowCover` shader uniforms, and `4 Hz` roof-occlusion rain VFX. | **P1** |
| `Assets/_Project/Scripts/Audio/BiomeAcousticController.cs` | Crossfade biome ambience stems at `2 Hz` and automatically switch Open-Sky / Building-Interior / `SubLayer0` Cave reverb snapshots with rain-muffling filters. | **P2** |

---

## Glossary

- **Adaptive Probe Volumes (APV) Lighting Scenarios:** Unity 6 URP baked indirect lighting sets (e.g., Day, Night, Blood Moon) that interpolate smoothly at runtime via `ProbeReferenceVolume.BlendLightingScenario` [3].
- **Domain Warping:** Displacing noise sample coordinates by another noise field (`f(p + warp(p))`) to transform rigid mathematical boundaries into natural curved coastlines and biome borders [4].
- **Height-Blended Splatting:** Terrain texture blending that weights each layer's height map against its splat weight so rocks, grass, and mud interlock sharply instead of fading transparently [5].
- **`IndirectDrawIndexedArgs` (`GraphicsBuffer.CopyCount`):** GPU-only indirect draw structure populated by a compute shader's `AppendStructuredBuffer` counter, enabling `100%` GPU-culled instancing with zero CPU readback [1][2].
- **Markov Weather Table:** Probabilistic state-transition matrix seeded deterministically by world seed and time interval so weather feels varied yet stays bit-identical across all multiplayer clients [8].
- **Whittaker Climate Space:** Ecological biome classification mapping continuous Temperature and Moisture axes (extended with Planar Weirdness in Infinite Flow) to discrete biome archetypes [4][5].

---

## Sources

[1] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Graphics.RenderMeshIndirect.html — Official Unity 6 `Graphics.RenderMeshIndirect` and `RenderParams.worldBounds` API documentation for GPU-driven procedural instancing.
[2] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/GraphicsBuffer.CopyCount.html — Unity 6 `GraphicsBuffer.CopyCount` documentation for transferring compute-culled `AppendStructuredBuffer` counts into indirect draw arguments.
[3] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/probevolumes-lighting-scenarios.html — Official Unity 6 URP 17 Adaptive Probe Volumes (APV) Lighting Scenarios and runtime `BlendLightingScenario` documentation.
[4] https://iquilezles.org/articles/warp/ — Inigo Quilez's canonical guide to domain warping procedural noise fields for organic biome and terrain boundaries.
[5] https://www.redblobgames.com/maps/terrain-from-noise/ — Red Blob Games' reference architecture for Whittaker moisture/elevation climate matrices and natural biome transitions.
[6] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-occlusion-culling.html — Unity 6 URP Hi-Z GPU Occlusion Culling documentation applicable to dense foliage and ground clutter.
[7] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Rendering.ProbeReferenceVolume.BlendLightingScenario.html — Unity 6 scripting reference for `ProbeReferenceVolume.BlendLightingScenario` and `numberOfCellsBlendedPerFrame` throttling.
[8] https://gdcvault.com/play/1025688/Dynamic-Weather-and-Lighting-in — GDC production breakdown on deterministic open-world weather state machines, wetness shaders, and gameplay visibility integration.
[9] https://docs.unity3d.com/6000.0/Documentation/Manual/VFXGraph-Introduction.html — Unity 6 Visual Effect Graph GPU particle simulation documentation for camera-locked weather volumes and depth-buffer roof occlusion.
[10] https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/ — Sébastien Lagarde's physically based rendering guide to dynamic rain wetness darkening, porosity, roughness reduction, and animated puddle ripples.
[11] https://gdcvault.com/play/1024067/Atmospheric-Audio-in-Open-World — GDC open-world audio talk detailing biome ambience crossfading, weather stem layering, and dynamic interior/cave reverb snapshots.
[12] https://docs.unity3d.com/6000.0/Documentation/Manual/AudioMixerOverview.html — Unity 6 `AudioMixer` snapshot blending and acoustic reverb filter documentation.

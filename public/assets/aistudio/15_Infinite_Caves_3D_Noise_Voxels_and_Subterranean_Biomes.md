# Infinite Caves: 3D Noise Fields, Burst Marching Cubes & Subterranean Biomes in Unity 6

Traditional 2D heightmaps can never form overhangs, winding tunnels, or stacked subterranean chambers. To support endless underground exploration across Infinite Flow worlds — from *Goblin Dens* and *Azure Wolf Caves* to deep *Bioluminescent Aquifers*, *Magma Obsidian Rifts*, and *Eldritch Flooded Catacombs* — ZendaUnity pairs **layered 3D coherent noise (*Cheese + Spaghetti + Noodle* intersections)** with **Unity 6 Burst-compiled Marching Cubes** (`32×32×32` chunks), **zero-GC `Mesh.SetVertexBufferData` uploads**, **off-thread `Physics.BakeMesh` collision jobs**, and **triplanar URP cave shaders** [1][2][3][5][10].

---

## Key Takeaways

- **Layer 3 Distinct 3D Noise Fields — Never Use Single-Threshold 3D Perlin:** Single-threshold 3D noise creates boring, disconnected Swiss-cheese blobs. Following *Minecraft*'s modern noise-cave breakthrough, combine **Cheese Caves** (low-frequency 3D Simplex open caverns for boss arenas), **Spaghetti & Noodle Tunnels** (ridged 2-field intersections `|NoiseA| + |NoiseB| < eps` for long winding passages), and **Support Pillars** (vertical 2D/3D column noise) to guarantee dramatic, navigable subterranean geography [1][2][3].
- **Use Burst-Compiled Marching Cubes (`32×32×32` Chunks @ `1.5–2.0 m` Voxels) + Off-Thread `Physics.BakeMesh`:** Evaluating `35,937` density samples and Marching Cubes lookup tables in `[BurstCompile]` `IJobFor` using `Unity.Mathematics.noise.snoise` takes **`~0.8–1.6 ms`** on a worker thread, uploads with zero GC via `Mesh.SetVertexBufferData`, and builds `MeshCollider` BVHs off-thread via **`Physics.BakeMesh`** so spelunking never hitches [4][5][8][10].
- **Anchor Cave Entrances to Exact `SurfaceCell` Portals (`HasEntrance` Flag) + Guarantee FPS Walkability:** Carve explicit SDF tunnel tubes from surface `CliffMouth` / `Sinkhole` / `CryptShaft` anchors down into the 3D cave field, flatten cave floors via a subtle gravity-plane bias (`<= 32°` walkable slopes), and enforce **`>= 4.5 m` tunnel ceiling height** (`>= 9.0 m` in Boss Caverns) so first-person jumps and combat cameras never clip [6][9].
- **Use Triplanar URP Rock Shaders + Modular Prefab Dressing:** Procedural Marching Cubes meshes have arbitrary 3D normals and no clean 2D UV unwraps. Apply a **Triplanar PBR + Slope-Moss/Frost URP Shader** (`0` UV stretching on vertical cliffs or arches) and dress the raw rock with TRELLIS.2 modular accents (*Goblin timber supports*, *Azure frost crystals*, *stalactites*, *glowing mushrooms*) via surface-normal ray/density placement [7][11].

---

## 1. The 3D Noise Field Architecture: Cheese, Spaghetti, Noodles & Pillars

### Principles
An infinite cave network needs **rhythm and readability**: tight winding tunnels that suddenly open into breathtaking vaulted caverns, linked by natural rock arches, pillars, and subterranean pools — all evaluated **statelessly at any `(x, y, z)` world coordinate** so server and clients stay 100% deterministic without storing gigabytes of voxel data on disk [1][2][3][4].

### Exact Density Formula (`density(x, y, z) < 0` = Air / Carved Cave)
Evaluate a signed scalar field `D(p)` in `Unity.Mathematics` inside a Burst `IJobFor`:
1. **Cheese Caverns (`D_cheese`) — Large Open Chambers:**
   - Low-frequency 3D Simplex noise (`freq = 0.014`, `2` octaves) stretched slightly vertically (`y * 1.4`) so chambers feel vaulted rather than spherical [1].
   - Carve open where `snoise(p * 0.014) > 0.42` (yields `15–35 m` wide caverns ideal for *Azure Wolf Cave* packs and underground lakes).
2. **Spaghetti & Noodle Tunnels (`D_spaghetti`, `D_noodle`) — Winding Interconnected Passages:**
   - A single 3D noise `|N(p)| < eps` forms hollow 2D *sheets*, not tunnels [2][3].
   - Intersect **two independent seeded 3D noise fields** using sum-of-squares (or Manhattan ridged sum):
     `tunnelField = (snoise(p * f + seedA))^2 + (snoise(p * f + seedB))^2` [2][3].
   - Where `tunnelField < threshold`, two zero-isosurface sheets intersect along a **1D curving tube**!
   - *Spaghetti Tunnels:* `f = 0.022`, `threshold = 0.028` (`5–8 m` wide main combat arteries).
   - *Noodle Tunnels:* `f = 0.048`, `threshold = 0.014` (`3–4 m` tight flanking shortcuts & secret ore veins) [2][3].
3. **Structural Pillars & Flat Floor Bias (`D_pillar`, `D_floor`):**
   - Add tall 2D/stretched-3D vertical pillars (`snoise(x * 0.06, y * 0.01, z * 0.06) > 0.65`) inside Cheese Caverns to create natural combat cover and dramatic silhouettes.
   - Blend a gentle sinusoidal floor-terrace bias (`sin(y * 0.25)`) near tunnel bottoms so floors form stepped walkable ledges (`<= 32°` slope) rather than slick V-shaped crevices where players get stuck [6].
4. **Quest Boss Cavern & Surface Entrance SDF Overrides:**
   - Before finalizing `D(p)`, apply analytical **Signed Distance Field (SDF) smooth-min (`smin`)** carvings for:
     - **Entrance Tunnel SDF:** Smooth capsule from surface `(gx, y_surface, gz)` down to `Layer 0` (`y = -12 m`) so players never hit a sealed wall at a cave mouth.
     - **Boss Arena Dome SDF:** Guaranteed `28 m` diameter × `12 m` tall flat-floored chamber at the exact `(x, z)` coordinate chosen by `RealmMissionGraphGenerator` (`10 §2–3`)!

---

## 2. Isosurface Meshing: Marching Cubes vs. Dual Contouring in Burst

| Criterion | Marching Cubes (Recommended Default) | Dual Contouring (Optional Hard-Edge Mode) |
|---|---|---|
| **Visual Character** | Smooth organic rock, natural caverns, smooth arches, seamless SDF transitions. | Crisp 90° ledges, angular crystalline basalt, sharp man-made mine cuts. |
| **Burst Job Speed (`32³` Chunk)** | **`0.8 – 1.6 ms`** (lookup-table SIMD friendly, zero QEF matrix solves) [4][5]. | `2.2 – 4.5 ms` (requires Hermite gradient + QEF linear solver per active cell) [6]. |
| **Seamless Chunk Stitching** | Sample `(32 + 1)³` corner grid (`1`-voxel overlap); `0` cracks across chunk boundaries. | Requires dual-cell neighbor lookups across `8` adjacent chunks. |
| **Verdict for ZendaUnity** | **Primary Cave Engine** for all organic caverns (*Azure Wolf Cave*, *Fungal Aquifer*, *Magma Rift*). | Reserve carved straight walls for **Modular Dungeon Prefabs** (`SubLayer0` WFC) instead of paying QEF cost. |

### Zero-GC Unity 6 Chunk Pipeline (`CaveChunkMesherJob`)
1. **Chunk Dimensions:** `32 × 32 × 32` voxels at `1.5 m` voxel spacing (`48 m × 48 m × 48 m` world volume per 3D chunk) — keeps triangle count per active cave chunk at **`4,000 – 12,000` tris** (easy for GPU Resident Drawer & Frustum/Hi-Z Culling).
2. **Vertex Welding & Smooth Normals:** Compute smooth analytical surface normals directly from the **3D noise central-difference gradient** (`normalize(float3(D(x+e)-D(x-e), ...))`) inside Burst — eliminating faceted low-poly seams and making chunk borders completely invisible!
3. **Zero-Allocation Upload:** Write straight into `Mesh.MeshDataArray` (`Mesh.AllocateWritableMeshData`) with `SetVertexBufferParams` / `SetIndexBufferParams` and `Mesh.ApplyAndDisposeWritableMeshData`, followed by an asynchronous **`Physics.BakeMesh(meshId, convex: false)`** job on a worker thread before enabling the `MeshCollider` [8][10].
4. **Aggressive Cave Culling:** Only stream 3D cave chunks within a `2`-chunk (`96 m`) radius when the player is within `40 m` of a `HasEntrance` portal or already below `y_surface - 3 m` — costing **`0 ms` CPU / `0 MB` VRAM** while exploring the open surface!

---

## 3. Five Subterranean Cave Biomes & Dressing Rules

Use a low-frequency 3D biome noise (`freq = 0.004`) plus depth `Y` bands to transition seamlessly underground without loading screens:

| Depth Band & Biome | Visual Shader (Triplanar URP) | Local Hazard / Rule | Procedural TRELLIS.2 Dressing (Placed by Surface Normal) |
|---|---|---|---|
| **Shallow (`-8 m` to `-35 m`) — Goblin Timber Mine** | Damp clay + cracked slate rock | Collapsing ceiling gravel + tripwire traps | Floor (`normal.y > 0.8`): `Goblin_HoardPile`, `SpikeBarricade`; Ceiling (`normal.y < -0.7`): `MineSupport_Beam`, hanging lanterns. |
| **Mid (`-25 m` to `-70 m`) — Frost Crystal Cavern *(Azure Wolf Cave)*** | Ice-veined dark basalt + cyan specular rim | Chill slow outside fire sources | Floor: `Wolf_FrostCrystal_Spire`, `Ribcage_BoneArch`; Ceiling: `Wolf_Stalactite_CeilingCluster`. |
| **Mid (`-30 m` to `-85 m`) — Bioluminescent Fungal Aquifer** | Wet moss limestone + water-line caustics | Flooded lower basins (`y < localWaterTable`) requiring swim/breath | Floor: `Goblin_GlowMushroom_Cluster`, giant lily/spore caps; Underwater: `Bubble_Vent_Chimney`, `Kelp_Lantern`. |
| **Deep (`-70 m` to `-140 m`) — Magma Obsidian Rift** | Charred obsidian + glowing lava fracture triplanar mask | Thermal ember damage near lava pools | Floor: `Obsidian_Obelisk`, `Magma_Brazier`; Walls (`|normal.y| < 0.3`): protruding basalt ribs & chains. |
| **Abyssal (`-100 m+`) — Eldritch Flooded Catacomb** | Barnacle-encrusted ancient stone + cold cyan fog | Sanity (`SAN`) drain outside ward lanterns | Floor: `Shrine_Sunken_Obelisk`, `Broken_Column_Ruin`; Hybrid bridge into modular `SubLayer1–2` WFC dungeon vaults! |

### Normal-Driven Prop Placement (Zero Floating Props)
During the same Burst chunk job, iterate over emitted Marching Cubes triangles and hash `(chunkSeed, triIdx)` to emit deterministic **Prop Spawn Points** filtered strictly by triangle normal:
- **Floor Props (`normal.y >= 0.82`):** Mushrooms, crystal clusters, camp braziers, ore nodes, enemy patrol waypoints.
- **Wall Props (`|normal.y| <= 0.25`):** Torch sconces, glowing vein clusters, wall vines, hanging mine rails.
- **Ceiling Props (`normal.y <= -0.78`):** Stalactites, glowing spore tendrils, hanging bone cages.

---

## 4. Subterranean Lighting & Performance Guardrails

- **No Unlimited Real-Time Point Lights:** URP Forward+ handles many punctual lights gracefully, but placing `80` shadow-casting torches in a cave still destroys shadow-atlas fill rate. Give ambient crystals/mushrooms **emissive shader glow + non-shadow-casting Forward+ point lights** (`range <= 12 m`, culled at `45 m`), reserving shadow casting strictly for the player's flashlight/torch and key boss arena braziers [11][12].
- **Triplanar Shader Optimization:** Use **3-tap Triplanar** (`XY`, `XZ`, `YZ` projections blended by `pow(abs(worldNormal), 4)`) with packed `KTX2` texture arrays (`Albedo+Height` + `Normal+Roughness`), avoiding expensive 9-tap parallax loops on cave rock [7][11].
- **3D NavMesh / Waypoint Connectivity:** Bake localized `NavMeshSurface` tiles asynchronously per active cave chunk (`agentMaxSlope = 36°`, `agentHeight = 2.2 m`) so *Azure Wolves* and *Goblins* navigate curved Marching Cubes ledges without walking into solid rock [12].

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/World/CaveDensityField.cs` | Implement stateless Burst 3D density sampler combining Cheese caverns, 2-field ridged Spaghetti/Noodle tunnel intersections, vertical pillars, and analytical SDF entrance/boss-arena carvings. | **P1** |
| `Assets/_Project/Scripts/World/CaveChunkMesherJob.cs` | Build `[BurstCompile]` `32³` Marching Cubes mesher with analytical gradient normals, `Mesh.AllocateWritableMeshData` zero-GC uploads, and worker-thread `Physics.BakeMesh` collision jobs. | **P1** |
| `Assets/_Project/Shaders/URP_CaveTriplanar.shader` | Author 3-tap URP Forward+ Triplanar PBR shader blending 5 subterranean biome rock/ice/moss/magma palettes by depth + slope normal with zero UV stretching. | **P1** |
| `Assets/_Project/Scripts/World/CavePropScatterJob.cs` | Emit deterministic floor (`n.y >= 0.82`), wall (`|n.y| <= 0.25`), and ceiling (`n.y <= -0.78`) TRELLIS.2 prop transforms straight from Marching Cubes triangles into GPU Resident Drawer instancing. | **P2** |

---

## Glossary

- **Cheese / Spaghetti / Noodle Caves:** Layered 3D noise cave taxonomy popularized by *Minecraft 1.18* — low-frequency caverns (`Cheese`) interconnected by ridged two-noise intersection tubes (`Spaghetti`/`Noodle`) [1][2][3].
- **Marching Cubes:** Isosurface extraction algorithm that converts a 3D scalar density grid into a smooth triangulated mesh via a 256-case lookup table [4][5].
- **Signed Distance Field (SDF) Smooth-Min (`smin`):** Analytical mathematical blending operator used to smoothly carve guaranteed surface entrances and boss chambers into procedural noise rock [6].
- **Triplanar Mapping:** World-space shader projection (`XY`, `XZ`, `YZ` blended by surface normal) that textures arbitrary 3D voxel cave meshes without UV seams or stretching [7].

---

## Sources

[1] https://minecraft.wiki/w/Noise_cave — Technical breakdown of *Minecraft*'s Cheese, Spaghetti, and Noodle 3D noise cave generators and subterranean aquifers.
[2] https://www.youtube.com/watch?v=CSa5O6knuwI — Henrik Kniberg's engineering deep-dive on *Minecraft 1.18* multi-noise 3D density fields and ridged cave tunnel intersections.
[3] https://www.redblobgames.com/maps/terrain-from-noise/ — Amit Patel's mathematical reference on coherent noise layering, ridged multifractals, and gradient slopes.
[4] https://paulbourke.net/geometry/polygonise/ — Paul Bourke's canonical Marching Cubes lookup tables, edge interpolation, and gradient normal specification.
[5] https://github.com/Unity-Technologies/Unity.Mathematics — Official `Unity.Mathematics` SIMD library (`noise.snoise`, `noise.cnoise`) for Burst-compiled 3D density jobs.
[6] https://iquilezles.org/articles/distfunctions/ — Inigo Quilez's reference on analytical 3D Signed Distance Functions (capsules, domes, and polynomial smooth-min `smin`) for carving deterministic cave entrances and boss arenas.
[7] https://bgolus.medium.com/normal-mapping-for-a-triplanar-shader-10bf39dca05a — Ben Golus's definitive guide to artifact-free Triplanar PBR normal mapping in Unity URP shaders.
[8] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Mesh.AllocateWritableMeshData.html — Unity 6 zero-GC `MeshDataArray` / `SetVertexBufferData` API for streaming procedural chunks from Burst jobs.
[9] https://www.youtube.com/watch?v=M3iI2l0ltbE — Sebastian Lague's *Marching Cubes* cave generation reference demonstrating density fields, chunk stitching, and surface-normal shading in Unity.
[10] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Physics.BakeMesh.html — Unity 6 off-thread `Physics.BakeMesh` C# Job documentation for zero-hitch voxel `MeshCollider` generation.
[11] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/rendering/forward-plus-rendering-path.html — Unity 6 URP Forward+ light-clustering manual for supporting dense bioluminescent/torch lighting inside caves.
[12] https://docs.unity3d.com/Packages/com.unity.ai.navigation@2.0/manual/index.html — Unity AI Navigation documentation for asynchronous per-chunk `NavMeshSurface` baking across subterranean terrains.

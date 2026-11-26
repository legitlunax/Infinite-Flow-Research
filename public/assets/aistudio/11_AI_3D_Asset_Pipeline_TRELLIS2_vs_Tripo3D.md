# AI 3D Asset Pipeline: Microsoft TRELLIS.2 vs. Tripo3D for ZendaUnity

This research guide defines **which 3D models ZendaUnity / Infinite Flow needs to generate**, **whether each asset belongs in Microsoft TRELLIS.2, Tripo3D, or a Procedural Trim-Sheet hybrid**, and **how to process every `.glb` and `.fbx` cleanly into `Unity 6000.6.7f1` (`URP 17.6.0`, `glTFast 6.21.0`, GPU Resident Drawer)** without bloating VRAM or breaking animation rigs [1][2][3][7][10].

---

## Key Takeaways

- **Split Generation by Rigging & Topology, Not Brand Loyalty:** Use **Microsoft TRELLIS.2** (open-source 4B O-Voxel) for **static environment heroes, open/hollow faction camp pieces, thin fabrics/foliage, weapons, and props** with native PBR opacity/metallic/roughness [1][2][3]. Use **Tripo3D** (Tripo 2.5/3.0 + Quad Smart Mesh + Auto-Rigging) for **rigged characters, Orc/Goblin/Wolf/Boss creatures, and `T6` Transformation Forms** that require clean quad edge-flow and `Unity Humanoid` skeletons [5][6][7].
- **Never Generate Raw Flat `4m × 3m` City Walls with Unique AI Textures:** Generating `124` separate unique-UV wall meshes creates `124+` unique 2K texture sets that explode VRAM and defeat Unity 6's GPU Resident Drawer (`BRG`). Build flat structural shells procedurally (or snap-re-UV them) onto shared **`512 px/m` URP Trim Sheets**, and spend **TRELLIS.2** budget on sculpted **hero architectural accents, faction camp modules, and unique props** [9][10][12].
- **Ship Milestone 1 (`T5`–`T7` Vertical Slice) with `125` Active Models — Not All `226` Upfront:** Lock initial production to **Hub (`14`) + 3 Quest Camp/Shrine Sets (`26`) + Core Mobs/Bosses/T6 (`15`) + Weapons/Relics (`18`) + Era 2 Heroes (`16`) + Base Biome (`20`) + `16` Active Trim Shells**, expanding into Eras 1/3/4/5 and extra factions only after the core extraction loop passes blind playtesting [10][14].
- **Enforce an Automated Blender + `gltfpack` Quality Gate:** Raw TRELLIS.2 O-Voxel meshes (`40k–150k` tris) and raw Tripo3D exports must pass through headless decimation, `(0,0,0)` corner-pivot snapping, `LOD0/LOD1/LOD2` generation, primitive box/convex colliders, and **Meshopt + KTX2 UASTC** compression (`65–85%` smaller disk & VRAM footprint) before entering Unity Addressables [8][10][11][12].

---

## 1. Tool Routing Matrix: TRELLIS.2 vs. Tripo3D vs. Procedural Trim

### Principles
Microsoft **TRELLIS.2** and **Tripo3D** solve fundamentally different 3D bottlenecks. TRELLIS.2's **Omni-Voxel (O-Voxel)** sparse 3D VAE (`16×` downsampling, `512^3`–`1536^3` grids) excels at arbitrary, non-manifold, open-surface, and hollow geometry (banners, thatched roofs, bone cages, market awnings, leaves) with native Albedo, Roughness, Metallic, and Opacity PBR maps [1][2][3][4]. However, it outputs dense triangulated meshes with **no skeleton, no quad edge-loops, and no animation clips** [1][3]. Conversely, **Tripo3D** specializes in game-ready **quad-dominant topology** (`Tripo P2` / Smart Mesh polygon budgets), **AI auto-rigging** (`Unity Humanoid`, Mixamo, quadruped), skin-weight binding, and starter `.fbx` motion libraries [5][6][7].

### Decision Matrix & Numbers

| Asset Class | Primary Tool | Export Format | Target LOD0 Tris | Texture / Material Strategy | Why This Route Wins |
|---|---|---|---:|---|---|
| **Faction Camp Heroes & Lairs** *(Orc gates, watchtowers, Goblin mine frames, Wolf crystal spires)* | **TRELLIS.2** (`1024^3`) | `.glb` (`glTFast`) | `1,500 – 4,500` | Baked `1024²`–`2048²` KTX2 PBR (`Albedo + MR + Normal`) | O-Voxel handles open palisades, hanging hides, ribcage arches, and hollow huts cleanly at zero per-asset cloud fee [1][2][4]. |
| **Rigged Monsters, Bosses & `T6` Forms** *(Orcs, Goblins, Azure Wolf Alpha, Transformation Cards)* | **Tripo3D** (`Quad + Auto-Rig`) | `.fbx` (Humanoid / Generic) | `6,000 – 14,000` *(Bosses `<= 22k`)* | `1024²`–`2048²` BC7/ASTC PBR (`<= 4` bone weights/vert) | Quad topology bends cleanly at knees/shoulders; built-in `Unity Humanoid` rig & starter combat animations cut rigging time by `80%` [5][6][7]. |
| **First-Person Melee Weapons & Relics** *(Longsword, Orc Greataxe, Spirit Crystal, Relic Chalice)* | **TRELLIS.2** (`1024^3`–`1536^3`) | `.glb` (socketed prefab) | `1,800 – 4,000` | `1024²` KTX2 PBR + Emissive mask | High silhouette sharpness for close-up viewmodels; metallic/roughness PBR relights accurately in URP Forward+ [2][3]. |
| **First-Person Firearms** *(Carbine, Shotgun, Marksman Rifle, Revolver)* | **Tripo3D** *(Hard-Surface Quad)* + Blender Split | `.fbx` (multi-part) | `3,500 – 7,500` | `2048²` PBR (`Receiver`, `Mag`, `Bolt` separated) | Cleaner hard-surface quad bevels make slicing detachable magazines, bolts, and triggers for reload animations fast in Blender [5][10]. |
| **Architectural Adornments & Accents** *(Gargoyles, Gothic tracery, chimneys, lanterns, signs)* | **TRELLIS.2** (`512^3`–`1024^3`) | `.glb` (`Meshopt + KTX2`) | `600 – 2,000` | Shared `2048²` Atlas or `1024²` KTX2 | Open railings, cloth awnings, and carved crests leverage O-Voxel's open-surface strength [1][4]. |
| **Structural Modular Shells** *(`4m × 3m × 0.4m` flat walls, floors, stairs, road tiles)* | **Procedural / Blender Base** + **Trim Sheet** | `.glb` / `.fbx` | `120 – 900` | Shared `512 px/m` `2048²` Trim Sheet (`URP_ModularTrimDOTS`) | Guarantees exact `0.00 m` grid snap, `(0,0,0)` corner pivots, and single-draw-call GPU Resident Drawer batching across all 8 realms [9][12][13]. |

### Common Pitfalls & Anti-Patterns
- **Generating Animated Creatures in TRELLIS.2 Without Retopology:** Feeding a raw `120k`-triangle O-Voxel Orc into Mixamo or Blender Rigify produces jagged shoulder tearing and broken automatic heat-weighting. Always route characters through **Tripo3D Quad + Auto-Rig** (or QuadriFlow retopology if sculpting custom bosses) [5][6][10].
- **Generating Modular City Walls with Unique Baked UVs:** `124` unique `2048²` PBR wall texture sets consume `> 2.4 GB` of VRAM uncompressed and shatter `BatchRendererGroup` instancing. Keep structural planes on shared trim sheets [9][12].
- **Using `1536^3` TRELLIS.2 Resolution for Distant Props:** `1536^3` takes `~60 s` on an H100 (and minutes on consumer GPUs) [4]. Reserve `1536^3` strictly for first-person hero weapons and the Main God Hub centerpiece; generate camp props and adornments at `512^3`–`1024^3` [3][4].

---

## 2. Complete ZendaUnity / Infinite Flow 3D Model Manifest

Every model below maps directly to the **Main God Space (`主神空间`) Hub**, the **Quest-Driven Faction Camps (`10 §3`)**, the **Combat & `T6` Transformation Roster (`04`, `07`, `09`)**, and the **5 Architectural Era Kits (`ProjectTips.md`)**.

### Bucket A: Main God Hub & Extraction Core (`14` Models — Milestone 1)
- **Primary Tool:** **TRELLIS.2** (`.glb`, `1024^3` hero / `512^3` props) · **LOD0 Budget:** `1,200 – 5,000 tris`
- **Models Needed:**
  1. `Hub_MainGod_CentralOrb` (floating faceted light sphere + rings, emissive core shader)
  2. `Hub_Exchange_TerminalPedestal` (Bloodline & Transformation Card shop kiosk)
  3. `Hub_RealmPortal_Archway` (`8m` tall runic gateway frame with portal shader plane)
  4. `Hub_SafeStash_VaultChest` (persistent ACID `HubStash` terminal chest)
  5. `Hub_TrainingDummy_Target` (`TrainingDummyTarget.cs` destructible/parry-feedback dummy)
  6. `Hub_ContractBoard_Monolith` (World Seed & Heat mutator selection slab)
  7. `Realm_ExtractionBeacon_Pillar` (sky-beam activation spire + ring)
  8. `Realm_FieldCampfire_ReviveAltar` (unlocked when clearing an Orc Village)
  9. `Realm_ClueTablet_Pedestal` (world-state lore tablet revealing Hidden Shrine)
  10. `Realm_Teleport_PadPlate` (`4m × 4m` inlaid stone spawn pad)
  11. `Hub_Sanctuary_Brazier` (warm focal lighting anchor)
  12. `Hub_Waystone_Signpost` (diegetic navigation marker)
  13. `Realm_BossGate_SealBarrier` (runic energy door frame for boss arenas)
  14. `Realm_LootDrop_SatchelBag` (world pickup bag for extracted relics)

### Bucket B: Quest-Driven Faction Camps & Lairs (`26` Models — M1/M2)
- **Primary Tool:** **TRELLIS.2** (`.glb`, `1024^3` snapped to `4.0 m` Jigsaw sockets) · **LOD0 Budget:** `800 – 4,500 tris`
- **Orc Village Camp Kit (`9` models — M1):**
  - `Orc_Gate_TuskArch` *(road-facing Jigsaw entry socket)*, `Orc_Palisade_Wall_4m`, `Orc_Palisade_CornerPost`, `Orc_Watchtower_Timber` *(2-story archer platform)*, `Orc_WarTotem_Altar` *(objective target)*, `Orc_Chieftain_Longhouse` *(open-front hollow tent/timber hall)*, `Orc_HideTent_Small`, `Orc_BoneBrazier_Fire`, `Orc_BlackSmoke_SignalPyre` *(toggled off on camp clear)*.
- **Goblin Den Subterranean Kit (`8` models — M1):**
  - `Goblin_CliffMouth_TimberFrame` *(Surface → `SubLayer0` entrance)*, `Goblin_BurrowTunnel_Arch_4m`, `Goblin_MineSupport_Beam`, `Goblin_Shaman_TotemCluster`, `Goblin_HoardPile_CratesBarrels`, `Goblin_SpikeBarricade_Low`, `Goblin_WallTorch_Sconce`, `Goblin_GlowMushroom_Cluster`.
- **Azure Wolf Cave Kit (`5` models — M1):**
  - `Wolf_FrostCrystal_Spire` *(diegetic cyan landmark)*, `Wolf_Ribcage_BoneArch`, `Wolf_FrostBoulder_Cluster` *(3 variants baked into 1 kit)*, `Wolf_AlphaDen_IceAltar`, `Wolf_Stalactite_CeilingCluster`.
- **Sunken Shrine Hidden Site Kit (`4` models — M2):**
  - `Shrine_Sunken_Obelisk`, `Shrine_Submerged_AltarCore`, `Shrine_BarnaclePillar_Ruined`, `Shrine_KelpLantern_Post`.

### Bucket C: Rigged Monsters, Bosses & `T6` Transformation Forms (`18` Models — M1/M2)
- **Primary Tool:** **Tripo3D** (`Quad Smart Mesh` + `AI Auto-Rigging`, `.fbx`) · **LOD0 Budget:** `6,000 – 14,000 tris` *(World Bosses `16k–22k`)*
- **Orc Warband (`3` Humanoid FBX — M1):** `Orc_Grunt_Melee` (sword/shield swarmer), `Orc_Archer_Skirmisher` (bow/javelin ranged), `Orc_Chieftain_Elite` (heavy cleaver + parryable red-focus slams).
- **Goblin Pack (`3` Humanoid FBX — M1):** `Goblin_Scrapper` (fast dagger flanker), `Goblin_Slinger` (low-HP skirmisher), `Goblin_Shaman_Healer` (totem/buff support caster).
- **Beasts & Bosses (`4` Quadruped/Boss FBX — M1):** `Azure_Wolf_Pack` (agile quadruped), `Azure_Wolf_Alpha_Boss` (oversized frost-maned quadruped boss), `IgnisVael_Dragon_Boss` *(Tripo3D base sculpt + Blender wing/tail bone polish for `DragonBossVisualRig.cs`)*, `Monolith_Golem_Elite` (armored stone bruiser).
- **Player & `T6` Transformation Card Forms (`5` Humanoid FBX — M1/M2):** `Reincarnator_BaseAvatar` (first-person arms + third-person multiplayer body), `T6_ShadowWraith_Form`, `T6_CrimsonValkyrie_Form`, `T6_IronJuggernaut_Form`, `T6_FrostLycan_Form`.
- **Multi-Realm Expansion Factions (`3` Humanoid FBX — M2):** `Undead_CryptKnight`, `Spectral_SpiritMonk`, `Abyssal_ImpBomber`.

### Bucket D: First-Person Weapons, Viewmodels & Extraction Relics (`18` Models — M1)
- **Melee Weapons (`6` models — `TRELLIS.2` `1536^3` → `.glb`, `1,800 – 4,000 tris`):**
  - `Melee_Starter_Longsword`, `Melee_OrcCleaver_Greataxe`, `Melee_Frostfang_Katana`, `Melee_Runic_Warhammer`, `Melee_Spirit_TwinDaggers`, `Melee_Dragonbone_Halberd`.
- **Firearms (`6` models — `Tripo3D` Quad Hard-Surface + Blender Mag/Bolt Split → `.fbx`, `3,500 – 7,500 tris`):**
  - `Gun_Tactical_Carbine`, `Gun_Pump_CombatShotgun`, `Gun_Bolt_MarksmanRifle`, `Gun_Revolver_Sidearm`, `Gun_Runic_PlasmaSMG`, `Gun_Heavy_GrenadeLauncher`.
- **Loot & Extraction Relics (`6` models — `TRELLIS.2` `512^3` → `.glb`, `400 – 1,200 tris`):**
  - `Relic_SpiritVein_Crystal`, `Relic_Sunken_Chalice`, `Relic_Bloodline_GeneVial`, `Relic_T6_CardSlab`, `Relic_Runic_SupplyCrate`, `Relic_BossCore_Orb`.

### Bucket E: 5 Architectural Era Kits (`68` TRELLIS.2 Heroes + `56` Trim-Sheet Base Shells = `124` Models — M1–M3)
Instead of generating all `124` architectural pieces from `ProjectTips.md` as raw AI meshes, divide every Era Kit cleanly into **two production tracks**:
1. **Structural Base Shells (`56` models — Procedural / Blender Box Kit + Shared `512 px/m` Trim Sheets):** All flat solid walls, standard window cutouts, floor slabs, roof slopes, hip/valley corners, concrete panels, and glass curtain walls. Guarantees airtight `4.0 m × 3.0 m × 0.4 m` grid alignment and single-material GPU Resident Drawer instancing [9][12].
2. **Sculpted Hero Accents & Adornments (`68` models — `TRELLIS.2` `512^3`–`1024^3` `.glb`):**
   - **Milestone 1 (`Era 2 Medieval` — `16` TRELLIS.2 heroes):** Gothic rose window tracery, oak plank door, iron-bound church door, brick chimney, iron wall sconce, timber balcony railing, cloth market awning, hanging tavern sign, stone buttress, carved support corbel, wooden shutter frame, dormer window, ridge crest, barrel/crate cluster, stone plinth corner, arched doorway lintel.
   - **Milestone 2 (`Era 1 Ancient` + `Era 5 High-Tech` — `28` TRELLIS.2 heroes):** Gargoyle/guardian statue, carved relief portal, fire brazier, broken rubble cap, obelisk spire, stone lattice grille, moss/vine overhang; revolving glass lobby door, holo-billboard frame, rooftop spire, exterior elevator shaft, plaza bollard/bench set, skybridge truss.
   - **Milestone 3 (`Era 3 Industrial` + `Era 4 Modern` — `24` TRELLIS.2 heroes):** Cast-iron corner column, wrought-iron fire escape, rooftop water tower, brick smokestack, streetlamp bracket, ornamental pediment; HVAC/AC unit, ventilation duct, satellite dish, roll-up garage shutter, concrete planter box, security door.

### Bucket F: Biome Foliage, Rocks & World Infrastructure (`20` Models — M1/M2)
- **Primary Tool:** **TRELLIS.2** (`.glb` with alpha/opacity leaves & bark PBR) + **Octahedral Impostor LOD3** · **LOD0 Budget:** `800 – 3,500 tris`
- **Models Needed:** `Tree_AshPine_Hero` (×2), `Tree_DeadOak_Gnarled` (×2), `Tree_ElfCanopy_Spiral` (M2), `Rock_BasaltCliff_Cluster` (×4), `Rock_MossyBoulder_Set` (×3), `Infra_StoneBridge_Arch4m`, `Infra_WoodenPier_4m`, `Infra_BubbleVent_Chimney`, `Infra_Roadside_Waystone`, `Prop_SupplyCart_Wreck`, `Prop_BrokenColumn_Ruin`, `Prop_Camp_CrateStack`, `Foliage_FernBush_CardCluster` (×2).

---

## 3. Prompting & Concept Discipline for Game-Ready AI 3D

### Concrete Techniques
1. **Image-to-3D Beats Raw Text-to-3D for Visual Consistency:** Always generate a clean, neutral-lit orthographic concept sheet (white/neutral grey studio background, zero dramatic rim lighting or baked shadows) before feeding into **TRELLIS.2** or **Tripo3D** [3][5]. Baked shadows in AI albedo textures look broken under Unity 6's dynamic `DayNightCycleController` [2][3].
2. **Tripo3D Character A-Pose Rules (Preventing Broken Rigs):**
   - Prompt every humanoid creature (`Orc_Grunt_Melee`, `Goblin_Scrapper`, `T6` Forms) in a **strict symmetrical A-Pose**, legs shoulder-width apart, arms `35°–45°` away from the torso, **empty hands** (never fuse weapons into character hands — socket melee/gun prefabs onto `RightHandSocket` in Unity!), and **no floor-length cloaks touching legs** [6][7].
   - For quadrupeds (`Azure_Wolf_Pack`, `Azure_Wolf_Alpha_Boss`), prompt a **neutral standing side-3/4 profile** with all 4 paws clearly separated so Tripo3D's skeleton solver separates front/hind limbs cleanly [6][7].
3. **TRELLIS.2 Modular Alignment Rules:**
   - Frame architectural hero pieces dead-center front-orthographic with an explicit aspect ratio matching `4:3` (`4.0 m × 3.0 m`) or `1:1` (`4.0 m × 4.0 m`), and specify **"game-ready modular prop, flat base sitting on ground plane, clean silhouette"** [1][4].
4. **Firearms Split Strategy:**
   - Generate the firearm silhouette in **Tripo3D** (`Quad` mode), then spend `5 minutes` in Blender separating `Magazine`, `Bolt/ChargingHandle`, and `Trigger` into child sub-meshes with clean local pivots so `FirstPersonViewmodelAnimator.cs` can animate reloads and recoil kicks [5][10].

---

## 4. Automated Post-Processing Pipeline (TRELLIS.2 & Tripo3D → Unity 6)

### Concrete Pipeline Steps
1. **TRELLIS.2 Static Asset Path (`Tools/process_trellis_asset.py`):**
   - *Step 1 (Blender Headless CLI):* Import `.glb` → weld double vertices → decimate to target LOD0 (`600–4,500 tris`), LOD1 (`50%`), LOD2 (`20%`) → normalize scale to exact metric bounds (`4m × 3m` or prop meter height) → translate pivot to bottom-center (props) or bottom-left-back `(0,0,0)` (modular walls) → generate `<= 8` primitive box/convex-hull colliders [8][10].
   - *Step 2 (`gltfpack` Compression):* Run `gltfpack -i cleaned.glb -o final.glb -cc -tc -si 1.0` to apply **Meshopt** vertex/index compression and **BasisU / KTX2 UASTC** GPU-native supercompressed textures (`65–85%` smaller files and zero runtime PNG decompression hitches in `glTFast 6.21.0`) [8][11].
   - *Step 3 (Unity 6 Importer):* `AssetPostprocessor` auto-attaches `LODGroup` (with `LODCrossFade` disabled for GPU Resident Drawer compatibility) and assigns `URP_ModularTrimDOTS.shader` where applicable [10][12][13].
2. **Tripo3D Rigged Character Path (`Tools/process_tripo_character.py`):**
   - *Step 1 (Export from Tripo3D):* Enable **Quad Topology**, cap target polycount (`8k–12k` standard mob, `18k` boss), select **`Unity Humanoid`** rig preset, export `.fbx` with PBR textures [5][6][7].
   - *Step 2 (Blender Weight Sanitization):* Run `Limit Total` to **`<= 4` bone weights per vertex** (required for Unity URP GPU Skinning), smooth shoulder/hip weights, verify root bone sits at `(0, 0, 0)` facing `+Z`, and verify `RightHand` / `Head` / `Chest` attachment sockets [10].
   - *Step 3 (Unity 6 `ModelImporter`):* Set `Animation Type = Humanoid` (or `Generic` for wolves/dragons), `Optimize Game Objects = true`, cap textures to `1024²` (standard mobs) or `2048²` (bosses & `T6` forms) using `BC7` (PC) / `ASTC 6x6` (mobile), and wire directly into shared `MonsterBrain` / `DragonBossVisualRig` animator controllers [10][14].

---

## 5. Phased Production Budget (Avoiding the Solo-Dev Asset Trap)

| Milestone | Scope | TRELLIS.2 Models | Tripo3D Rigged Models | Trim-Sheet Shells | Total | Target Gate |
|---|---|---:|---:|---:|---:|---|
| **M1: Vertical Slice (`T5`–`T7`)** | Main God Hub (`14`) + Orc Village (`9`) + Goblin Den (`8`) + Wolf Cave & Shrine (`9`) + Melee/Relics (`12`) + Biome Props (`20`) + Era 2 Heroes (`16`) + Core Mobs/Bosses/T6 (`15`) + Guns (`6`) + Base Trim Shells (`56` shared) | `88` | `21` | `56` *(16 M1 active)* | **`165`** *(125 M1 active)* | Playable Hub → Realm → Camp Clear → Boss → Extract loop |
| **M2: Multiverse Realms (`+3` Realms)** | Era 1 Ancient & Era 5 High-Tech Heroes (`28`) + Multi-Realm Expansion Factions & Bosses (`9`) | `28` | `9` | *(reuses shared shells)* | **`37`** | 4 distinct Infinite Flow Realms sharing 1 trim-sheet pipeline |
| **M3: Full 5-Era Catalog** | Era 3 Industrial Brick & Era 4 Brutalist Concrete Hero Adornments (`24`) | `24` | `0` | *(reuses shared shells)* | **`24`** | Complete 5-Era Infinite Flow multiverse library |
| **Grand Total** | Full ZendaUnity / Infinite Flow Production | **`140`** | **`30`** | **`56`** | **`226`** | Start with the core M1 slice before expanding to all 5 eras |

---

## 6. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Data/AssetManifest.json` | Lock the `226`-model **ZendaUnity Asset Manifest** (`140` TRELLIS.2 `.glb` props/camps/heroes, `30` Tripo3D `.fbx` rigged creatures/guns, `56` shared trim-sheet shells) with M1 vertical-slice gating before batch generation. | **P0** |
| `Tools/process_trellis_asset.py` | Automate headless Blender decimation (`LOD0/1/2`), `(0,0,0)` pivot snapping, box collider generation, and `gltfpack -cc -tc` (Meshopt + KTX2) for every TRELLIS.2 `.glb`. | **P1** |
| `Assets/_Project/Editor/AIAssetPostprocessor.cs` | Enforce Unity 6 `ModelImporter` rules (`optimizeMesh`, `optimizeGameObjects`, `<= 4` bone weights, `1024²`/`2048²` KTX2/BC7 caps, GRD-safe `LODGroup`s) automatically on import. | **P1** |
| `Assets/_Project/Prefabs/Factions/` | Assemble the `OrcVillage`, `GoblinDen`, and `AzureWolfCave` Jigsaw prefabs (`22` TRELLIS.2 modules) + `10` Tripo3D rigged enemies (`Orc`, `Goblin`, `AzureWolf`, `IgnisVael`) wired to `MonsterBrain` and `CombatTokenCoordinator`. | **P2** |

---

## Glossary

- **BasisU / KTX2 (UASTC):** GPU-native supercompressed texture container decoded directly into VRAM formats (`BC7`/`ASTC`) with zero CPU PNG hitching via `glTFast` [8][11].
- **Meshopt (`gltfpack`):** Geometry compression and vertex-cache optimization pass shrinking `.glb` mesh buffers by `65–85%` [8][11].
- **O-Voxel (Omni-Voxel):** Microsoft TRELLIS.2's field-free sparse 3D representation supporting open surfaces, hollow interiors, non-manifold meshes, and native PBR channels [1][2][4].
- **Quad Smart Mesh (`Tripo P2`):** Structured four-sided polygon topology generated by Tripo3D so skeletal joints deform smoothly without triangle-soup pinching [5][6].
- **Trim Sheet (`512 px/m`):** A single shared multi-band PBR texture atlas reused across dozens of procedural architectural walls/floors to preserve Unity 6 GPU Resident Drawer batching [9][12].

---

## Sources

[1] https://github.com/microsoft/TRELLIS — Microsoft TRELLIS / TRELLIS.2 open-source 4B-parameter image-to-3D repository and O-Voxel architecture overview.
[2] https://huggingface.co/microsoft/TRELLIS.2-4B — Microsoft TRELLIS.2-4B model card detailing Sparse 3D VAE (`16×` downsampling), native PBR (Base Color, Roughness, Metallic, Opacity), and `.glb` export.
[3] https://microsoft.github.io/TRELLIS.2/ — Official TRELLIS.2 project page documenting `512^3`–`1536^3` generation speeds, open surfaces, non-manifold geometry, and hollow internal structures.
[4] https://www.cinevva.com/blog/trellis-2-unity-gltfast — Technical walkthrough of TRELLIS.2 `.glb` PBR material import and real-time relighting inside Unity via `glTFast`.
[5] https://www.tripo3d.ai/features — Official Tripo3D platform overview covering Tripo 2.5/3.0 text/image-to-3D, `Tripo P2` native quad-mesh topology, polygon count control, and PBR texture synthesis.
[6] https://www.tripo3d.ai/blog/ai-auto-rigging-unity — Tripo3D auto-rigging guide covering instant skeleton placement, skin weights, and `Unity Humanoid` / Mixamo preset export.
[7] https://www.tripo3d.ai/blog/export-fbx-glb-game-engines — Tripo3D animation library, text-to-motion clips, and `.fbx` vs. `.glb` export recommendations for Unity and Unreal Engine.
[8] https://github.com/zeux/meshoptimizer — `gltfpack` and `meshoptimizer` CLI documentation for `-cc` Meshopt compression, `-tc` KTX2 BasisU texture encoding, and automated LOD simplification.
[9] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/gpu-resident-drawer.html — Unity 6 URP GPU Resident Drawer (`BatchRendererGroup`) manual detailing single-material instancing and `LODGroup` constraints.
[10] https://docs.unity3d.com/6000.0/Documentation/ScriptReference/AssetPostprocessor.html — Unity 6 `AssetPostprocessor` & `ModelImporter` API reference for automated mesh optimization, `optimizeGameObjects`, and humanoid avatar setup.
[11] https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.21/manual/index.html — Unity `glTFast 6.21` manual for runtime and editor loading of Meshopt and KTX2-compressed `.glb` assets.
[12] https://docs.unity3d.com/6000.0/Documentation/Manual/batch-renderer-group-writing-shaders.html — Unity 6 guide to `UNITY_ACCESS_DOTS_INSTANCED_PROP` shaders for sharing one trim-sheet material across multiple Infinite Flow realms.
[13] https://www.gdcvault.com/play/1025610/ — GDC environment art talk on `4m × 3m` modular metric envelopes, `(0,0,0)` corner pivots, and `512 px/m` PBR trim sheets.
[14] https://docs.unity3d.com/6000.0/Documentation/Manual/ModelingOptimizedCharacters.html — Unity 6 official character optimization documentation (`<= 4` skin weights per vertex, `Optimize Game Objects`, and humanoid retargeting).

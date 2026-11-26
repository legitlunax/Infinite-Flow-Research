# Engineering Best Practices: PCG Architecture, Determinism, Testing Pyramid & LiveOps Safety

Building an ambitious multiplayer Infinite Flow RPG (`Unity 6000.6.7f1`, `URP 17.6.0`, `Netcode.GameObjects 2.14.0`, `16+` procedural worlds, `226` AI-assisted 3D assets) is rarely killed by a single bad algorithm — it fails slowly through **spaghetti `MonoBehaviour` coupling, silent floating-point desyncs, broken YAML scenes, unreviewed asset bloat, and untestable procedural seeds**. This guide consolidates battle-tested **AAA & indie studio engineering best practices** directly into actionable daily rules for ZendaUnity [1][2][4][8].

---

## Key Takeaways

- **Enforce a Strict One-Way `.asmdef` Dependency DAG & Pure-Domain Separation:** Keep `100%` of procedural math, loot tables, damage buckets, and spatial placement solvers inside pure C#/Burst assemblies (`Zenda.Core.Math`, `Zenda.World.PCG`, `Zenda.Combat.Sim`) with **zero `UnityEngine.MonoBehaviour` or Scene dependencies**. That enables millisecond `EditMode` unit tests, fast incremental compiles (`< 2 s`), and headless Linux server reuse [1][2].
- **Treat Determinism as a Hard Build Invariant (`Zero UnityEngine.Random`):** Never call `UnityEngine.Random`, iterate unordered `Dictionary<K,V>` keys during world generation, or branch on unquantized floats across Windows/Linux. Enforce stateless `xxHash32` (`08 §1`), `[BurstCompile(FloatMode = FloatMode.Deterministic)]`, sorted collections, and **Golden-Seed SHA-256 Regression Tests** in CI [3][4].
- **Adopt a 3-Tier Automated Testing Pyramid Tailored to Procedural Multiplayer:** Combine fast `EditMode` pure-logic unit tests (`< 5 s`), `100`-seed headless `PlayMode` solvability & Monte Carlo balance tests (`16 §4`, `19 §3`), and automated `6,000 m` traversal memory/frame-time soak tests (`17 §6`) + **Deterministic Input Replay** so any player bug report reproduces on a dev machine in seconds [4][5][6].
- **Protect Production with Git LFS Hygiene, Automated Asset Gates, ADRs & LiveOps Kill-Switches:** Lock binary `.glb`/`.fbx`/`.ktx2` files in Git LFS, enforce `UnityYAMLMerge` for prefabs/scenes, reject oversized AI assets automatically in `AIAssetPostprocessor` (`11 §4`), document every architectural pivot in `Docs/ADRs/` (`06 §12`), and wrap every World Mutator (`13 §3`) and Bloodline (`19 §1`) behind server-driven **Remote Feature Flags / Kill-Switches** [7][8][9][10].

---

## 1. Clean Modular Architecture & `.asmdef` Dependency Boundaries

### Principles
Default Unity projects compile every script into one monolithic `Assembly-CSharp.dll`, causing `15–40 s` domain reloads and circular dependencies where UI scripts accidentally mutate combat or world-generation state [1]. Enforcing a clean **Directed Acyclic Graph (DAG)** of Assembly Definitions (`.asmdef`) keeps iteration fast and prevents architectural rot [1][2].

### ZendaUnity 5-Layer `.asmdef` Architecture

| Layer & Assembly | Allowed Dependencies | Forbidden Dependencies | Primary Contents |
|---|---|---|---|
| **Layer 0: `Zenda.Core`** | `Unity.Mathematics`, `Unity.Burst`, `Unity.Collections` | `UnityEngine.UI`, `NGO`, `URP`, `MonoBehaviour` | `xxHash32`, `SectorPos`, `SurfaceCell`, `VoseAliasTable`, `CombatMath` (4-bucket solver) |
| **Layer 1: `Zenda.World.PCG`** | `Zenda.Core` | `Zenda.Combat`, `Zenda.UI`, `NGO` | `TectonicContinentJob`, `HydrologyRiverSolverJob`, `CgaBuildingGrammarJob`, `CaveChunkMesherJob`, `StratifiedPoiPlacer` |
| **Layer 2: `Zenda.Sim`** | `Zenda.Core`, `Zenda.World.PCG` | `Zenda.Presentation`, `Zenda.UI` | Server-authoritative combat state machines, `AIThreatDirector`, `BuildSynergyRouter`, `MainGodExchangeService` |
| **Layer 3: `Zenda.Netcode`** | `Zenda.Core`, `Zenda.Sim`, `Unity.Netcode.Runtime` | `Zenda.Presentation`, `Zenda.UI` | `[Rpc(SendTo.Server)]` intent handlers, spatial AOI grid, `LagCompensatedHurtbox`, ACID settlement snapshots |
| **Layer 4: `Zenda.Presentation`** | All lower layers + `URP`, `glTFast`, `UI Toolkit` | None (Leaf assembly) | `GpuFoliageSystem`, `CrowdAnimationLODController`, `DeterministicWeatherDirector`, `HUD`, Audio/VFX |

### Data-Driven Schema Discipline
- **Version Every Persistent Schema (`schemaVersion`):** Every `WorldSeedConfig`, `RealmThemeSO`, player inventory ledger, and extracted satchel JSON must carry an explicit integer `schemaVersion` plus an automated forward-migrator (`v1 → v2`) so live updates never brick existing player saves or shared GitHub seeds [2][10].
- **Prefer Immutable Structs & `ScriptableObject` Registries Over Singletons:** Avoid static global singletons (`GameManager.Instance`) that break unit tests and PlayMode domain-reload disabling (`Enter Play Mode Options`). Inject explicit config structs and service interfaces at scene bootstrap [1][2].

---

## 2. Determinism, Seed-Diff Debugging & Reproducible Replays

### Principles
In a procedural multiplayer game, *"I fell through a cave wall on seed `77021`"* is impossible to fix if world generation or combat outcomes depend on frame rate, thread completion order, or platform math drift [3][4].

### 6 Non-Negotiable Determinism Rules
1. **Ban `UnityEngine.Random` and `System.Random` in PCG & Combat:** Always pass an explicit `uint seed` derived from `xxHash32(worldSeed, cx, cz, passId)` into stateless pure functions (`08 §1`) [3].
2. **Never Iterate Unordered Hash Collections (`Dictionary` / `HashSet`) to Emit Geometry or Loot:** Sort keys deterministically or use indexed `NativeArray` / `List` buffers before emitting placements, roads, or loot rolls [3].
3. **Quantize Float Thresholds Before Discrete Branching:** Round elevation/density values to integer millimeters (`int mm = (int)math.round(h * 1000f)`) before testing `<= SeaLevel` or `slope <= 14°` so x86 Windows clients and ARM/x86 Linux dedicated servers never disagree on whether a cell is water or land [3][4].
4. **Golden-Seed SHA-256 Regression Locks:** Store canonical SHA-256 digests of the generated `SurfaceCell[]` matrix, POI list, and road graph for `5` Golden Seeds (`40771`, `19402`, `20489`, `77021`, `90118`) inside `Tests/GoldenSeeds/`. Any accidental math change fails CI immediately unless the author intentionally updates the digest with a documented ADR [4].
5. **Lightweight Deterministic Input Replays (`InputFrame[]`):** Record `(tick, moveVec, aimYawPitch, buttonMask)` at `30–60 Hz` (`~1.2 KB/s` compressed) in QA and server crash dumps so any combat desync, hitbox bug, or physics clip replays identically in Editor [4][6].
6. **Zero-Allocation Hot Paths (`Profiler.BeginSample` / `GC.GetTotalMemory` Assertions):** Fail `PlayMode` soak tests automatically if steady-state exploration or combat allocates `> 0 B/frame` on the managed heap (`12 §5`, `17 §6`) [5].

---

## 3. Automated Testing Pyramid for Procedural Multiplayer Games

| Tier & Tool | Runtime Target | What It Tests in ZendaUnity | Run Trigger |
|---|---:|---|---|
| **Tier 1: `EditMode` Pure Unit Tests** (`NUnit` / `node:test`) | `< 5 s` | `SurfaceCell` bitpacking, 4-bucket damage math (`<= 1.60×` cap), `VoseAliasLootEngine` distributions, `PRD` pity math, `xxHash32` determinism, straight-skeleton polygon invariants [5]. | Every local save & PR commit |
| **Tier 2: `100`-Seed PCG & Balance Fuzzers** (Headless Unity) | `< 45 s` | `100%` BFS quest reachability (`16 §4`), `0` overlapping dungeon AABBs, `0` cliff-buried camps, `10,000`-build Monte Carlo DPS ceiling (`<= 2.65×`, `19 §3`), Golden-Seed SHA-256 checks [4][5]. | Every PR merge gate |
| **Tier 3: `PlayMode` Soak & Netcode Desync Tests** (Headless Build) | `5–15 min` | `6,000 m` high-speed traversal soak (`p99 <= 8.33/16.67 ms`, `0 B` GC, `<= 2%` RAM drift, `17 §6`), `32`-bot NGO stress test + hitbox rewind parity (`03 §2`) [5][6]. | Nightly CI & release candidates |

---

## 4. Repository Hygiene, Asset Automation & LiveOps Safety

### Git, CI/CD & Unity Collaboration Discipline
1. **Git LFS + Strict `.gitattributes`:** Track all `.glb`, `.fbx`, `.png`, `.tga`, `.ktx2`, `.wav`, `.ogg`, and `.bank` files in Git LFS; enforce `Force Text` asset serialization and `Visible Meta Files` in `ProjectSettings/EditorSettings.asset`; configure **UnityYAMLMerge** so prefab/scene edits merge cleanly without corruption [7].
2. **Automated `AIAssetPostprocessor` Gatekeeper (`11 §4`):** Never trust manual artist/developer import clicks. Automatically validate every imported TRELLIS.2 / Tripo3D model on import: reject raw triangle counts above tier caps, enforce `<= 4` bone weights + `Optimize Game Objects`, strip unused UV channels, require KTX2/Meshopt packing, and auto-generate primitive `BoxCollider` compounds for static architecture [7][8].
3. **Lightweight Architecture Decision Records (`Docs/ADRs/`):** Whenever a cross-cutting decision changes (e.g., *ADR-0001: Client-Only Hitstop*, *ADR-0004: 4-Bucket Damage Cap*), commit a 1-page Markdown ADR (`Context / Decision / Consequences`) straight into Git so future contributors (and AI coding agents) never regress settled architecture (`06 §12`) [8].
4. **LiveOps Kill-Switches, Canary Rollouts & Safe Telemetry:**
   - Every `IWorldRuleMutator` (`13 §3`), `T6` Bloodline (`19 §1`), and Exchange Hall recipe reads a signed server-side **Remote Feature Config** (`enabled: bool`, `tuningOverrides`). If an exploit breaks a Bloodline or realm boss live, ops toggles it off in `< 30 s` without an emergency client patch [9][10].
   - Emit structured, GDPR-safe gameplay telemetry (extraction win rate per realm, Plot Grade distribution, average camp clear time, frame-time `p95`/`p99` histograms by GPU tier) with **zero PII** (`06 §4`) [9][10].

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/*/*.asmdef` | Split codebase into the 5-layer one-way DAG (`Zenda.Core` → `Zenda.World.PCG` → `Zenda.Sim` → `Zenda.Netcode` → `Zenda.Presentation`) with zero circular references. | **P0** |
| `Assets/_Project/Editor/AIAssetPostprocessor.cs` | Enforce automated import budgets (triangle caps, KTX2/Meshopt checks, `<= 22` mob bones, `Optimize Game Objects`) and Git LFS `.gitattributes` validation. | **P0** |
| `Assets/_Project/Tests/GoldenSeedDeterminismTests.cs` | Lock 5 Golden Seeds with cross-OS SHA-256 digests, `100`-seed solvability fuzzing, `10,000`-build Monte Carlo DPS gates, and deterministic `InputFrame[]` replay harnesses. | **P1** |
| `Assets/_Project/Scripts/LiveOps/RemoteFeatureFlagService.cs` | Add server-authoritative kill-switches and tuning overrides for every World Mutator, Bloodline, and Loot Table plus `schemaVersion` save migrators. | **P1** |

---

## Glossary

- **Architecture Decision Record (ADR):** Short, version-controlled Markdown document (`Docs/ADRs/NNNN-title.md`) capturing the context, choice, and trade-offs behind a major technical decision [8].
- **Assembly Definition (`.asmdef`):** Unity compilation boundary enforcing explicit one-way dependencies between code modules and cutting C# recompile times dramatically [1].
- **Golden-Seed Regression Test:** Automated CI check hashing procedural world output for fixed seeds (`SHA-256`) to catch unintended noise, floating-point, or placement drift immediately [3][4].
- **Kill-Switch (LiveOps Feature Flag):** Server-controlled runtime toggle allowing live ops to disable an exploited item, Bloodline, or world mutator instantly without shipping a client binary patch [9][10].
- **Testing Pyramid:** Layered QA strategy weighting fast, deterministic pure-logic unit tests at the base, automated procedural fuzzers in the middle, and expensive full-client soak tests at the peak [5][6].
- **UnityYAMLMerge:** Unity's built-in semantic 3-way merge tool (`SmartMerge`) designed to resolve Git merge conflicts in `.unity` scenes and `.prefab` YAML files safely [7].

---

## Sources

[1] https://docs.unity3d.com/6000.0/Documentation/Manual/assembly-definition-files.html — Official Unity 6 Assembly Definition (`.asmdef`) modular architecture and compilation dependency guide.
[2] https://unity.com/resources/level-up-your-code-with-game-programming-patterns — Unity official e-book on decoupled game architecture, dependency injection, ScriptableObject data layers, and avoiding singleton bloat.
[3] https://gafferongames.com/post/floating_point_determinism/ — Glenn Fiedler's foundational engineering reference on cross-platform floating-point determinism for multiplayer games.
[4] https://gdcvault.com/play/1025641/Deterministic-Testing-and-Replays-in — GDC engineering talk on deterministic input replays, golden-seed hashes, and automated procedural regression testing.
[5] https://docs.unity3d.com/Packages/com.unity.test-framework@1.4/manual/index.html — Unity Test Framework official manual covering `EditMode` unit tests, `PlayMode` soak tests, and CI batchmode execution.
[6] https://docs.unity3d.com/Packages/com.unity.performance.testing@3.0/manual/index.html — Unity Performance Testing Extension documentation for automated `p99` frame-time and `0 B` GC allocation assertions in CI.
[7] https://docs.unity3d.com/6000.0/Documentation/Manual/SmartMerge.html — Unity 6 `UnityYAMLMerge` and version control / Git LFS best practices documentation.
[8] https://adr.github.io/ — Architecture Decision Records (ADR) open specification for lightweight engineering decision governance in Git repositories.
[9] https://gdcvault.com/play/1026894/LiveOps-Architecture-and-Feature-Flags — GDC LiveOps engineering breakdown covering remote kill-switches, canary rollouts, and zero-downtime hotfix configs.
[10] https://gameprogrammingpatterns.com/ — Robert Nystrom's *Game Programming Patterns* (Data Locality, Object Pool, Event Queue, Type Object, and decoupled simulation design).

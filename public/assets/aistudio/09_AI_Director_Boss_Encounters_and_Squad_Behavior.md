# AI Director Pacing, Squad Behavior & Multi-Phase Boss Architecture

In an Infinite Flow game where every realm is procedurally composed from a 6-axis World Seed, hand-scripting enemy patrol routes and static spawn triggers does not scale. Instead, combat encounters must emerge dynamically from three interlocking systems: **(1) a macro AI Director** that modulates tension across rhythmic peaks and valleys (*Left 4 Dead*, *Deep Rock Galactic*, *Helldivers 2*), **(2) data-driven Utility AI / Hierarchical Task Networks (HTN)** coordinated by **Attacker Token budgets** so groups of monsters feel intelligent without unfair first-person dogpiling (*Doom Eternal*, *Guild Wars 2*, *God of War*), and **(3) server-authoritative Multi-Phase Boss State Machines** (`Ignis-Vael` and Layer 0 Crypt Guardians) that broadcast compact quantized telegraphs over `Netcode.GameObjects 2.14.0` without drowning bandwidth. This report synthesizes GDC AI Summit talks, *Game AI Pro* architectures, and shooter/melee encounter breakdowns into concrete engineering blueprints for **ZendaUnity**.

---

## Key Takeaways

- **Drive Realm Encounters with a 4-State AI Director Intensity Loop:** Following Michael Booth's GDC 2009 *Left 4 Dead* architecture, track per-squad **Emotional Intensity** (damage taken, downs, remaining ammo/stamina, combat duration) and cycle through `Build-Up -> Sustain Peak -> Peak Fade -> Relax` so players experience exhilarating spikes followed by `30–60 s` tactical recovery valleys [1][2][3].
- **Replace Sprawling Behavior Trees with Utility AI (IAUS) or Hybrid HTN at MMO Scale:** Dave Mark's Infinite Axis Utility System scores candidate actions (`Flank`, `Charge`, `TakeCover`, `CallReinforcements`, `Retreat`) using normalized response curves (`0..1`), eliminating fragile nested if/else trees and letting one generic `MonsterBrain` adapt across all 8 Infinite Flow Realms via ScriptableObject tuning curves [4][5][6].
- **Enforce an Attacker Token Coordinator for First-Person Combat Fairness:** Never let `8` wolves or undead warriors swing simultaneously at a first-person player who cannot see behind them; cap active melee attack tokens per target at **`1–2` simultaneous attackers** (and `2–3` ranged suppression slots), pushing un-tokened enemies into circling, howling, or flanking postures (*Doom Eternal* / *God of War* pattern) [7][8][9].
- **Translate World-Seed Threat Rosters via Role Archetypes, Not Bespoke Code:** Define `5` universal combat roles (`Swarmer`, `Bruiser`, `Skirmisher`, `Controller`, `Apex Boss`)—every realm's threat roster (*Direwolves*, *Undead Legions*, *Orc Warbands*, *Rogue Cultivators*) simply binds meshes, damage profiles, and Utility weight overrides to those shared roles [8][10].
- **Replicate World Bosses via Quantized `BossStateSnapshot`s, Never Nested `NetworkTransform`s:** Run `NavMeshAgent`, hitbox sweeps, and phase logic strictly on the server; replicate a `24-byte` `BossStateSnapshot` (`position`, `yaw`, `phaseId`, `activeSkillId`, `skillStartTick`, `stanceRatio`) at `20–30 Hz`, letting clients play deterministic `#if !UNITY_SERVER` animations, roaring audio, and ground decals [11][12].
- **Design Multi-Phase Bosses Around Spatial Arena Transformations & Anti-Panic Timings:** Trigger phase shifts at `65%` and `35%` HP that alter arena geometry or verticality (e.g., `Ignis-Vael` aerial dive + scorched floor zones), deploy `180°` rear-arc punishes (`TailWhip`) against ankle-huggers, and mix fast (`450 ms`) and delayed (`950 ms`) wind-ups to punish mindless dodge-spam [12][13].
- **Budget Server AI CPU Strictly with Tiered Tick Rates (`2–10 Hz`):** Run Utility/HTN decision scoring at `2–4 Hz` staggered across entities (never every `60 Hz` tick), reserving `30–60 Hz` updates strictly for active melee/projectile attack frames and `LagCompensatedHurtbox` recording [6][11].

---

## 1. AI Director Intensity Curves & Dramatic Pacing

### Principles
As Valve's Michael Booth demonstrated in *"The AI Systems of Left 4 Dead"* (GDC 2009), pure random spawning feels erratic and exhausting, while static designer-placed encounters lose tension after the first playthrough [1][2]. An **AI Director** decouples *what* can spawn (the **Procedural Population System**) from *when* and *how hard* it pressures the squad, sculpting every 20–35 minute realm run into a dramatic rollercoaster [1][3].

```text
Squad Intensity
1.0 |            /\  Sustain Peak (3-5s)            /\  Blood Moon Climax
    |           /  \                               /  \
0.7 |   Build  /    \  Peak Fade          Build   /    \
    |   Up    /      \                    Up     /      \
0.3 |________/        \______Relax (35s)________/        \____Extract____
    0m       4m       7m     10m         15m     20m     25m   30m
```

### Concrete Techniques & Numbers
1. **Per-Squad Intensity Metric (`0.0 – 1.0`):**
   - Increment intensity on incoming damage (`+0.02` per `5%` max HP lost), stamina/poise break (`+0.12`), teammate incapacitation (`+0.35`), and close-range threat proximity (`+0.04/s` when `>= 3` enemies within `10 m`) [2][3].
   - Decay intensity smoothly (`-0.03/s`) only when no player has taken damage for `4 s` and active threats within `18 m` drop to `0`.
2. **4-State Director Finite State Machine (`AIThreatDirector.cs`):**
   - **`BuildUp`:** Spawns roaming patrols and POI defenders using an **Encounter Point Budget** scaled by player count (`1.0 + 0.55 * (squadSize - 1)` — sub-linear so co-op feels empowering, not spongy) until group intensity crosses `0.75` [2][10].
   - **`SustainPeak`:** Holds active combat pressure for `3–6 s` after intensity crosses `0.75` without adding fresh waves.
   - **`PeakFade`:** Halts all wandering spawns until intensity falls below `0.35`.
   - **`Relax`:** Enforces `30–55 s` of breathing room (shortened by `40%` under `Blood Moon` Heat Mutators) while biasing loot crates and bubble/smoke sightlines toward nearby supply POIs [1][3].
3. **Noise & Heat Escalation (*Helldivers 2* / *Deep Rock Galactic* Pattern):**
   - Unsuppressed firearms, explosions, and extraction portal channels emit **Acoustic Heat** (`radius 45–80 m`) that can prematurely interrupt `Relax` if players recklessly alert an enemy Controller/Scout unit—preserving player agency over stealth vs. loud engagements [10][14].

### Common Pitfalls & Anti-Patterns
- **Spawning Behind Players Inside Cleared Rooms:** Spawning monsters inside a player's `180°` back cone within `< 18 m` with zero audio cue feels cheap. Always filter spawn candidates using **Spatial Matrix Visibility & Minimum Distance (`28–55 m`)**, requiring either line-of-sight occlusion behind terrain/buildings or a telegraphed subterranean/portal emergence VFX (`1.5 s` pre-spawn audio cue) [2][14].
- **Infinite Attrition Loops:** If the Director spawns reinforcement patrols faster than a squad's TTK + reload downtime, teams get trapped fighting endlessly at one coordinate. Enforce a hard **Per-Sector Reinforce Cooldown (`90 s`)** once a squad clears a POI.

---

## 2. Utility AI (IAUS) & HTN at 50–100 Entity Shard Scale

### Principles
Behavior Trees become brittle as soon as an Infinite Flow game combines hybrid ranged/melee combat, vertical terrain, underwater basins, and `8` distinct realm biomes—adding one new environmental hazard forces editing dozens of tree branches [4][5]. **Utility AI** (popularized by Dave Mark's *Infinite Axis Utility System* in *Guild Wars 2* [4][6]) evaluates modular considerations through normalized `0..1` response curves (linear, quadratic, logistic, inverse-logit) and multiplies them into a single action score, producing fluid, context-sensitive decisions without combinatorial branching.

### Concrete Techniques & Numbers
1. **Compensation Factor for Multi-Axis Scoring (Dave Mark Formula):**
   - Multiplying `N` fractional considerations (`0..1`) unfairly penalizes complex actions with more inputs. Apply Dave Mark's standard compensation factor [4][5]:
     `modFactor = 1.0 - (1.0 / count); makeUpValue = (1.0 - score) * modFactor; finalScore = score + (makeUpValue * score);`
2. **Action Hysteresis / Momentum Bonus:**
   - Multiply the currently executing action's score by **`1.15–1.25×`** (or enforce a minimum commit timer of `0.8–1.5 s`) so enemies never rapidly jitter between `Flank` and `TakeCover` when scores tie [5].
3. **Hybrid Utility + HTN Tactical Plans:**
   - Use **Utility AI** at the top level to pick *intent* (`Assault`, `Ambush`, `RetreatAndHeal`, `SiegeFormation`) and **Hierarchical Task Networks (HTN)** or lightweight state sequences to execute multi-step primitives (`MoveToCover -> Peek -> FireBurst -> Reload`) cleanly [5][6].
4. **Staggered Server CPU Budgets:**
   - For `80` active AI agents on a `30 Hz` dedicated server, slice Utility evaluations into **`10` buckets of `8` agents/tick** (`3 Hz` decision frequency per agent, `< 0.35 ms/tick` total CPU) while skipping full evaluation entirely for agents outside the `90 m` player AOI grid [6][11].

---

## 3. Attacker Token Coordinators for First-Person Combat

### Principles
In third-person games (*Batman: Arkham*, *God of War*), players can see surrounding threats; in first-person hybrid combat (*Doom Eternal*, *Vermintide*, *ZendaUnity*), peripheral vision is narrow (`90–105°` FOV) [7][8]. Allowing `6` enemies to launch simultaneous off-screen lunges turns skill-based melee parrying into unavoidable burst damage.

### Concrete Techniques & Numbers
1. **Per-Target Token Pools (`CombatTokenCoordinator.cs`):**
   - Each player maintains an active token pool owned by the server:
     - **Melee Heavy / Lunge Tokens:** `1` (Normal) / `2` (High Heat).
     - **Melee Light Tokens:** `2` max simultaneous swingers.
     - **Ranged Pressure Tokens:** `2–3` active shooters (others relocate, reload, or suppress cover).
2. **Token Lifecycle & Anti-Deadlock Leasing:**
   - Enemies request a token *only* when inside engagement distance (`<= 6 m` melee) and within the player's frontal `140°` cone (or after emitting a `600 ms` directional snarl/shout cue if flanking from behind) [7][9].
   - Every granted token carries a strict **Max Lease Timeout (`2.5 s`)** and is released immediately on attack recovery, stagger, parry-counter, or death—preventing a stuck or knocked-back enemy from locking the token pool.
3. **Active Waiting Behaviors (No "Kung-Fu Movie Standing Still"):**
   - Un-tokened enemies must never stand frozen in a ring. Assign them **Tactical Orbit Slots** (`radius 4.5–7.5 m`, spaced `45°` apart) where they strafe, feint, snarl, or leap onto elevated terrain (`3 m` ledges) to keep the combat space visibly alive (*Doom Eternal* chess-piece spacing) [8][9].

| Combat Role | Token Cost | Primary Behavior (With Token) | Waiting Behavior (No Token) | Realm Roster Examples |
|---|---|---|---|---|
| **Swarmer** | `0.5` Light | Fast gap-close slash (`300 ms` windup) | Strafe flanks & bark/howl cues | Ash Direwolf, Bone Thrall |
| **Bruiser** | `1.0` Heavy | Armored Blue Focus slam (`750 ms` windup) | Advance slowly with raised guard | Orc Siege Brute, Crypt Knight |
| **Skirmisher** | `1.0` Ranged | Burst fire / bow volley from cover | Reposition to high ground / flank | Rogue Cultivator, Elf Archer |
| **Controller** | `1.0` Special | Area denial, sanity hazard, or summon | Stay `15–25 m` back; retreat if rushed | Spirit Weaver, Necro Acolyte |
| **Apex Boss** | Bypass (Own Phase) | Multi-arc sweeps, aerial dives, arena hazards | Enrage transitions & stance regen | `Ignis-Vael`, Abyssal Warden |

---

## 4. Realm-Adaptive Ecology & World-Seed Spawners

### Principles
With `8` Infinite Flow Realms and `5` World-Seed threat rosters, hard-coding spawn tables per scene breaks procedural scalability. Instead, bind **Spatial Matrix Strata & Zone Codes** directly to **Ecology Archetype Descriptors**.

### Concrete Techniques & Numbers
- **Stratum-Aware Spawn Filtering:** Query the `16-byte` `SurfaceCell` directly before placing a pack:
  - `ZoneCode.Wilderness` + `HasSurface` → Roaming Swarmer/Skirmisher packs.
  - `ZoneCode.CityLot` / `Plaza` → Fortified Bruiser + Controller garrisons anchored to street-facing sightlines.
  - `IsUnderwater` (`DrownedVault`) → Amphibious/Spectral patrols obeying water-breath pressure rules.
  - `HasUnderground` (`SubLayer0`, `specialTag == BossTrigger`) → Guaranteed Crypt Guardian encounter sealed until players descend `EntranceStairs`.
- **Gravity & Hazard Awareness:** Pass `WorldSeedConfig.gravityScale` (`0.65×` in `Heavenworld` to `1.25×` in `Netherworld`) into enemy leap-arc ballistic solvers so `MonsterBrain` jump attacks accurately clear chasms and `4 m` bridges in every realm.

---

## 5. Server-Authoritative Multi-Phase World Boss Architecture

### Principles
A marquee World Boss like `Ignis-Vael` must simultaneously challenge `1–12` players, reward both melee parrying and ranged weakpoint precision, and stay bandwidth-lean under `Netcode.GameObjects 2.14.0` [11][12].

### Concrete Techniques & Numbers
1. **3-Phase Positional Escalation (`BossPhaseConfigSO`):**
   - **Phase 1 (`100% – 65% HP`):** Grounded melee fundamentals (`Bite` `450 ms`, `ClawSwipe` `650 ms`, `TailWhip` rear-arc punish when `>= 1` player lingers behind the boss for `> 1.5 s`).
   - **Phase 2 (`65% – 35% HP`):** Spatial disruption — launches `AirDive` / breath strafes that force players to use `WORLD_STATIC` cover pillars and opens airborne weakpoint windows for firearms (`1.5×` critical multiplier).
   - **Phase 3 (`< 35% HP`):** Enraged combo chains (canceling `ClawSwipe` recovery into delayed `950 ms` `FocusSlam`) with faster Stance regeneration (`+25%`) so squads must coordinate parry-counters and Transformation Cards to break Posture [12][13].
2. **Sub-Linear Dynamic Multiplayer Scaling:**
   - Scale Boss HP by `1.0 + 0.65 * (activeTaggedPlayers - 1)` and Stance Threshold by `1.0 + 0.45 * (activeTaggedPlayers - 1)` so solo players can learn the fight cleanly while `8`-player squads cannot stunlock or melt the boss in `15 seconds`.
3. **Quantized `BossStateSnapshot` Replication (`24 bytes`):**
   - Replace bone-level `NetworkTransform`s with a single server-written `INetworkSerializable` struct containing quantized `Vector3` (`half`/`int16` relative to arena origin), `ushort yaw`, `byte phaseId`, `byte activeSkillId`, `uint skillStartTick`, `byte stanceByte (0–255)`, and `byte targetSlotId`.
   - Clients interpolate smoothly and drive `DragonBossVisualRig` animation states, ground telegraph projectors, and roar audio strictly from `(serverTick - skillStartTick)`—keeping boss bandwidth under **`< 1.2 KB/s` per client** [11].

---

## 6. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `CombatTokenCoordinator.cs` | Add server-side per-player attacker token pools (`1–2` melee, `2–3` ranged) with `2.5 s` lease timeouts and tactical orbit slot assignment. | **P1** |
| `AIThreatDirector.cs` | Implement 4-state *Left 4 Dead* intensity FSM (`BuildUp -> SustainPeak -> PeakFade -> Relax`) reading `SurfaceCell` strata and acoustic heat. | **P1** |
| `MonsterBrain.cs` | Refactor branching AI logic into staggered `3 Hz` Utility AI (IAUS) scoring over `5` shared combat role archetypes (`Swarmer`–`Controller`). | **P1** |
| `DragonBossController.cs` | Enforce `3`-phase HP/spatial escalation, rear-arc `TailWhip` triggers, sub-linear squad HP/Stance scaling, and `24-byte` `BossStateSnapshot` sync. | **P1** |
| `BossPhaseConfigSO.cs` | Author explicit millisecond startup/active/recovery tables mixing `450 ms` fast strikes and `950 ms` delayed heavy slams to punish dodge-spam. | **P2** |

---

## Glossary

- **Acoustic Heat:** Dynamic noise radius generated by gunfire, explosions, or portal activations that can alert nearby squads or shorten AI Director `Relax` windows [10].
- **AI Director:** Macro encounter controller that regulates spawn cadence and supply pacing based on live squad stress intensity [1][2].
- **Attacker Token (Permit) System:** A finite pool of simultaneous attack slots per player preventing off-screen melee dogpiling [7][8].
- **Hierarchical Task Network (HTN):** Goal-decomposition AI planner that breaks high-level tactical intents into ordered primitive actions [5].
- **IAUS (Infinite Axis Utility System):** Dave Mark's Utility AI architecture scoring candidate actions via normalized consideration response curves with compensation factors [4][6].
- **Quantized `BossStateSnapshot`:** Compact `~24-byte` server-authoritative network packet describing boss transform, active skill ID, start tick, and stance ratio [11].

---

## Sources

[1] https://steamcdn-a.akamaihd.net/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf — Michael Booth (Valve), GDC 2009: *"The AI Systems of Left 4 Dead"* detailing the AI Director FSM, intensity tracking, and procedural population separation.
[2] https://www.gdcvault.com/play/1014514/ — GDC Vault presentation and transcript on Left 4 Dead's dramatic pacing (`Build-Up -> Sustain Peak -> Peak Fade -> Relax`) and hidden spawn selection.
[3] https://www.gamedeveloper.com/design/the-ai-director-in-left-4-dead — Breakdown of emotional intensity decay formulas, survivor stress metrics, and adaptive item placement.
[4] https://www.gdcvault.com/play/1021848/Building-a-Better-Centaur-AI — Dave Mark & Mike Lewis, GDC 2015: *"Building a Better Centaur: AI at Massive Scale"* detailing IAUS Utility AI response curves and compensation factors in *Guild Wars 2*.
[5] http://www.gameaipro.com/ — *Game AI Pro* anthology series (ed. Steve Rabin) covering Utility AI hysteresis, Hierarchical Task Networks (HTN), and tactical influence maps.
[6] https://www.gdcvault.com/play/1018040/Architecture-Tricks-Managing-Behaviors-in — Dave Mark, GDC AI Summit talk on scalable Utility AI time-slicing and multi-agent CPU budgeting.
[7] https://www.gdcvault.com/play/1026423/Evolving-Combat-in-God-of — Mihir Sheth (Sony Santa Monica), GDC 2019: off-screen enemy etiquette, token throttling, and directional threat awareness.
[8] https://www.youtube.com/watch?v=xK2A3R0iN7Q — Hugo Martin & id Software breakdown of *Doom Eternal*'s Push-Forward Combat chess-piece enemy archetypes and token-governed pressure.
[9] https://www.gamedeveloper.com/design/how-attacker-token-systems-make-action-combat-feel-fair — Systems analysis of attack permit pools, lease timeouts, and active circling behaviors for waiting AI.
[10] https://www.gamedeveloper.com/design/pacing-chaos-in-cooperative-horde-shooters — Comparative study of *Deep Rock Galactic* and *Helldivers 2* swarm directors, acoustic heat, and escalation waves.
[11] https://docs-multiplayer.unity3d.com/netcode/current/basics/networkvariable/ — Unity Netcode for GameObjects 2.x documentation on `INetworkSerializable` custom quantized snapshots and tick-aligned replication.
[12] https://www.gamedeveloper.com/design/how-capcom-designed-i-monster-hunter-world-i-to-feel-approachable-and-alive — Capcom GDC 2018 *Monster Hunter: World* postmortem on boss positional geometry, anatomy telegraphs, and phase transitions.
[13] https://parryeverything.com/2022/03/11/the-evolving-boss-design-of-elden-ring-godrick-the-grafted/ — Analysis of multi-phase boss delayed wind-ups, combo branching, and rear-arc punishes.
[14] https://www.gdcvault.com/play/1022019/ — Bungie *Halo* / *Destiny* GDC AI talk on squad communication cues, vocal barks, and modular combat role hierarchies.
[15] https://docs.unity3d.com/Packages/com.unity.ai.navigation@2.0/manual/index.html — Unity 6 AI Navigation (`NavMeshSurface` runtime baking) for procedural chunks and multi-strata boss arenas.
[16] https://www.gamedeveloper.com/programming/slicing-ai-updates-across-frames-for-stable-server-ticks — Server engineering patterns for bucketed `2–4 Hz` AI decision loops within `30 Hz` simulation budgets.

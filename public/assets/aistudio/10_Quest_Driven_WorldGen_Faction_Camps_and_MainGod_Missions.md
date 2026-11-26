# Quest-Driven Procedural WorldGen, Faction Camp Grammars & Main God Missions

In classic **Infinite Flow (`无限流`) / Main God Space (`主神空间` / `主神游戏`)** fiction—popularized by *Terror Infinity*, *Reincarnation Paradise*, and thousands of dimensional-trial novels across WTR-Lab and Qidian—a newly entered world is never just an empty heightmap [1][2][3]. Every realm arrives with an explicit **Main God Briefing**: a mandatory **Main Quest (`主线任务`)**, discoverable **Branch / Side Quests (`支线任务`)** tied to local strongholds (such as *clearing an Orc Village*, *raiding a Goblin Den*, or *hunting the Azure Wolf Cave*), **Hidden Quests (`隐藏任务`)** triggered by altering world state, and **Reward Points (`奖励点`) + Branch Plot Grades (`D / C / B / A / S`)** that fuel Bloodline and Transformation exchanges back in the Hub [1][2][3].

Building that experience procedurally requires reversing traditional noise-first terrain generation. Grounded in Dr. Joris Dormans' **Cyclic Dungeon Generation (CDG)** and **Mission-Graph-to-Space** architecture (*Unexplored*, *Ludoscope*) [4][5][6], **Minecraft Jigsaw Block** modular camp stitching [7], *Valheim*/*Skyrim* Radiant POI stamping [8][9], and dynamic site-state reactivity, this report specifies how **ZendaUnity** couples **Main God Mission Graphs** directly onto the `16-byte` spatial matrix so every generated world plays like an authored dimensional campaign.

---

## Key Takeaways

- **Generate the Main God Mission Graph *Before* Stamping Camps (Gameplay First, Space Second):** Following Joris Dormans' *Cyclic Dungeon Generation*, author an abstract **Mission Dependency Graph** (cycles, locks, keys, optional branch strongholds, and shortcuts) first, then map its nodes onto valid `SurfaceCell` coordinates—eliminating aimless random camps and dead-end backtracking [4][5][6].
- **Structure Every Realm Around the 4-Tier Main God Contract Grammar:** Mirroring Infinite Flow novels (*Terror Infinity*, *Reincarnation Paradise*), every generated world spawns `1` **Main Mandate** (required to unlock Core Extraction), `2–3` **Branch Quests** (*Orc Village*, *Goblin Den*, *Bandit Watchtower* awarding `D–B` Branch Plots + tactical advantages), and `1` **Hidden Anomaly Quest** (`A/S`-Rank reward for clever environmental discovery) [1][2][3].
- **Use Distinct Modular Camp Grammars Instead of Generic Prop Clusters:** Give every faction stronghold a recognizable architectural silhouette stamped via **Jigsaw Connector Sockets** [7][8]:
  - **Orc Village (`Surface Plateau`):** Perimeter tusk palisades, `2` sightline watchtowers, central war-totem altar, patrol gate facing the nearest road, and Chieftain longhouse.
  - **Goblin Den (`Surface -> SubLayer0`):** Steep burrow entrance (`HasEntrance`) leading into narrow `SubLayer0` trap tunnels (`Maze_BrickTunnel`), stolen relic caches (`LootNode`), and a back-door escape chimney (cyclic loop).
  - **Azure Wolf Cave (`Wilderness Ridge -> Boss Chamber`):** Outer territorial ring dressed with bone piles, frost-claw bark marks, and howling scout patrols converging on a cavernous Alpha den (`BossTrigger`).
- **Enforce Spatial Distance, Sightline, and Reachability Contracts During Placement:** Place Branch Camps `160–320 m` from the player's drop-in Sanctuary (`30–60 s` travel), connect surface camps via A* spur trails to the main road graph, and run a deterministic flood-fill reachability verifier before finalizing any world seed [4][8].
- **Make Clearing a Site Mutate the Realm in Real Time (Dynamic Site Reactivity):** Clearing the **Orc Village** extinguishes its smoke beacon, halts Orc highway ambushes, and flips its camp into a safe Rest/Respawn Point; raiding the **Goblin Den** recovers a Ward Key that strips the **Azure Wolf Alpha's** barrier or opens a shortcut tunnel—making Branch Quests mechanically meaningful rather than checklist filler [5][9].
- **Prevent Infinite-Flow Economy Loopholes with Server-Signed Plot Ledgers:** In Infinite Flow novels, protagonists love exploiting Main God point loopholes [1][3]; in a multiplayer game, enforce strict per-realm `QuestNodeId` completion flags, anti-re-farm timers, and server-authoritative Reward Point + Branch Plot Grade payouts so squads cannot farm infinite `B`-Rank rewards from one respawned Goblin Den.

---

## 1. Translating Infinite Flow ("Main God Game") Novel Grammar into Game Systems

### Principles
Infinite Flow novels on WTR-Lab and Qidian thrive on a tight, legible psychological loop: the **Main God Space** drops contractors/reincarnators into a hostile world with incomplete intel, strict survival rules, and high-stakes opportunities to earn **Reward Points (`奖励点`)** and **Branch Plot Credentials (`支线剧情` D/C/B/A/S)** [1][2][3]. To translate that literary cadence into a repeatable procedural game loop without requiring hand-written scripts for every realm:

| Infinite Flow Narrative Element | Procedural Game System Equivalent | Concrete Example in ZendaUnity |
|---|---|---|
| **Main Quest (`主线任务`)** | Required **Mission Graph Goal Node** unlocking the Core Extraction Portal | *Slay the Azure Wolf Alpha* inside the Azure Wolf Cave (`+1,500 Pts · 1× B-Rank Plot`) |
| **Branch Quest (`支线任务`)** | Optional **Side Stronghold Nodes** stamped onto the spatial matrix with tactical cross-effects | *Cleanse the Orc Village* (`+800 Pts · C-Rank`) or *Raid the Goblin Den* (`+500 Pts · D-Rank`) |
| **Hidden Quest (`隐藏任务`)** | **Environmental Trigger / Non-Obvious State Condition** discovered without HUD markers | *Purify the Sunken Shrine* underwater before Blood Moon (`+2,200 Pts · A-Rank + Card Shard`) |
| **Main God Exchange (`主神兑换`)** | Persistent Hub **Transformation Card (`T6`) / Bloodline** unlocks gated by Points + Plot Rank | Unlock *Obsidian Juggernaut* (`1,200 Pts + 1× C-Rank Plot`) or *Celestial Crane* (`2,500 Pts + 1× B-Rank`) |
| **Penalty / Erasure (`抹杀`)** | Realm Collapse wipe forfeiting **Unsecured Satchel** & unbanked Contract Bonus | Fail Main Mandate before `35 min` collapse -> lose satchel relics, retain Soul-Bound core (`07 §2`) |

### Concrete Techniques & Numbers
- **Briefing Disclosure Budget:** Show the **Main Mandate** and `1–2` visible **Branch Rumors** (diegetic smoke columns, road signs, or Main God terminal coordinates) upon realm entry; keep the **Hidden Quest** completely off the HUD until triggered by inspecting an environmental clue (e.g., an inscribed tablet inside the Goblin Den pointing toward the Sunken Shrine) [2][3].
- **Tiered Plot Grade Conversion:** Require *both* **Reward Points** (soft currency) and **Branch Plot Grades** (`3× D = 1× C`, `3× C = 1× B`) for major Hub Transformation Cards so players cannot bypass dangerous strongholds by grinding low-tier wilderness mobs [1][3].

---

## 2. Mission-Graph-First WorldGen (Cyclic Dungeon Generation)

### Principles
Traditional open-world PCG scatters camps randomly over noise heightmaps, creating flat checklists with no causal connection between locations. Dr. Joris Dormans' **Cyclic Dungeon Generation (CDG)**—used in *Unexplored* and formalized in *Ludoscope*—inverts the pipeline: generate an **abstract Mission Graph of cycles and lock-and-key relationships first**, then project those nodes onto physical geography [4][5][6].

```text
                [Drop-In Sanctuary (0m)]
                 /          |          \
     (Road Spur)            |            (Hidden River Path)
       /                    |                     \
[Branch A: Orc Village]     |              [Hidden: Sunken Shrine]
 (Destroys War-Totem ->     |               (Optional A-Rank Relic)
  Halts Alpha Reinforce)    |
       \                    v
        \          [Branch B: Goblin Den]
         \          (SubLayer0 Burrow -> Recovers Runic Ward Key)
          \                 |
           +---------> [Main Goal: Azure Wolf Cave] <----+
                        (Boss Arena + Shortcut Exit back to Road)
```

### Concrete Techniques & Numbers
1. **Graph Rewriting Rules (5-Step Seed Compiler):**
   - **Start Rule:** `Start -> [MainGoal] -> ExtractPortal`.
   - **Cycle Expansion (`Dormans Pattern`):** Insert `1` **Hard or Soft Lock** before `MainGoal` (e.g., `WardBarrier` or `ReinforcedPack`) paired with `2` **Branch Strongholds** (`Orc Village` weakens boss adds; `Goblin Den` yields the `Runic Ward Key` or opens a flanking tunnel into the `Azure Wolf Cave`) [4][5].
   - **Return Shortcut Edge:** Connect `MainGoal` via a one-way ledge drop or unlockable crypt gate back toward the central road/bridge so extracting after defeating the Alpha avoids tedious empty backtracking [4][6].
2. **Spatial Projection Constraints (Mapping Nodes to `SurfaceCell`s):**
   - Each Mission Graph node specifies a **Terrain Predicate**:
     - `Orc Village`: `HasSurface`, `ZoneCode.Wilderness`, `slope < 12°`, distance `180–320 m` from Spawn, within `80 m` of a `Road` cell.
     - `Goblin Den`: `HasSurface` slope `8–22°` (hillside mouth), stamps `HasEntrance` + `4–8` `SubLayer0` maze cells.
     - `Azure Wolf Cave`: High elevation (`>= 15 m`) or deep `SubLayer0` terminus (`BossTrigger`), distance `300–520 m` from Spawn, sightline visible via landmark peak or howling audio cone.
     - `Sunken Shrine`: `IsUnderwater`, depth `>= 4.0 m`, near `SunkenCity` basin.
   - **Reachability Gate:** Before finalizing Pass 4, execute a `0.2 ms` Burst BFS flood-fill over traversable cells (`slope < 32°` or `HasBridge` or `SubLayer0` openings) from `Start` to every Mission Graph node; if any node is unreachable, deterministically advance `layoutAttempt++` (`max 8` retries) [4][8].

---

## 3. Faction Camp & Lair Blueprints (Jigsaw Stamping Grammars)

### Principles
Players instantly recognize a handcrafted world when every faction shapes space differently. Rather than pasting one static prefab for every Orc Village or Goblin Den, combine **Terrain Stamping** (flattening/carving the local `SurfaceCell` radius with smoothstep blends) [8] with **Minecraft Jigsaw Block-style Connector Sockets** [7] that recursively snap faction-specific modular pieces onto the `4.0 m` grid.

### Concrete Techniques & Numbers

| Site Blueprint | Footprint (`4m` Cells) | Stratum | Core Jigsaw Modules | Environmental Storytelling Props |
|---|---|---|---|---|
| **Orc Village** | `5×5` to `7×7` (`20–28 m`) | Surface Plateau | `Gate_TuskArch` (road-facing), `Palisade_Wall` ring, `Watchtower` (`2×`), `War_Totem_Altar` (center), `Chieftain_Longhouse` | Rising black smoke column (sightline beacon), weapon racks, roasting spits, war-drums |
| **Goblin Den** | `2×2` mouth + `6–10` sub-cells | Surface → `SubLayer0` | `Burrow_Entrance_Arch`, `Trap_Corridor` (tripwire/spike sockets), `Stolen_Relic_Vault` (`LootNode`), `Escape_Chimney` | Scattered stolen supply crates outside mouth, crude warning totems, flickering green sconces |
| **Azure Wolf Cave** | `3×3` ridge + `4×4` chamber | Surface Ridge → `SubLayer0` | `Jagged_Cavern_Mouth`, `Frost_Passage`, `Alpha_Boss_Chamber` (`BossTrigger`), `High_Ledge_Shortcut` | Claw-scarred trees (`40 m` outer radius), bone piles, frost mist VFX, directional distant howls |
| **Bandit Toll Fort** | `4×6` straddling Road | Surface / Bridge | `Road_Barricade`, `Crossbow_Tower`, `Loot_Wagon`, `Captain_Tent` | Broken cartwheel bottleneck, ransom posters, signal brazier |

1. **Connector Socket Matching (Jigsaw Rules):**
   - Every modular camp piece declares `1–4` typed sockets (`GATE_ROAD`, `PERIMETER_WALL`, `INTERIOR_ALTAR`, `TUNNEL_N/E/S/W`).
   - Start by placing the **Anchor Piece** (`War_Totem_Altar` or `Burrow_Entrance_Arch`), rotate `Gate_TuskArch` toward the nearest `Road` cell (`Facing` bits), then fill perimeter sockets until closed or max depth (`depth <= 4`) [7].
2. **Zero-Clip Terrain Integration:**
   - Stamp `ZoneCode.CityLot` / `ZoneCode.Buffer` and `foliageMask = 0.0` across the camp footprint + `4 m` clearance halo so wilderness trees never grow through Orc palisades or block the Goblin Den entrance (`08 §2`).

---

## 4. Dynamic Site State & World Reactivity

### Principles
Radiant quests (*Skyrim*, *Valheim*) feel mechanical when clearing a camp leaves the world unchanged [9]. In an Infinite Flow realm, clearing a Branch Stronghold should **visibly mutate the spatial matrix and alter downstream combat rules**, rewarding strategic quest ordering.

### Concrete Techniques & Numbers
- **Compact `SiteStateFlags` Bitfield (Replicated per Site — `2 bytes`):**
  - `Undiscovered (0)` → `Discovered (1)` → `Alerted (2)` → `Cleared (3)` → `ReclaimedOutpost (4)` or `OverrunByRival (5)`.
- **Concrete Cross-Site World Mutations:**
  1. **Orc Village Cleared:**
     - *Visual:* Black smoke column shifts to blue Sanctuary fire; War-Totem shatters; `AIThreatDirector` disables Orc road ambush patrols within `250 m`.
     - *Mechanical:* Unlocks an in-realm **Field Campfire** (ammo refill + teammate revive altar) and removes Orc flanking reinforcements during extraction.
  2. **Goblin Den Cleared:**
     - *Visual:* Burrow traps disarm; hidden shortcut ladder unlocks; stolen chest opens.
     - *Mechanical:* Awards the **Runic Ward Key** (strips `35%` of the Azure Wolf Alpha's initial frost armor) plus a **Clue Tablet** revealing the Hidden Sunken Shrine coordinates.
  3. **Azure Wolf Cave Cleared (Main Mandate Complete):**
     - *Visual:* Frost storm clears into golden sunset (`WorldEnvState` sync); sky-pillar marks the **Core Extraction Portal** (`2.0×` Reward Multiplier).
     - *Escalation:* Triggers a `90 s` **Final Extraction Tide** where surviving rival factions converge on the portal beacon unless their camps were cleared earlier.

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `RealmMissionGraphGenerator.cs` | Generate deterministic Main God Mission Graphs (`1` Main Mandate, `2–3` Branch Strongholds, `1` Hidden Anomaly, cyclic locks/shortcuts) from `WorldSeedConfig` prior to camp stamping. | **P0** |
| `FactionCampStamper.cs` | Implement Jigsaw socket stamping + smoothstep plateau/burrow carving for `OrcVillage`, `GoblinDen` (`SubLayer0`), and `AzureWolfCave` with Burst BFS reachability verification. | **P1** |
| `QuestSiteStateManager.cs` | Replicate compact `SiteStateFlags` (`2 bytes`/site) over NGO 2.x; trigger visual beacon swaps, `AIThreatDirector` patrol suppression, and Boss Armor debuffs on clearance. | **P1** |
| `MainGodContractHUD.cs` | Display Main Mandate, discovered Branch Rumors (`D–B` Plot Grades + Reward Points), and diegetic clue reveals without spoiling Hidden Quests. | **P2** |
| `WorldQuestDeterminismTests.cs` | Add EditMode CI tests verifying `100%` BFS reachability and valid non-overlapping camp placement across `100` random `uint32` seeds. | **P1** |

---

## Glossary

- **Branch Plot Grade (`支线剧情` D/C/B/A/S):** Classic Infinite Flow progression token earned by completing optional side strongholds or altering world events, spent alongside Reward Points in the Main God Hub [1][3].
- **Cyclic Dungeon Generation (CDG):** Dr. Joris Dormans' technique of generating looped gameplay/mission graphs *before* spatial geometry to create shortcuts, alternate routes, and meaningful lock-and-key flow [4][5].
- **Jigsaw Socket:** Typed spatial connector metadata on a modular prefab dictating which neighboring camp or dungeon modules may snap to that face [7].
- **Mission-Graph-to-Space Projection:** Translating abstract quest dependency nodes into terrain-validated coordinates and road/cavern connections [4][6].
- **Radiant Site Reactivity:** Persistent world-state changes (extinguished beacons, disabled patrols, weakened bosses) triggered when players clear a procedural stronghold [9].

---

## Sources

[1] https://wtr-lab.com/ — WTR-Lab Infinite Flow (`无限流`) & Main God Space (`主神空间` / `主神游戏`) web-novel catalog documenting canonical Main Quest, Branch Plot (`D–S`), Hidden Quest, and Reward Point exchange structures.
[2] https://www.novelupdates.com/series/terror-infinity/ — Reference summary of *Terror Infinity* (`无限恐怖`), the foundational Infinite Flow work establishing Main God Space trial worlds, mission briefings, and bloodline exchanges.
[3] https://www.novelupdates.com/series/reincarnation-paradise/ — Reference summary of *Reincarnation Paradise* (`轮回乐园`), detailing contractor/hunter main-line mandates, anomaly purges, hidden world missions, and hub economy loops.
[4] https://www.gamedeveloper.com/design/cyclic-dungeon-generation — Dr. Joris Dormans (*Unexplored*), *"Cyclic Dungeon Generation"*: generating mission graphs and lock-and-key loops prior to spatial mapping.
[5] https://www.youtube.com/watch?v=Ggu28R2Y5aQ — *AI and Games* Episode 57: *"The Secret Behind Unexplored: Cyclic Dungeon Generation"* visual breakdown of graph rewriting into playable dungeons.
[6] https://www.boristhebrave.com/2021/04/10/dungeon-generation-in-unexplored/ — Technical breakdown of Joris Dormans' *Ludoscope* graph-grammar pipeline bridging quest dependencies and modular space.
[7] https://minecraft.wiki/w/Jigsaw_Block — Minecraft Jigsaw Block technical specification for modular socket-based village, pillager outpost, and bastion stitching.
[8] https://escholarship.org/uc/item/0k39p2f0 — Academic PCG research on terrain stamping, smoothstep heightmap blending, and modular stronghold placement inside procedural worlds.
[9] https://www.gdcvault.com/play/1015578/ — Bethesda Game Studios GDC talk on *Skyrim*'s Radiant Story & Quest System dynamically binding quest templates onto procedural/modular faction camps.
[10] https://www.gamedeveloper.com/design/how-valheim-generates-its-procedural-world — Analysis of *Valheim*'s seeded zone-grid POI placement, biome boss altars, and modular burial chamber/crypt dungeons.
[11] https://www.gdcvault.com/play/1025610/ — GDC level design presentation on environmental storytelling vignettes, sightline smoke beacons, and recognizable faction camp silhouettes.
[12] https://www.gamedeveloper.com/design/designing-dynamic-open-world-factions — Design patterns for reactive camp clearance, territory reclamation, and cross-POI systemic consequences.
[13] https://docs.unity3d.com/Packages/com.unity.burst@1.8/manual/index.html — Unity Burst documentation for fast worker-thread BFS reachability verification over `NativeArray<SurfaceCell>` spatial grids.
[14] https://docs-multiplayer.unity3d.com/netcode/current/basics/networklist/ — Unity Netcode for GameObjects `NetworkList<T>` documentation for compact replicated `SiteStateFlags` synchronization.

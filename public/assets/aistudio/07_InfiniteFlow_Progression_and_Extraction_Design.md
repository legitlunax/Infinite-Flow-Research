# Infinite Flow Progression, Extraction Loops & Meta-Hub Architecture

An **Infinite Flow ("Main God Space")** game lives at the intersection of three high-retention genres: the session-based extraction tension of *Escape from Tarkov* and *Hunt: Showdown*, the permanent meta-hub growth and build discovery of *Hades* and *Risk of Rain 2*, and the horizontal, anti-power-creep build breadth of *Path of Exile* and *Warframe*. Whereas traditional MMORPGs trap players in a single static world until content dries up, an Infinite Flow architecture pairs a persistent **Main God Plaza (Meta-Hub)** with disposable, procedurally seeded **Realm Instances** (driven by a 6-axis World Seed) that rotate rules, gravity, architectural eras, and mission contracts. This report synthesizes GDC design talks, live-service postmortems, and systems economics into concrete implementation specifications for **ZendaUnity** (`Unity 6000.6.7f1`, `Netcode.GameObjects 2.14.0`, `TransformationCardSO`, `WorldSeedConfig`).

---

## Key Takeaways

- **Separate Persistent Account Identity from Disposable Realm Stakes:** Players deploy from the persistent **Main God Hub** into time-boxed procedural realms (`20–45 min` sessions) with explicit extraction windows; losing a run forfeits unbanked realm loot, never permanent Transformation Card blueprints or unlocked skill mechanics [1][2][3].
- **Solve "Gear Fear" with Hybrid Roguelite Loss Mitigation:** Pure full-loot loss creates extreme churn and economic stratification (*Escape from Tarkov*); pair an insured **Soul-Bound Core Loadout** (base weapon + primary Transformation Card) with high-value **Unsecured Realm Relics** that drop on death unless extracted through a Realm Portal [1][3][4].
- **Make Failed Runs Advance the Meta-Loop (*Hades* Principle):** Award partial Karma / Spirit Essence, bestiary discovery progress, and narrative hub unlocks even on failed extractions so a 25-minute squad wipe still fuels long-term progression [3][4].
- **Enforce Horizontal Build Breadth Over Vertical Stat Bloat:** Follow *Path of Exile* and *Warframe* by locking base weapon/armor DPS ceilings early and delivering progression through **Transformation Cards (`T6`)**, elemental conversions, and realm-counter sidegrades rather than infinite `+50%` gear tiers [5][6][7].
- **Drive Replayability via Opt-In Realm Mutators ("Main God Contracts"):** Let squads stack risk modifiers (*Hades* Pact of Punishment / *Path of Exile* Atlas Scarabs)—such as `+25%` gravity, Blood Moon timers, or disabled minimaps—in exchange for targeted rare drops instead of inflating raw currency faucets [3][5].
- **Anchor the Main God Exchange on Structural Sinks, Not Linear Grinding:** Prevent currency hyper-inflation by tying hub upgrades, realm-seed crafting, loadout insurance, and relic reforging to percentage-based Karma sinks alongside strict BoP vs. BoE trade boundaries [2][6][8].
- **Treat Disconnects and Extraction Countdowns as Server-Authoritative State Machines:** Run portal channels (`15–30 s` audio-visual beacons), loot bagging, and `60 s` reconnect grace windows strictly on the dedicated instance server to eliminate combat-logging and item duplication [8][9].

---

## 1. Hub-and-Realm Meta-Loop Architecture

### Principles
In classic Infinite Flow fiction and systems design (*Terror Infinity*, *Hades*, *Deep Rock Galactic*, *Warframe*), the game alternates between two sharply contrasted emotional spaces:
1. **The Main God Space (Persistent Hub / Sanctuary):** Zero-combat social plaza (`50–100` players per hub shard) dedicated to build crafting, Transformation Card slotting, Main God Exchange trading, squad assembly, and inspecting upcoming Realm Contracts [4][7].
2. **The Procedural Realm Instance (Ephemeral World-Seed Session):** A deterministic `4–16` player (co-op or PvPvE) instance spun up from a 6-axis `WorldSeedConfig` (`Realm of Sunken Ash`, `Elf Forest Realm`, `Netherworld Abyss`, `Heavenworld Celestial`). Every realm has a clear entry objective, escalating environmental threat, and finite extraction portals [1][2].

```text
+-------------------------------------------------------------------+
|                     MAIN GOD HUB (Persistent)                     |
|  [Loadout & T6 Cards] -> [Realm Contract Board] -> [Squad Ready]  |
+-------------------------------------------------------------------+
                 |                                      ^
     Deploy (WorldSeed + Stakes)            Extract (Bank Relics + Karma)
                 v                                      |
+-------------------------------------------------------------------+
|                PROCEDURAL REALM INSTANCE (20-45m)                 |
|  1. Drop-In & Orient (<40s POI) -> 2. Harvest / Hunt World Boss   |
|  3. Escalation (Blood Moon / Collapse) -> 4. Portal Extraction    |
+-------------------------------------------------------------------+
                 |
      Squad Wipe / Timer Expire
                 v
   Retain: Core Loadout + Blueprints + Partial Karma (30%)
   Forfeit: Unsecured Realm Relics + Unbanked Contract Bonus
```

### Concrete Techniques & Numbers
- **Session Target Length:** `20–35 minutes` for standard Realm Contracts; `45 minutes` hard collapse timer for multi-layer World Boss raids (matching *Hunt: Showdown* and *Deep Rock Galactic* attention arcs) [2][10].
- **Hub-to-Realm Matchmaking Latency:** Keep queue + instance spin-up + `64×64` spatial matrix generation under `12 seconds` by pre-warming headless server containers and streaming only the `6-axis` `WorldSeedConfig` (`< 2 KB`) over NGO rather than large scene downloads [8][10].
- **Two-Tier Inventory Ledger:** Partition player inventories at the database schema level into `HubStash` (ACID-persisted in PostgreSQL/Firestore) and `SessionSatchel` (in-memory on the dedicated instance server, committed atomically to `HubStash` *only* upon a verified `ExtractionComplete` RPC) [8][9].

### Real-Game Examples
- ***Hades* (Supergiant Games):** Turns the House of Hades into a narrative, mechanical, and cosmetic sink where returning from every failed or successful run advances character arcs and unlocks weapon aspects [3][4].
- ***Deep Rock Galactic* (Ghost Ship Games):** Uses the Space Rig hub for social rituals, loadout swaps, and biome mission selection before dropping squads into disposable procedural caves [10].
- ***Warframe* (Digital Extremes):** Bridges persistent Orbiter/Relay hubs with modular planetary/Duviri missions that temporarily alter combat rules while feeding permanent horizontal unlocks back to the hub [6][7].

### Common Pitfalls & Anti-Patterns
- **Empty Warehouse Hubs:** Making the Main God Hub a sterile menu screen strips away social identity; include a live firing range (`TrainingDummyTarget`), visible squad banners, and physical contract terminals.
- **Unbounded Realm Timers:** Allowing players to camp a procedural realm indefinitely collapses tension and inflates dedicated server hosting costs; always pair a soft escalation phase (e.g., Blood Moon at `25 min`) with a hard realm collapse (`35–45 min`).

---

## 2. Risk-Reward Calibration & "Gear Fear" Mitigation

### Principles
Extraction loops create unmatched emotional highs because players hold unbanked value they can lose before reaching the exit [1][2]. However, pure hardcore full-loot loss creates **Gear Fear**—players hoard their best gear in the stash forever and deploy only with cheap throwaway kits, flattening combat variety and accelerating casual churn [1][3].

### Concrete Techniques & Numbers
1. **Protected Core vs. Unsecured Satchel Split:**
   - **Soul-Bound Core (Never Lost):** Base firearm/melee weapon, equipped Transformation Cards (`T6`), and unlocked blueprint recipes.
   - **Unsecured Satchel (Dropped on Death):** Harvested Spirit Veins, Sunken Relics, Boss Essence Cores, and consumable talismans gathered during the run.
   - **Safe Pouch (`1–2` Slots):** Tiny insured container allowing a solo player to secure a single rare blueprint fragment even if ambushed near extraction (preventing total zero-progress sessions) [1][3].
2. **Tiered Extraction Portals:**
   - **Early Safe Exits (`10–20 min`):** Lower Karma multiplier (`1.0×`), quiet activation, minimal boss interference.
   - **High-Risk Core Extraction (`20–35 min`):** Requires defeating the Sector World Boss (`Ignis-Vael` or Layer 0 Crypt Guardian) or holding a `25 s` beacon channel (`1.75×–2.5×` Karma & guaranteed rare Card Shard) [2][10].
3. **Failure Cushioning (Roguelite Floor):**
   - Grant `25–35%` of earned Mission Karma and `100%` of Bestiary / Lore / Achievement progress on squad wipe, ensuring every run moves an account bar forward [3][4].

| Loss Model | Adrenaline High | Casual Retention | Gear Variety Deployed | Fit for Infinite Flow |
|---|---|---|---|---|
| **Full-Loot Wipe (*Tarkov*)** | Extreme | Low (high gear fear) | Low (budget meta) | Niche hardcore mode only [1][3] |
| **Zero-Loss Dungeon (*Standard MMO*)** | Low | High | High | Weak extraction tension |
| **Core-Safe + Satchel-Risk + Safe Pouch** | High | High | Very High (players bring T6 builds) | **Recommended ZendaUnity default** [3][4] |

### Common Pitfalls & Anti-Patterns
- **Extraction Camping Without Counterplay:** Placing only one exit portal in a choke point encourages degenerate camping in PvPvE realms. Always spawn `3+` spatially separated portals across the `4096 m` map and expose nearby camper threat via diegetic portal pulse audio/color shifts [2].
- **Punishing Squad Revives Too Harshly:** If a teammate dies early in a 30-minute realm with no revival mechanic, they abandon the session. Include high-risk **Resurrection Altars** inside cleared POIs that consume Karma or trigger a brief AI wave.

---

## 3. Horizontal Progression & Transformation Card (`T6`) Synergy

### Principles
In his landmark GDC 2019 talk *"Designing Path of Exile to Be Played Forever"*, Chris Wilson emphasized that long-lived action RPGs survive through **build combinatorics and mechanical sidegrades**, not infinite linear stat multiplication [5]. Vertical power creep (`Item Level 100 -> 500 -> 2000`) invalidates older realms, splits friend groups by gear score, and destroys PvP/boss balance [5][6].

### Concrete Techniques & Numbers
1. **Strict Power Ceiling + Build-Defining Sidegrades:**
   - Cap baseline raw weapon DPS growth across progression tiers at **`+25–35%` total** from starter gear to endgame—keeping early-realm players competitive in squad play [6][7].
   - Deliver `70%+` of perceived power through **Transformation Cards (`TransformationCardSO`)** that alter *how* the player fights rather than merely inflating damage numbers:
     - *Example A (Mobility/Aerial):* Celestial Crane Form — `0.65×` gravity, double air-dash, reduced melee poise, ideal for `Heavenworld Celestial` skybridges.
     - *Example B (Tank/Focus):* Obsidian Juggernaut Form — `+40%` Blue Focus Stance damage, magma immunity, `-20%` sprint speed, tailored for `Netherworld Abyss`.
     - *Example C (Stealth/Spectral):* Wraith Blade Form — phase-dodge through projectiles, sanity-drain immunity, lower max HP, built for `Ghost & Spirit Realm`.
2. **Synergy Tags & 3-Slot Deck Limits:**
   - Limit active combat decks to **`3` Transformation Cards** (`1` Primary Form + `2` Passive Resonance Modifiers) with explicit synergy tags (`[Flame]`, `[Parry]`, `[Aerial]`, `[Necrotic]`).
   - Enforce server-authoritative cooldowns, energy costs, and duration timers on `TransformCardIntent` RPCs so clients cannot chain forms or stack expired stat multipliers [8][9].
3. **Realm Counter-Building (Why Horizontal Matters):**
   - Because each Infinite Flow Realm advertises its 6-axis hazards on the Contract Board before deployment (`Gravity 1.25×`, `Flooded Lower Basin`, `Sanity Drain`), players collect diverse Transformation Cards as specialized *tools* rather than discarding old cards when a higher-level one drops [6][7].

### Common Pitfalls & Anti-Patterns
- **Multiplicative Stack Explosions:** Allowing `5+` uncapped `"more damage"` multipliers produces `10×–100×` DPS outliers that trivialize World Bosses (`Ignis-Vael`) [5]. Use additive pools for same-category bonuses (`+Damage%`) and cap net transformation burst multipliers at `<= 1.6×` sustained DPS, validated by `Tools/verify_balance.py` Monte Carlo runs.
- **Unreadable Visual Silhouettes:** If a Transformation Card drastically alters a player's hitbox or combat rules without a clear shader/silhouette shift, PvP and co-op readability collapses. Pair every `TransformationCardSO` with a distinct shader rim, audio stinger, and consistent `CHARACTER_HURTBOX` bounds.

---

## 4. Realm Mission Contracts, Mutators & Escalation

### Principles
Static procedural maps become predictable once players learn optimal farming routes. *Hades* (Pact of Punishment) and *Path of Exile* (Map Modifiers / Atlas) solve content fatigue by letting players **opt into explicit difficulty mutators** that reshape tactical decisions in exchange for targeted rewards [3][5].

### Concrete Techniques & Numbers
- **Primary + Optional Secondary Contract Structure:**
  - *Primary Mandate (Required for Full Extraction):* e.g., `"Harvest 3 Spirit Veins"`, `"Assassinate Ignis-Vael"`, or `"Extract 5 Sunken Shrine Relics"`.
  - *Optional Bonus Bounties (`2` per realm):* e.g., `"Clear Layer 0 Crypt Boss"`, `"Zero Squad Downs"`, `"Extract After Blood Moon Begins"`.
- **Composable Mutator Budget (`Heat 0–15`):**
  - Each mutator carries a discrete difficulty weight (`+1` to `+3` Heat) and a non-currency reward shift (`+15%` rare Card Shard weight, guaranteed Era Accent cosmetic blueprint, or extra Safe Pouch slot unlock):
    - *Heavy World (`+2` Heat):* Gravity `1.25×`, jump height `-20%`, fall damage `+50%`.
    - *Blood Moon Tide (`+3` Heat):* AI Director Relax window shortened by `40%`; elite spawn cadence doubled after minute `15`.
    - *Ironman Compass (`+2` Heat):* Minimap hidden; rely strictly on diegetic sightlines, smoke beacons, and portal pulses.
    - *Fragile Shields (`+2` Heat):* Player poise recovery delayed by `+1.5 s`.

---

## 5. Infinite Flow Economy Sinks & Anti-Inflation Controls

### Principles
Extraction games suffer a classic **rich-get-richer death spiral**: early hardcore players accumulate massive currency stockpiles, buy out top-tier consumables/gear, and permanently price out new players—forcing disruptive seasonal wipes [1][2][8]. An Infinite Flow economy should remain healthy *without* mandatory total wipes by pairing bounded power ceilings with continuous, desirable **Main God Exchange sinks**.

### Concrete Techniques & Numbers
1. **Dual-Currency Separation:**
   - **Karma Points (Soft / High-Velocity Currency):** Earned from monsters, contracts, and relics; drained continuously by Loadout Insurance, Portal Key crafting, Consumable Talismans, Realm Seed Rerolls, and `10–15%` Exchange listing fees [8].
   - **Realm Essence / Boss Shards (Bound / Prestige Currency):** Dropped exclusively by high-Heat contracts and World Bosses; strictly **Bind-on-Pickup (BoP)** to prevent RMT (Real Money Trading) stockpiling and gold-seller botting [8].
2. **Evergreen Structural Sinks:**
   - **Realm Seed Focusing:** Spend Karma at the Main God Terminal to lock `2` of the `6` World Seed axes (e.g., guaranteeing `Era 5 Glass Skyscrapers` + `Sunken Relic` pool) when hunting specific blueprints.
   - **Sanctuary / Guild Hall Construction:** Sink surplus architectural materials and Karma into permanent decorative/utility hub structures (expanded crafting benches, trophy pedestals, realm portal shortcuts) [4].
   - **ACID Transaction Integrity:** Every hub exchange, card fusion, and extraction bank commit executes inside a single database transaction keyed by a client-generated UUID `op_id` with Optimistic Concurrency Control (`version` column), rejecting duplicate or race-condition writes [8][9].

---

## 6. Cross-Realm Session Lifecycle & Disconnect Policies

### Principles
In a hybrid MMO/extraction game, network disconnects or intentional Alt-F4 ("combat logging") can break fairness if unhandled.

### Concrete Techniques & Numbers
- **Server-Owned Session State Machine:** `Lobby -> SeedSync -> Active -> Escalating -> Collapsing -> Extracting -> Settled`.
- **Combat-Log Protection:** When a player disconnects mid-realm, their character avatar persists on the server for **`45–60 seconds`** (vulnerable to nearby AI/PvP) unless inside a consecrated Sanctuary Ring; reconnecting within `120 s` seamlessly reattaches the client to their live `NetworkObject` [9].
- **Atomic Extraction Settlement:** Upon completing a portal channel, the dedicated server freezes the player's `SessionSatchel`, posts a signed settlement payload to the persistent Hub backend (`POST /api/settlements` with `idempotency_key`), awaits HTTP `200`, and only then transitions the client back to the Main God Hub—guaranteeing zero lost loot or double-claimed extractions on crash [8][9].

---

## 7. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `TransformationCardSO.cs` | Add synergy tags, bounded DPS caps (`<= 1.6×`), realm-counter utility perks, and server-validated cooldown/duration fields. | **P1** |
| `WorldSeedConfig.cs` | Serialize the 6-axis Realm Contract + Heat Mutators (`< 2 KB`) and replicate via `NetworkVariable` on session join. | **P1** |
| `SessionSatchel.cs` / `PROTOCOL.md` | Split `HubStash` (persistent) from `SessionSatchel` (realm-scoped) with `1–2` insured Safe Pouch slots and idempotent `ExtractionSettlement` commit. | **P1** |
| `ExtractionPortalController.cs` | Spawn `3+` spatially separated portals with server-authoritative `20 s` channel timers, diegetic beacon audio/VFX, and escalating Karma multipliers. | **P2** |
| `MainGodExchangeService` | Implement BoP Boss Shards vs. BoE gear, `10–15%` exchange tax sinks, and `op_id` + OCC `version` transaction guards. | **P2** |

---

## Glossary

- **Gear Fear:** Player anxiety over deploying valuable equipment into a high-stakes run where death forfeits gear, often causing hoarding and player churn [1][3].
- **Heat / Mutator Budget:** Opt-in run modifiers (*Hades* Pact of Punishment) that elevate difficulty along specific axes in exchange for targeted rewards [3].
- **Horizontal Progression (Sidegrades):** Expanding a player's tactical options and build archetypes without infinitely raising baseline numerical stat ceilings [5][6].
- **Idempotency Key (`op_id`):** A unique operation identifier ensuring retried extraction commits or trades execute at most once [8].
- **Main God Space (Meta-Hub):** The persistent, non-combat social sanctuary connecting disposable Infinite Flow procedural realms.
- **Safe Pouch:** A small insured inventory container (`1–2` slots) whose contents survive a failed extraction run [1][3].

---

## Sources

[1] https://www.levelinfinite.com/news/what-are-extraction-shooters/ — Overview of extraction shooter risk-reward loops, gear loss mechanics, and session-based stakes.
[2] https://www.galaxy.com/insights/research/ — Industry analysis of extraction game retention, gear fear mitigation, and soft-core extraction progression hybrids.
[3] https://www.gdcvault.com/play/1027599/ — Supergiant Games *Hades* GDC design insights on roguelite meta-loops, making failure feel rewarding, and Pact of Punishment mutators.
[4] https://www.gamedeveloper.com/design/how-hades-uses-failure-to-drive-narrative-and-progression — Breakdown of hub sinks, Mirror of Night progression, and narrative pacing across runs.
[5] https://www.youtube.com/watch?v=pM_5S55jUzk — Chris Wilson (Grinding Gear Games), GDC 2019: *"Designing Path of Exile to Be Played Forever"* covering horizontal build combinatorics, Atlas/map mutators, and power creep resets.
[6] https://www.gdcvault.com/ — Digital Extremes *Warframe* design talks on horizontal Mastery progression, mod sidegrades, and alternate game-rule islands (Duviri/Railjack).
[7] https://www.gamedeveloper.com/design/horizontal-vs-vertical-progression-in-live-service-games — Systems analysis contrasting vertical item-level treadmills against horizontal tool-kit expansion.
[8] https://www.gamedeveloper.com/programming/building-an-exploit-proof-mmo-economy — Engineering patterns for ACID inventory ledgers, `op_id` idempotency, OCC version locks, and structural currency sinks.
[9] https://docs-multiplayer.unity3d.com/netcode/current/about/ — Unity Netcode for GameObjects 2.x official documentation on server-authoritative RPCs, connection approval, and session state synchronization.
[10] https://www.gdcvault.com/ — Ghost Ship Games *Deep Rock Galactic* postmortem on hub-to-procedural-mission cadence, `20–35 min` session arcs, and extraction drop-pod climaxes.
[11] https://www.youtube.com/watch?v=4a1B2G7X0jQ — Hunt: Showdown systems design breakdown on multi-exit spatial placement, bounty beacons, and moderate-friction hunter permadeath.
[12] https://www.gdcvault.com/play/1025683/ — Risk of Rain 2 developer talk on time-based difficulty scaling, item synergy stacks, and run escalation pacing.
[13] https://www.gamedeveloper.com/design/preventing-power-creep-in-action-rpgs — Mathematical modeling of additive vs. multiplicative modifier buckets and bounded burst multipliers.
[14] https://www.gamedeveloper.com/design/designing-fair-pvpve-extraction-zones — Analysis of extraction camping countermeasures, audio-visual channel telegraphs, and dynamic exit openings.
[15] https://docs.unity3d.com/6000.0/Documentation/Manual/class-ScriptableObject.html — Unity 6 ScriptableObject architecture for data-driven `TransformationCardSO` and `WorldSeedConfig` definitions.
[16] https://www.postgresql.org/docs/current/transaction-iso.html — PostgreSQL transaction isolation and optimistic concurrency control patterns for persistent HubStash settlement commits.

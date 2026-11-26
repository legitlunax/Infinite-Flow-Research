# Infinite Worlds Multiverse Catalog: 16 Trial Realms, World-Rule Mutators & Procedural Injectables

In classic **Infinite Flow (`无限流` / Main God Space `主神空间`)** fiction across WTR-Lab and Qidian, players do not stay trapped in one medieval fantasy kingdom — every Main God deployment drops them into a **radically different genre and survival rule-set**: from *Zombie Megacities* and *Cyberpunk Spires* to *Xianxia Sword Sects*, *Victorian Eldritch Harbors*, *Rule-Type Horror Towers (`规则怪谈`)*, and *Orbital Void Derelicts* [1][2][3][4]. Grounded in *Remnant 2*'s macro-tile "injectable" director and *Deep Rock Galactic*'s biome hazard mutators, this guide specifies how ZendaUnity scales from `8` baseline fantasy realms to **`16+` distinct Infinite Flow trial worlds** while reusing **`> 85%`** of its existing 5 Architectural Era Kits and `URP_ModularTrimDOTS` shader pipeline [5][6][7][8].

---

## Key Takeaways

- **Infinite Worlds Come from Recombining 4 Orthogonal Layers — Not Building 16 Separate Games:** Pair **Architectural Era Shells (`Era 1–5`)** + **DOTS Shader/Atmosphere Overrides** + **Systemic World-Rule Mutators (`IWorldRuleMutator`)** + **Themed Main God Mission Graphs** to ship 16 genre-distinct worlds on the same `226`-model foundation (`<= 18` incremental accent props per expansion wave) [5][7][9].
- **Every World Needs One Signature "Main God World Rule (`世界规则`)" That Changes How Players Play:** Aesthetic re-skins wear off in 5 minutes. Like *Deep Rock Galactic*'s biome anomalies and *Rule-Type Horror* novels, each realm must alter one core gameplay loop — acoustic noise escalation in *Quarantine Megacity*, Sanity (`SAN`) management in *Backlund Eldritch Harbor*, thermal boiler relays in *Frost-Clockwork Citadel*, or 3 seeded survival taboos in *Liminal Rule-Horror Tower* [3][4][7][8].
- **Adopt *Remnant 2*'s Procedural "Injectables" for Cross-Run Discovery:** Alongside the 4 macro quest sites (*Main*, *2 Branch*, *1 Hidden*), stamp `1–2` randomized **Injectable Micro-Events** per realm seed (cursed shrines, trapped NPCs, hidden vendor alcoves, rival Reincarnator ambushes) so even returning to the same World Archetype produces new lore and Branch Plot Grades [5][6].
- **Keep Universal Combat Roles Consistent Across Genres:** Whether an enemy is an *Orc Grunt*, a *Quarantine Runner*, a *Corp Cyber-Enforcer*, or a *Cultist Zealot*, map them onto the same **5 universal `MonsterBrain` combat roles** (`09 §2`) and **Tripo3D `Unity Humanoid`** rigs so melee parries, gunplay falloff, and `CombatTokenCoordinator` never break when switching genres [10][11].

---

## 1. The Combinatorial Multiverse Formula

### Principles
Building 16 completely bespoke worlds from scratch is an indie studio death sentence (`06 §2`). Both ***Remnant 2*** (handcrafted macro-tiles shuffled by a World Director + randomized side "injectables") and ***Deep Rock Galactic*** (mission-specific topologies + biome hazards + warning mutators) prove that **constrained proceduralism** creates endless perceived variety when **geometry**, **lighting/shaders**, **mission topology**, and **environmental rules** vary independently [5][6][7][8].

### Four-Layer Reuse Stack
1. **Layer 1 — Structural Kit (`Era 1–5` Trim-Sheet Shells):** Already built once (`56` base shells + `68` era hero pieces). Zero new wall/floor geometry needed for new worlds [12].
2. **Layer 2 — Atmosphere & DOTS Shader Override (`1` ScriptableObject):** Swaps directional lighting, URP fog volume, skybox, `_InstanceTint`, `_WeatheringMask` (moss / snow / neon-wet / ash / rust), and glass emission via `URP_ModularTrimDOTS.shader` (`08 §4`) [12][13].
3. **Layer 3 — Systemic World-Rule Mutator (`IWorldRuleMutator`):** One clean C# rule component plugged into the realm server session (e.g., `AcousticHordeRule`, `SanityDrainRule`, `ThermalExposureRule`, `TabooRuleEngine`, `ZeroGVectorRule`) [7][8].
4. **Layer 4 — Themed Mission Graph & Camp Roster (`RealmThemeSO`):** Reskins the 4 stamped Main God mission sites (`10 §2–3`) so the exact same Jigsaw camp stamper builds an *Orc Village* in Fantasy, a *Quarantine Hospital* in Zombie Apocalypse, or a *Syndicate Black Market* in Cyberpunk [5][6].

---

## 2. Eight Expanded Infinite Flow Trial Worlds (Worlds #9–#16)

Complementing the 8 core fantasy/planar worlds in `ProjectTips.md` (*Sunken Ash, Elf Forest, Orc Frontier, Demihuman Kingdoms, Ghost Spirit, Undead Crypt, Netherworld, Heavenworld*), these **8 multi-genre Infinite Flow worlds** unlock the full WTR-Lab "Main God Space" fantasy across `Era 1–5`:

| # | Trial World Archetype | Base Era Kits Reused | Gravity & Atmosphere Override | Signature World Rule (`世界规则`) | Stamped Main God Quest Sites (`[O] / [G] / [W] / [H]`) | Apex Boss & Extraction Hook |
|---|---|---|---|---|---|---|
| **9** | **Quarantine Megacity** *(Zombie Apocalypse / `丧尸末世`)* | `Era 4` Concrete + `Era 3` Brick | `1.00×` · Overcast acid rain, flickering red hazard strobes, rust/grime | **Acoustic Horde Escalation:** Unsuppressed gunfire spikes `AIThreatDirector` noise heat `2.5×`, pulling roaming infected swarms; melee/suppressed clears keep stealth [1][2]. | *Quarantine Hospital Ward* `[O]`, *Subway Raider Den* `[G]`, *Bio-Lab Zero Lair* `[W]`, *CDC Antidote Vault* `[H]` | **Tyrant Bio-Behemoth** · Extract Bio-Vaccine Core before chopper timer expires. |
| **10** | **Neon Kowloon Megaspire** *(Cyberpunk / `赛博朋克`)* | `Era 5` Glass Tower + `Era 4` Concrete | `1.00×` · Wet neon reflections, cyan/magenta holo-signs, vertical rain | **Corp Bounty & Firewall Jamming:** Clearing a *Syndicate Market* or *Server Den* hacks the city ICE grid, disabling automated turret cover around the Boss Vault [3]. | *Syndicate Street Market* `[O]`, *Sub-Grid Server Den* `[G]`, *Arasaka-Style Core Vault* `[W]`, *Black-ICE Rogue Shrine* `[H]` | **Chrome Valkyrie Enforcer** · Extract Neural-Chip Blueprints from rooftop helipad. |
| **11** | **Nine-Heavens Sword Sect** *(Xianxia Cultivation / `修仙宗门`)* | `Era 1` Colonnade + `Era 2` Timber Roofs | `0.78×` · Golden Qi mist, jade/gold trim, floating terraced stone | **Heavenly Tribulation Lightning:** Channeling Spirit Veins calls down telegraphed golden lightning bolts (`3.5 s` ground ring) that deal heavy posture damage to *both* players and bosses [4]. | *Outer Alchemy Pavilion* `[O]`, *Demon-Beast Spirit Cave* `[G]`, *Sword-Tomb Sanctum* `[W]`, *Immortal Dao Stele* `[H]` | **Fallen Sword Sovereign** · Survive Tribulation & harvest 3 Nascent Spirit Cores. |
| **12** | **Backlund Eldritch Harbor** *(Victorian Horror / `克苏鲁`)* | `Era 3` Industrial Brick + `Era 2` Gothic | `1.00×` · Dense sepia gaslamp fog, blood-moon tint, wet cobblestone | **Sanity (`SAN`) & Whispering Truths:** Anomalies drain `SAN` (`0–100`); below `40 SAN`, audio cues distort and phantom stalkers spawn unless players ignite Consecrated Gaslamps [3][4]. | *Plague-Doctor Asylum* `[O]`, *Smuggler Canal Catacomb* `[G]`, *Drowned Choir Cavern* `[W]`, *Sunken Star-Altar* `[H]` | **The Drowned Choir Herald** · Purify 3 Eldritch Relics without hitting `0 SAN`. |
| **13** | **Liminal Rule-Horror Tower** *(Rule-Type Horror / `规则怪谈`)* | `Era 4` Concrete + `SubLayer0–2` Corridors | `1.00×` · Flickering fluorescent amber, desaturated tiles, oppressive hum | **3 Seeded Main God Taboos:** Each seed rolls 3 explicit survival rules posted at spawn (e.g., *"Freeze during Red Flicker"*, *"Close Safe-Room Doors"*, *"Never sprint in Sector B"*). Breaking a rule unleashes an invincible Stalker for `45 s` [3][4]. | *Noticeboard Ward* `[O]`, *Tape Archive Tunnel* `[G]`, *Supervisor's Office* `[W]`, *Room 404 Anomaly* `[H]` | **The Rule-Keeper Mimic** · Decode contradictions in the rules to unlock the true roof exit. |
| **14** | **Primeval Ruin Jungle** *(Lost World / `史前遗迹`)* | `Era 1` Megalithic + Dense Canopy Foliage | `1.02×` · Humid emerald sunshafts, volcanic geysers, mossy basalt | **Apex Food-Chain Ecology:** Wild predators and rival camp factions are mutually hostile — players can bait a roaming Rex into a Raider Outpost to trigger organic three-way chaos [7]. | *Poacher Timber Outpost* `[O]`, *Raptor Nesting Cavern* `[G]`, *Volcanic Rex Crater* `[W]`, *Amber Ziggurat* `[H]` | **Obsidian Tyrant-Drake** · Harvest Primal Gene Vials before volcanic eruption countdown. |
| **15** | **Frost-Clockwork Citadel** *(Steampunk Frost / `蒸汽霜寒`)* | `Era 3` Brick + `Era 5` Steel/Glass + Snow | `1.05×` · Driving blizzard whiteout, warm orange steam vents, frost patina | **Thermal Exposure & Relay Boilers:** Standing outside heat radii builds `Frostbite` (slowing stamina/reload); clearing a camp lights its Steam Boiler, permanently creating a warm safe corridor [7][8]. | *Frozen Foundry Mill* `[O]`, *Ice-Golem Mine Shaft* `[G]`, *Great Steam-Heart Core* `[W]`, *Buried Brass Observatory* `[H]` | **Clockwork Borealis Colossus** · Overcharge the Central Furnace & extract Heat Cores. |
| **16** | **Orbital Void Derelict** *(Sci-Fi Hulk / `星际废船`)* | `Era 5` High-Tech + `Era 4` Bulkheads | `0.45×` · Hard vacuum starfield, cold emergency strobes, metallic hull | **Hull Breach & Low-G Vectoring:** Shattering reinforced viewport glass vents room atmosphere (draining O2 timer + sucking light debris); `0.45×` gravity enables huge vertical leaps across broken decks [8]. | *Hydroponics Bio-Deck* `[O]`, *Reactor Cooling Shaft* `[G]`, *Hive-Bridge Sanctum* `[W]`, *Captain's Black-Box Vault* `[H]` | **Void-Swarm Matriarch** · Recover Flight Recorder & reach Escape Pod before hull scuttles. |

---

## 3. Systemic World-Rule Mutators & Procedural "Injectables"

### Concrete Engineering Architecture
1. **Six Reusable `IWorldRuleMutator` Components (Server-Authoritative):**
   - Implement a lightweight interface (`OnRealmTick(float dt)`, `OnPlayerAction(PlayerIntent)`, `OnSiteCleared(int siteId)`) driven inside `AIThreatDirector` and `RealmRuleManager`:
     - `AcousticHordeRule` (*Quarantine Megacity*, *Netherworld*)
     - `SanityDrainRule` (*Backlund Eldritch*, *Ghost Spirit Realm*)
     - `ThermalExposureRule` (*Frost-Clockwork Citadel*, *Azure Wolf Cave*)
     - `TabooRuleEngine` (*Liminal Rule-Horror Tower* — evaluates 3 seeded boolean predicates per tick and triggers Stalker spawn on violation)
     - `TribulationWeatherRule` (*Nine-Heavens Sword Sect* — synchronized deterministic lightning strikes using `WorldEnvState`)
     - `LowGravityVacuumRule` (*Orbital Void Derelict*, *Heavenworld Celestial* — scales `FirstPersonMMOController` jump arcs and O2 drain zones)
2. ***Remnant 2*-Style Procedural "Injectables" (`1–2` per Realm Seed):**
   - After stamping the 4 main quest sites (`10 §2`), pick `1–2` unused `Wilderness` or `SubLayer0` cells and inject a self-contained micro-event from a shared pool of `8` cross-genre injectables [5][6]:
     - *Wandering Main God Broker* (trades Karma mid-run for emergency ammo or Safe-Pouch extraction)
     - *Cursed Bloodline Altar* (sacrifice `35%` Max HP for a guaranteed `+1` Branch Plot Grade bonus)
     - *Rival Reincarnator Squad Ambush* (AI squad using player weapons & `T6` cards — iconic WTR-Lab Infinite Flow trope!) [1][2]
     - *Collapsed Shortcut Tunnel* (dynamite/melee-breakable wall linking Branch Camp `[O]` directly to Boss Cave `[W]`)
     - *Hidden Rule-Contradiction Note* (reveals a safe loophole in the current World Rule mutator)

---

## 4. Zero-Bloat Asset Reuse Across All 16 Worlds

| Expansion Wave | Worlds Unlocked | New Structural Shells Needed | New TRELLIS.2 Accent Props | New Tripo3D Faction Reskins / Rigs | Total Incremental VRAM Impact |
|---|---|---:|---:|---:|---:|
| **Core M1–M3 (8 Fantasy/Planar Worlds)** | Sunken Ash, Elf, Orc, Demihuman, Ghost, Undead, Nether, Heaven | `56` (already budgeted) | `140` (already budgeted) | `30` (already budgeted) | `0 MB` (Baseline `<= 1.2 GB`) |
| **Wave A: Modern & Sci-Fi (+4 Worlds)** | Quarantine Megacity, Neon Kowloon, Rule-Horror Tower, Orbital Derelict | `0` *(reuses Era 4 & Era 5)* | `12` *(barricades, holo-terminals, hospital beds, cryo-pods)* | `6` *(Infected Runner, Cyber-Guard, Void Stalker, Mimic, 2 Bosses)* | `+85 MB` *(streamed per realm via Addressables)* |
| **Wave B: Genre Classics (+4 Worlds)** | Nine-Heavens Xianxia, Backlund Eldritch, Primeval Jungle, Frost-Clockwork | `0` *(reuses Era 1, 2, 3)* | `14` *(alchemy cauldrons, gaslamps, steam boilers, dino skulls)* | `6` *(Rogue Cultivator, Cultist, Raptor, Steam Golem, 2 Bosses)* | `+90 MB` *(streamed per realm via Addressables)* |

Because Unity 6 Addressables loads **only the active realm's bundle** (`<= 1` realm resident at a time), scaling from `8` worlds to **`16` Infinite Flow worlds adds `0 MB` to runtime VRAM ceilings**!

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/World/IWorldRuleMutator.cs` | Define the server-authoritative `IWorldRuleMutator` contract and implement the first 3 composable rules (`AcousticHordeRule`, `SanityDrainRule`, `ThermalExposureRule`) driven by `WorldSeedConfig`. | **P1** |
| `Assets/_Project/Data/Realms/RealmThemeSO.cs` | Decouple `RealmMissionGraphGenerator` quest-site names, faction rosters, and shader overrides into `RealmThemeSO` assets so one Jigsaw stamper supports all 16 worlds cleanly. | **P1** |
| `Assets/_Project/Scripts/World/ProceduralInjectablePlacer.cs` | Stamp `1–2` *Remnant 2*-style micro-event Injectables (Wandering Broker, Rival Reincarnator Squad, Cursed Altar, Shortcut Tunnel) per seed on unused wilderness/cave cells. | **P2** |
| `Assets/_Project/Scripts/World/TabooRuleEngine.cs` | Implement the `规则怪谈` (Rule-Horror) 3-taboo predicate engine for *Liminal Rule-Horror Tower* and high-Heat contracts, surfacing rules diegetically on spawn noticeboards. | **P2** |

---

## Glossary

- **Injectable (*Remnant 2* pattern):** A self-contained, seed-rolled micro-event or secret room inserted into an unused socket of a procedural world to guarantee cross-run discovery [5][6].
- **Main God World Rule (`世界规则`):** A realm-wide systemic mechanic (Acoustic Heat, Sanity `SAN`, Thermal Exposure, Survival Taboos, Low-G Vacuum) that transforms combat and traversal beyond visual re-skinning [3][4][7].
- **Rival Reincarnator Squad (`轮回者小队`):** Iconic Infinite Flow trope where another team of Main God players competes for the same realm objectives, modeled as elite AI squads or opt-in PvPvE invasions [1][2].
- **Rule-Type Horror (`规则怪谈`):** Popular WTR-Lab/Chinese web-novel sub-genre where survival depends on obeying (and spotting contradictions within) explicit posted dungeon rules [3][4].

---

## Sources

[1] https://wtr-lab.com/en/tag/infinite-flow — WTR-Lab Infinite Flow (`无限流`) catalog documenting multi-genre Main God Space trial worlds (zombie apocalypse, cultivation, sci-fi, horror).
[2] https://wtr-lab.com/en/serie-42/terror-infinity — *Terror Infinity* (`无限恐怖`) structural reference for hub-to-multi-genre trial deployments, squad dynamics, and survival-rule contracts.
[3] https://wtr-lab.com/en/tag/survival-game — WTR-Lab survival-game & rule-type horror (`规则怪谈`) taxonomy detailing explicit survival taboos, sanity values, and anomaly worlds.
[4] https://wtr-lab.com/en/tag/cultivation — WTR-Lab Xianxia/Cultivation and Cosmic Horror world-building tropes integrated into Infinite Flow system loops.
[5] https://www.gamedeveloper.com/design/procedural-generation-in-remnant-2 — Design analysis of *Remnant 2*'s World Director, handcrafted macro-tile assembly, and procedural "injectable" side events.
[6] https://remnant2.wiki.fextralife.com/Locations — Structural documentation of *Remnant 2*'s multi-storyline tile permutation and secret injectable system across contrasting worlds.
[7] https://www.youtube.com/watch?v=9vA4zN1vQ3A — Ghost Ship Games talk on *Deep Rock Galactic*'s biome hazard architecture, mission-driven cave topologies, and warning mutators.
[8] https://deeprockgalactic.wiki.gg/wiki/Mutators — *Deep Rock Galactic* biome hazard and mission mutator taxonomy (Low Gravity, Lethal Enemies, Shield Disruption, Thermal Hazards).
[9] https://docs.unity3d.com/Packages/com.unity.addressables@2.3/manual/index.html — Unity 6 Addressables per-realm bundle isolation ensuring additional worlds add zero active VRAM overhead.
[10] https://www.gdcvault.com/play/1021848/ — Dave Mark GDC talk on role-abstracted Utility AI enabling diverse enemy archetypes to share one core behavior engine.
[11] https://docs.unity3d.com/6000.0/Documentation/Manual/Retargeting.html — Unity 6 Humanoid animation retargeting manual enabling cross-genre faction reskins on shared combat animation graphs.
[12] https://docs.unity3d.com/6000.0/Documentation/Manual/batch-renderer-group-writing-shaders.html — Unity 6 DOTS Instancing shader architecture (`UNITY_ACCESS_DOTS_INSTANCED_PROP`) for zero-material-duplication multi-realm re-skinning.
[13] https://docs.unity3d.com/6000.0/Documentation/Manual/urp/Volumes.html — Unity 6 URP Volume Framework documentation for instant per-world fog, color grading, bloom, and atmospheric overrides.
[14] https://www.gdcvault.com/play/1025610/ — GDC modular environment architecture talk detailing how shared metric shells support radically distinct visual themes via accent prop swaps.

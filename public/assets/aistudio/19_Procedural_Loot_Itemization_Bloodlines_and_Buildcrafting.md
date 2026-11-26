# Procedural Loot, Itemization, Main God Bloodlines & Buildcrafting

In every iconic Infinite Flow / Main God Space (`主神空间`) game, clearing an *Orc Village*, *Goblin Den*, *Azure Wolf Cave*, or *Neon Kowloon Corp Vault* is only half the loop — the compulsive replay engine is bringing **Plot Badges (`支线剧情 D/C/B/A/S`)**, **Reward Points (`奖励点`)**, and **Realm Relics** back to the **Main God Exchange Hall (`主神兑换大厅`)** to forge cross-genre builds (e.g., *Azure-Wolf Bloodline + Cyberpunk Rail-Carbine*, or *Xianxia Sword Qi + Vampire Regeneration*). Without strict mathematical guardrails, cross-genre itemization collapses into multiplicative power-creep (`100×` boss one-shots) or frustrating RNG droughts. This guide specifies ZendaUnity's **orthogonal buildcrafting taxonomy, `O(1)` Vose Alias loot engine, bucketed damage math, and Exchange Hall economy** [1][2][5][7].

---

## Key Takeaways

- **Structure Builds Across 4 Orthogonal Slots (`Bloodline × Weapon × Relic × Runeword`) Driven by Synergy Triggers:** Prevent raw stat bloat by giving each slot a distinct mechanical job — **Bloodlines (`T6` Cards)** alter movement/physiology and unlock signature triggers (`OnParry`, `OnBleedProc`), **Weapons** define mechanical frame-data (`03`/`04`), **Relics** modify tactical utility/mutator resistance, and **Runewords** bridge cross-genre combos (`Melee → Firearm` or `Elemental → Mobility`) [6][7][8].
- **Use Vose's Alias Method (`O(1)`) + Pseudo-Random Distribution (PRD) Pity Counters for Server Loot:** Roll massive multi-realm drop tables in constant `O(1)` time on the dedicated server using Keith Schwarz / Vose Alias tables [1][2], and protect rare Boss Bloodline blueprints with **PRD escalating drop chances** (guaranteed drop by kill `N_max = 6` on `B/A/S` Plot Grades) so bad luck never stalls progression [3][4].
- **Lock Combat Math into 4 Strict Damage Buckets (`<= 2.6×` Synergy Ceiling):** Separate all item affixes into **Base Damage**, **Additive Increased Pool (`+`)**, **Capped Multiplicative Synergy Pool (`×`, hard-capped at `1.60×`)**, and **Crit / Weakspot Multiplier** [5][6]. Never allow unbounded nested multiplicative affixes; enforce automated **Monte Carlo Build Outlier Tests** in CI so optimized builds hit `2.2–2.6×` baseline DPS without one-shotting co-op World Bosses [5][9].
- **Gate High-Tier Exchanges via Dual Currency (`Reward Points + D–S Plot Badges`) & Targeted Salvage:** Mirror classic Infinite Flow progression by pairing common `Reward Points` (earned from camps & kills) with rare **Plot Grade Badges (`D/C/B/A/S`)** earned from Main/Hidden quests (`10 §1`). Allow players to salvage duplicate relics into **Reforge Essence** for deterministic affix locking — eliminating pure gacha frustration while preserving healthy economy sinks (`02 §7`, `07 §5`) [7][10].

---

## 1. Cross-Genre Infinite Flow Build Architecture (`Bloodline × Weapon × Relic × Runeword`)

### Principles
The magic of an Infinite Flow multiverse (`13`) is **genre-clashing buildcraft** — equipping a sci-fi plasma blade alongside an ancient beast bloodline inside an eldritch harbor. To keep `16+` worlds balanced without designing `500` bespoke classes, every character build composes **four orthogonal layers** that communicate through standardized **Combat Event Tags** (`OnMeleeHit`, `OnWeakspotCrit`, `OnPerfectParry`, `OnStatusApply`, `OnKill`, `OnDodge`) [6][7][8].

### The 4 Orthogonal Build Layers

| Slot / Layer | Mechanical Responsibility | Persistence (`07 §2`) | Cross-Genre Examples | Power Budget Cap |
|---|---|---|---|---|
| **1. Bloodline / Transformation (`T6` Card)** | Core physiology, traversal passive, active Transformation burst, and 1 build-defining trigger rule | **Soul-Bound** (Permanent unlock via Main God Exchange) | *Azure Wolf Bloodline* (frost-bleed dash + howl crit window), *T-Virus Tyrant* (HP-for-melee-armor), *Nine-Heavens Sword Heart* (parry emits flying sword qi) | `<= +35%` effective DPS / `<= 1.6×` timed burst (`07 §3`) |
| **2. Primary & Secondary Weapons (`03`/`04`)** | Base damage, fire rate / melee frame-data, recoil pattern, stagger/stance damage, and `2–3` rolled affixes | **Core-Safe** (Equipped gear protected; unextracted drops in Satchel) | *Orc Cleaver-Axe*, *Kowloon Smart-Carbine*, *Eldritch Flintlock*, *Runic Longsword* | Base DPS anchor (`100%` baseline TTK) |
| **3. Realm Relics (`3` Trinket Slots)** | Situational mutator counters (`13 §3`), elemental conversion, and defensive/utility triggers | **Extracted / Tradeable (BoE)** — lost if wiped before extraction | *CDC Thermal Respirator* (immune to toxin/chill), *Goblin Dynamite Pouch* (`OnReload` micro-blast), *Sunken Kelp Idol* | `<= +15–20%` conditional additive value per slot |
| **4. Runewords / Mod Sockets (`2` per Weapon)** | Cross-genre trigger bridges linking melee, gunplay, and bloodline effects | **Craftable & Salvageable** (Karma + Plot Badge sink) | *Gun-Fu Converter* (`OnParry` auto-reloads firearm + next shot `+25%` stagger), *Frost-Arc Conduit* (bleed procs chain frost) | `<= 1` active proc trigger per `1.5 s` ICD (Internal Cooldown) |

### Anti-Exploit Trigger Hygiene
- **Mandatory Internal Cooldowns (ICDs):** Every proc-based affix or Runeword (`OnHit`, `OnCrit`, `OnBleed`) carries a server-enforced ICD (`0.25–2.0 s`) or **Proc Coefficient** (`0.15` for high-RoF SMGs, `1.0` for slow heavy swings) so high-fire-rate weapons never infinitely loop procs and lag the server [6][8].

---

## 2. `O(1)` Deterministic Loot Engine: Vose Alias Tables, PRD Pity & Plot-Grade Scaling

### Principles
All loot generation in ZendaUnity runs **100% server-side** using deterministic seeds (`xxHash32(worldSeed, entityNetId, killTick)`) so clients cannot inspect or spoof drop rolls (`02 §10`). As the item pool scales across `16` realms and `40+` faction camps, naive linear table scans waste server CPU during Blood Moon horde kills [1][2].

### Concrete Loot Generation Architecture
1. **Vose's Alias Method (`O(1)` Sampling):**
   - Preprocess each faction/realm drop table (`OrcVillage_LootTable`, `AzureWolfCave_BossTable`, `KowloonVault_LootTable`) once on server startup into two compact `NativeArray` tables (`float[] prob`, `int[] alias`) [1][2].
   - Each drop roll consumes exactly `2` deterministic RNG draws (`col = rng.NextInt(0, N)` and `u = rng.NextFloat()`) to return the selected item in **strict `O(1)` time**, even across `5,000+` catalog entries [1][2].
2. **Faction-Anchored Target Farming (Zero-Blurry Drops):**
   - Players must know *where* to hunt specific build pieces rather than grinding generic global tables:
     - *Orc Village* → **Blood-Iron Weapons, Heavy Stagger Mods, War-Totem Relics**
     - *Goblin Den* → **Explosive Gadgets, Black-Powder Mods, Salvage Schematics**
     - *Azure Wolf Cave* → **Azure Wolf Bloodline Shards, Frost-Bleed Runewords, Agility Relics**
     - *Neon Kowloon Corp Vault* → **Cyber-Optic Mods, Smart-Firearm Frames, High-Tech Batteries**
3. **Pseudo-Random Distribution (PRD) Bad-Luck Protection:**
   - For rare Boss Bloodline blueprints and `A/S`-tier Relics (base drop rate `p_base = 12%`), track a persistent per-player `pityCounter` in the server ledger (`02 §6`). Each failed boss kill increments effective drop probability (`p_eff = min(1.0, p_base + 0.14 * pityCounter)`), guaranteeing the blueprint by kill `6` and resetting `pityCounter = 0` on drop [3][4].
4. **Main God Plot-Grade (`D → S`) & Heat Multipliers (`10 §1`):**
   - Clearing Main + Branch + Hidden quests raises the extraction **Plot Grade** (`D = 1.0×`, `C = 1.2×`, `B = 1.45×`, `A = 1.75×`, `S = 2.1×` Reward Points + guaranteed `1` high-rarity smart-loot affix reroll biased toward the player's equipped weapon/bloodline tags) [7][10].

---

## 3. Bucketed Damage Math & Preventing Multiplicative Power Creep

### Principles
The #1 live-ops killer in loot-driven RPGs (*Diablo*, *Path of Exile*, *Warframe*) is **uncontrolled multiplicative stacking** — when `6` separate `+40%` affixes multiply (`1.4^6 = 7.5×`), trivializing co-op World Bosses and forcing infinite HP sponge scaling [5][6]. ZendaUnity enforces a strict **4-Bucket Damage Formula** across `CombatMath.cs` [5][6][9].

### Canonical 4-Bucket Formula (`CombatMath.ComputeFinalDamage`)

```text
FinalDamage = BaseWeaponOrSkillDmg
            * (1.0 + Sum(AdditiveIncreasedPool))            // Bucket 1: All "+% Increased" (Elemental, Bleed, Stance, Range)
            * min(1.60, Product(CappedMoreMultipliers))     // Bucket 2: Bloodline / Runeword "More" (HARD CAP 1.60x!)
            * CritAndWeakspotMultiplier                     // Bucket 3: 1.0x normal, 1.5x–2.0x headshot / stagger crit
            * ArmorAndResistanceMitigation                  // Bucket 4: K / (K + EffectiveArmor), asymptotic diminishing returns
```

### Concrete Numerical Guardrails
1. **Additive Pool Dilution (`Bucket 1`):** All conditional damage affixes (*"+12% vs. Orcs"*, *"+15% Frost Damage"*, *"+10% While ADS"*) sum additively inside Bucket 1. Stacking five `+15%` rolls gives `1.75×`, not `2.01×` — encouraging players to invest in utility, survivability, and synergy triggers instead of pure red-number tunnel vision [5][6].
2. **Hard-Capped Multiplicative Ceiling (`Bucket 2 <= 1.60×`):** Active `T6` Bloodline bursts and Runeword damage multipliers share Bucket 2 with a hard engine cap at **`1.60×`** (`07 §3`), guaranteeing no cross-genre combo can ever one-shot `Ignis-Vael` or break PvP/extraction TTK parity [5][9].
3. **Asymptotic Armor & Resistance Formula (`Bucket 4`):** Use `Mitigation = Armor / (Armor + 100 * TargetTier)` (reaching `50%` DR at `100` Armor, `66.7%` at `200`, `75%` at `300`) with a hard `80%` DR ceiling so tank builds stay durable without achieving `100%` invulnerability [6][9].
4. **CI Monte Carlo Build Outlier Gate (`Tools/build_balance_sim.cs`):** Simulate `10,000` randomized legal 4-slot build permutations on every affix balance PR; fail CI if the `99th`-percentile DPS exceeds **`2.65×`** baseline or if any melee-vs-firearm DPS ratio drifts outside `[0.88, 1.12]` (`06 §9`) [9].

---

## 4. Main God Exchange Hall (`主神兑换`) & Deterministic Salvage Sinks

### Dual-Currency Progression Economy
Mirroring classic Infinite Flow novels while keeping multiplayer economies deflation-resistant (`02 §7`, `07 §5`):

| Exchange Tier | Unlock Cost (`Main God Hall`) | Target Content | Economy Sink Role |
|---|---|---|---|
| **Tier D–C (Starter / Utility)** | `300–1,200` Reward Points + `1× D/C` Plot Badge | Basic gun/melee blueprints, thermal/toxin relics, Runeword sockets | Absorbs early camp farm currency (`Orc Village`, `Goblin Den`) |
| **Tier B (Core Bloodline Unlock)** | `3,500` Reward Points + `1× B` Plot Badge | First-stage `T6` Bloodlines (*Azure Wolf*, *Sword Heart*, *Cyber-Reflex*), cross-genre converters | Drives players to complete Hidden/Branch quests (`10 §1`) |
| **Tier A–S (Ascended Sidegrades)** | `8,000–15,000` Reward Points + `1× A/S` Plot Badge | Evolved Bloodline variants (horizontal sidegrades, `07 §3`), custom High-Heat World Seed Modifiers | Long-term aspirational sink without raw vertical stat inflation |
| **Reforge & Affix Lock Bench** | `250` Reward Points + `3×` Salvaged Relic Essence | Lock `1` desired affix and reroll remaining affixes on an extracted weapon/relic | Converts bad-RNG drops into guaranteed deterministic progress [7][10] |

### Zero-Dupe Transactional Integrity
- Every Exchange Hall purchase, salvage, affix reforge, and extraction satchel deposit executes as a single **ACID server transaction** keyed by an idempotent `op_id` and optimistic-concurrency `inventoryVersion` (`02 §6`, `07 §6`), preventing double-spend or trade-window duplication exploits [10].

---

## 5. Mapping to ZendaUnity

| System / File | Concrete Actionable Change | Priority |
|---|---|---|
| `Assets/_Project/Scripts/Loot/VoseAliasLootEngine.cs` | Implement server-authoritative `O(1)` Vose Alias weighted drop tables keyed by deterministic `xxHash32` seeds, faction-anchored pools, and persistent PRD pity counters (`N_max = 6`). | **P1** |
| `Assets/_Project/Scripts/Combat/BucketedDamageSolver.cs` | Enforce the 4-bucket damage formula (`Base × Additive × min(1.60, More) × Crit × ArmorDR`) plus per-affix proc ICDs and weapon proc coefficients inside `CombatMath.cs`. | **P0** |
| `Assets/_Project/Scripts/Progression/BuildSynergyRouter.cs` | Wire the 4 orthogonal build slots (`Bloodline × Weapon × Relic × Runeword`) via standardized `CombatEventTag` listeners (`OnParry`, `OnWeakspotCrit`, `OnBleedProc`) with zero GC allocations. | **P1** |
| `Assets/_Project/Scripts/Economy/MainGodExchangeService.cs` | Implement dual-currency (`Reward Points + D–S Plot Badges`) Exchange Hall unlocks, Relic Salvage / Affix-Lock Reforging, and `Tools/build_balance_sim.cs` (`10,000`-build Monte Carlo CI gate). | **P2** |

---

## Glossary

- **Damage Buckets:** Grouping item stat modifiers into distinct additive (`+`) vs. multiplicative (`×`) mathematical categories to prevent exponential power creep while preserving meaningful build diversity [5][6].
- **Internal Cooldown (ICD) & Proc Coefficient:** Rate-limiting mechanics ensuring rapid-fire weapons do not trigger `OnHit` synergies disproportionately faster than slow heavy weapons [6][8].
- **Plot Grade Badge (`支线剧情 D/C/B/A/S`):** Rare Infinite Flow achievement currency awarded for completing Branch/Hidden world quests and high-rank extractions, gating Bloodline and cross-genre Exchange Hall unlocks (`10 §1`).
- **Pseudo-Random Distribution (PRD) Pity Counter:** Bad-luck protection system that incrementally raises drop probability after each unsuccessful boss kill until a rare blueprint is guaranteed [3][4].
- **Smart-Loot Affix Bias:** Server-side weighting that tilts `1` rolled affix slot on high-grade extraction rewards toward tags matching the player's active weapon or bloodline without eliminating discovery of new archetypes [7][10].
- **Vose's Alias Method:** Preprocessing algorithm that splits any discrete weighted probability distribution into `prob` and `alias` arrays so runtime loot rolls execute in constant `O(1)` time [1][2].

---

## Sources

[1] https://www.keithschwarz.com/darts-dice-coins/ — Keith Schwarz's definitive algorithmic exposition of Vose's Alias Method for exact `O(1)` discrete weighted random sampling.
[2] https://en.wikipedia.org/wiki/Alias_method — Formal mathematical specification and `O(N)` preprocessing proof for the Walker-Vose Alias Method.
[3] https://liquipedia.net/dota2/Pseudo_Random_Distribution — Industry reference for Pseudo-Random Distribution (PRD) escalation curves eliminating extreme RNG droughts in combat and loot drops.
[4] https://www.gdcvault.com/play/1022186/Loot-Drop-Best-Practices — GDC systems design talk covering loot pacing, bad-luck protection, smart-loot biasing, and player perception of fairness.
[5] https://maxroll.gg/d4/resources/in-depth-damage-guide — Detailed breakdown of modern ARPG additive vs. multiplicative damage buckets and why unbounded multiplicative pools break endgame balance.
[6] https://www.poewiki.net/wiki/Stat — *Path of Exile* canonical distinction between additive `Increased/Reduced` vs. multiplicative `More/Less` modifiers and proc rate discipline.
[7] https://gdcvault.com/play/1025683/Designing-Path-of-Exile-to — Chris Wilson (GDC), *Designing Path of Exile to Be Played Forever*, covering itemization depth, deterministic crafting sinks, and replayable buildcrafting loops.
[8] https://gdcvault.com/play/1027591/Building-the-Buildcraft-of-Hades — Supergiant Games / GDC analysis of orthogonal synergy tags (`Duo Boons` / cross-slot triggers) that produce memorable builds without raw stat bloat.
[9] https://gdcvault.com/play/1025794/Math-for-Game-Developers-Balancing — GDC technical talk on Monte Carlo simulation gates for detecting DPS outliers and verifying melee-vs-ranged balance across combinatorial item pools.
[10] https://gdcvault.com/play/1026523/Economy-Design-in-Loot-Shooters — GDC live-ops analysis of salvage-to-reforge deterministic crafting loops and dual-currency gating against inflation.

# MMORPG Server Architecture, Networking & Game Design

Modern action-combat MMORPGs sit at the collision point of two historically opposing engineering disciplines: competitive FPS/brawler netcode (deterministic fixed ticks, client-side prediction, lag-compensated hitbox rewind) and persistent MMO backend architecture (spatial interest management, multi-node world topology, ACID inventory ledgers, and macro-economic balance). This report synthesizes industry engineering talks, postmortems, and reference documentation from *EVE Online*, *Guild Wars 2*, *World of Warcraft*, *Albion Online*, *New World*, *Black Desert Online*, *Final Fantasy XIV*, *Overwatch*, *Valorant*, and Unity's *Netcode for GameObjects* (`NGO`) / *Netcode for Entities* (`NfE`) stacks into concrete architectural blueprints, numeric budgets, and implementation guidance tailored for **ZendaUnity** (`Unity 6000.6.7f1`, `URP 17.6.0`, `Netcode.GameObjects 2.14.0`).

---

## Key Takeaways

- **Enforce server authority at the protocol boundary from day one.** Clients send validated intent messages (`MoveIntent`, `MeleeSwingIntent`, `FirearmShotIntent`), never damage totals, cooldown overrides, or raw position claims; retrofitting authority after launch—as *New World* demonstrated—requires painful rewrites [14][16].
- **Isolate the real-time tick loop from all blocking I/O.** Game simulation nodes must run entirely in RAM and push DB writes, billing, auth, and marketplace updates asynchronously over queues or microservices (`Macroservice` vs. `Microservice` split) [4][7][8].
- **Beat the $O(N^2)$ broadcast cliff early.** Without Area-of-Interest (AOI) filtering and network LOD, 1,000 crowded players at 30 Hz generate $1{,}000{,}000$ state checks per tick (~30M updates/sec); combine spatial grids/quadtrees with tiered update frequencies [17].
- **Match tick rate to combat fidelity and cap rewind windows.** Traditional tab-target or grand-strategy MMOs survive at 1 Hz (*EVE Online*) or ~5 Hz, whereas action/shooter combat needs 30–60+ Hz (*New World* 30 Hz, *Overwatch* 60/63 Hz, *Valorant* 128 Hz) paired with a capped lag-compensation rewind window (150–250 ms rule of thumb) [4][5][14][35][36].
- **Choose world topology to fit your social and technical budget.** Zoned/instanced maps with dynamic scaling (*Guild Wars 2* Megaserver) or regional channels (*Black Desert Online*) are dramatically cheaper to stabilize than seamless multi-server meshing [9][10][37].
- **Guard the economy with ACID transactions and idempotency keys.** Write-behind caches need optimistic concurrency control (`version` columns), unique operation UUIDs (`op_id`), and synchronous flushes on trades/logouts to prevent crash-rollback item duplication.
- **Design sinks before faucets.** Every mob drop, quest reward, and gathering node prints currency/items; without proportional sinks (marketplace taxes such as *WoW*'s 5–15% AH cut, repair/upkeep fees, item destruction/trashing), hyperinflation ("mudflation") destroys progression [12][26].
- **Mix horizontal breadth with vertical goals to prevent churn.** Pure vertical gear treadmills invalidate older content and accelerate burnout (*WildStar*), whereas horizontal utility systems (*GW2* Masteries) keep open-world zones evergreen [34].
- **Eliminate open-world kill stealing.** Universal participation tagging plus dynamic event scaling (*GW2*) turns crowded world-boss arenas from griefing vectors into cooperative retention engines [32][33].
- **Anti-cheat software cannot fix broken server trust.** Kernel drivers (e.g., *Riot Vanguard*) protect client memory integrity, but economic exploits, teleportation, and invulnerability bugs are solved strictly by server-side validation and state-machine invariants [14][16][36].
- **Separate edge proxies from simulation processes.** Terminate TLS, verify short-lived auth tokens, and absorb DDoS at gateway proxies/REPs so world servers never accept raw unauthenticated internet traffic [4][14][15].
- **Respect Unity NGO 2.14's ceiling.** Out-of-the-box `NGO` (`NetworkTransform` / `NetworkVariable`) suits 2–16 players (up to ~32–64 with heavy bit-packing and `CheckObjectVisibility`); scaling beyond ~50–100 concurrent players in one area demands custom serialization, spatial culling, or migrating hot-path replication to `Netcode for Entities` or a custom transport [18][24][25].

---

## 1. Server-Authoritative Architecture & Real-Time / Async Isolation

### Principles
The foundational rule of online game security and determinism is **"Never trust the client"** [16][36]. In a server-authoritative architecture, the client is strictly a presentation and input-capture terminal: it predicts local movement and plays cosmetic FX immediately for responsiveness, while transmitting compact **intent messages** (direction, aim vector, skill/weapon ID, sequence tick) across the trust boundary [35][36]. The authoritative server owns the canonical simulation state, validates cooldowns, stamina/ammo, line-of-sight, and hit geometry, and broadcasts authoritative outcomes back to clients [14][16].

Equally critical is **process isolation between real-time simulation and asynchronous backend services**. A combat tick running at 30–60 Hz (16.67–33.33 ms frame budget) cannot block on SQL queries, HTTP calls, payment gateways, or login verification [4][7][8].

```text
[Client] --(UDP Intents)--> [Gateway Proxy / REP] --(Validated Stream)--> [Zone Simulation ("Macroservice")]
                                  |                                               |
                           (Auth / Token Check)                          (Async Queue / Outbox)
                                  v                                               v
                         [Auth & Microservices] <------------------------> [ACID DB / Ledger]
```

### Concrete Techniques & Numbers
- **Two-Plane Split ("Macroservice vs. Microservice"):** Keep physics, AI, spatial state, and combat inside stateful, in-memory zone simulation processes ("macroservices"), while delegating auth, chat, guilds, auction house, matchmaking, and billing to stateless or horizontally scaled backend microservices [7][8].
- **Non-Blocking Simulation Queues:** Simulation threads read/write player state purely in memory during ticks and push persistence mutations to asynchronous worker queues (e.g., tasklets in *EVE Online* reporting results on later ticks) [4].
- **Intent-Driven Protocol Contracts:** Define versioned binary message schemas (fixed structs, Protobuf, or `INetworkSerializable`) with explicit server-side clamps on input magnitudes, turn rates, and action timestamps [35][36].
- **Target Frame Budgets:** A 60 Hz action server has a **16.67 ms** hard tick budget (`33.33 ms` at 30 Hz) [14][35]; any synchronous DB/network I/O exceeding 2–5 ms stalls the entire zone (rule of thumb).

### Real-Game Examples
- **Guild Wars / Guild Wars 2 (ArenaNet):** Separates lightweight microservices (trading post, guild, auth, matchmaking) from heavy stateful map simulation processes ("macroservices") orchestrated by `SpawnSrv.exe`, allowing trading post restarts or multiple concurrent builds without dropping live maps [7][8].
- **EVE Online (CCP Games):** Runs each solar system's 1 Hz simulation inside Stackless Python tasklets on dedicated CPU cores ("SOL blades"), behind proxy nodes, while offloading SQL Server persistence to asynchronous queues [4][5].
- **Albion Online (Sandbox Interactive):** Uses a strict Model-View-Controller split where the C# server runs game logic independent of the Unity client renderer, ensuring mobile/low-end client stalls never leak into server authority [12].

### Common Pitfalls & Anti-Patterns
- **Client-Trusted Timers & Health Checks:** *New World* suffered launch-era invulnerability exploits when dragging the game window froze client frame loops and stalled server-coupled death/state checks [14][15].
- **Synchronous DB Calls in Gameplay Handlers:** Executing `SELECT`/`UPDATE` inside an attack or loot-pickup tick causes cascading frame drops and thread starvation under raid/city crowd load (a major factor behind *FFXIV 1.0*'s notorious 1–2 second UI/combat lag) [31].

---

## 2. Tick Rates & State Replication Budgets at MMO Crowd Scale

### Principles
Server **tick rate** (simulation frequency in Hz) and **network send rate** (snapshot broadcast frequency) need not be identical, and neither scales linearly if every entity replicates at full rate to every client [1][17]. Selecting a tick rate balances combat responsiveness (input-to-hit latency, projectile/melee sweep precision) against CPU and egress bandwidth cost [1][14][35].

Glenn Fiedler's *Networked Physics* taxonomy establishes two practical real-time replication models for action games (since deterministic lockstep stalls on the slowest peer and fails at MMO scale) [1]:
1. **Snapshot Interpolation:** Server runs physics/movement and sends periodic snapshots (typically 10–30 Hz); clients buffer snapshots and interpolate `100–150 ms` in the past for remote entities [1][2].
2. **State Synchronization:** Client and server both step local movement/physics; clients predict locally and reconcile when authoritative server state/velocity updates arrive, enabling prioritized/partial updates [3].

### Concrete Techniques & Numbers
- **Combat-Matched Tick Tiers:**
  - *1 Hz:* Grand-scale space/strategy (*EVE Online*) — minimizes per-ship bandwidth across thousands of ships in one grid [4][5].
  - *5–20 Hz:* Traditional tab-target MMOs (e.g., ~5 Hz historical MMO baseline) [14].
  - *30 Hz:* Open-world action-combat MMOs (*New World* runs a 30 Hz simulation loop for ~2,000–2,500 world players) [14][15].
  - *60–128 Hz:* Competitive shooters (*Overwatch* 60/63 Hz fixed ECS simulation; *Valorant* 128-tick) [35][36].
- **Network LOD (Distance-Tiered Replication):** Do not update every entity in AOI at full tick rate [17]:
  - *Near / Engaged (< 20–30 m, rule of thumb):* Full combat/transform rate (e.g., 20–30 Hz).
  - *Mid-range (30–80 m, rule of thumb):* Throttled transform/animation states (5–10 Hz).
  - *Far (> 80 m, rule of thumb):* Low-frequency presence/coarse position (1–2 Hz) or culled entirely [17].
- **Quantization & Bandwidth Math (Rule of Thumb):**
  - A naive uncompressed transform (`Vector3` 12 B + `Quaternion` 16 B + `Vector3` scale 12 B = **40 B**) for 50 nearby entities at 30 Hz consumes $50 \times 40 \times 30 = 60\text{ KB/s}$ *per client* before headers or combat RPCs.
  - Quantizing position relative to a `512×512` m world at ~1 cm precision (`3 × 16-bit` = 6 B) and smallest-three quaternion rotation (4 B) plus 2 B state bitmask shrinks that snapshot to **12 B**—cutting transform payload by **70%**.
- **Per-Client Bandwidth Caps:** Target **20–60 KB/s** downstream per client under normal play and enforce hard server egress caps (e.g., 100–150 KB/s max per client in dense crowds, rule of thumb) via relevance priority queues so bursty combat never triggers UDP packet storms.
- **Graceful Overload Degradation (`TiDi`):** When CPU load hits 100%, *EVE Online*'s Time Dilation (`TiDi`) smoothly slows simulation speed from 100% down to 10% (10 real seconds per 1 sim second), preserving fairness instead of crashing or dropping packets [4][5].

| Metric / Budget | Tab-Target / Grand MMO | Action MMORPG (ZendaUnity Target) | Competitive Arena FPS |
|---|---|---|---|
| **Server Sim Tick** | 1–10 Hz [4][14] | 30–60 Hz [14][35] | 60–128 Hz [35][36] |
| **Remote Snapshot Rate** | 1–10 Hz [4] | 20–30 Hz near / 5–10 Hz mid *(rule of thumb)* | 60–128 Hz [35][36] |
| **Client Interp Delay** | 150–300 ms *(rule of thumb)* | 100–150 ms [2] | 30–60 ms *(rule of thumb)* |
| **Max Rewind Window** | N/A (targeted checks) | 150–250 ms *(rule of thumb)* | 100–200 ms *(rule of thumb)* |

### Real-Game Examples
- **Overwatch (Blizzard):** Fixed 60 Hz deterministic simulation decoupled from client render FPS (if FPS drops to 30, two sim ticks step per frame), combined with client-side prediction for movement and projectiles and ECS-driven reconciliation [35].
- **New World (Amazon Games):** Ran 30 Hz world simulation across AWS EC2 Hub nodes, but discovered during large-scale 50v50 Wars that 30 Hz across dense crowds creates massive CPU pressure—pushing teams toward stricter validation and load shedding [14].
- **Black Desert Online (Pearl Abyss):** Relies heavily on client-side animation initiation with server validation and aggressive AOI culling; during 100+ player Node Wars, packet bursts still saturate tick budgets and produce visible "desync" bursts [37].

### Common Pitfalls & Anti-Patterns
- **Uncompressed `NetworkTransform` Broadcasting:** Replicating full 32-bit float `Vector3` + `Quaternion` + scale every tick for dozens of idle props/NPCs exhausts MTU and triggers fragmentation [25].
- **Unbounded Rewind Windows:** Allowing lag-compensation hit rewind beyond ~150–250 ms lets high-ping or lag-switching attackers hit targets long after they reached cover behind `WORLD_STATIC` geometry (rule of thumb).

---

## 3. Area-of-Interest (AOI) Management & Spatial Partitioning

### Principles
Broadcasting every entity's updates to every connected player creates $O(N^2)$ state evaluations and packet fan-out [17]. With 1,000 players in a zone at 30 Hz, naive all-to-all replication demands $1{,}000{,}000$ checks/tick (~30M updates/sec), collapsing server CPU and NIC bandwidth [17]. **Area-of-Interest (AOI)** (or *relevancy filtering*) restricts replication so each client receives spawns, state deltas, and RPCs only for entities inside its visibility bubble [17][18].

### Concrete Techniques & Numbers
- **Uniform Spatial Grid:** Partition the terrain (e.g., ZendaUnity's `512×512` m world) into fixed square cells (e.g., `16×16` m or `32×32` m tiles, yielding a compact $16 \times 16 = 256$ cell array at `32` m) [17].
  - *Lookup cost:* $O(1)$ array/hash lookup by `(floor(x / cellSize), floor(z / cellSize))` [17].
  - *Query:* Check the player's cell plus surrounding rings (e.g., 3×3 or 5×5 neighborhood for a ~48–80 m AOI radius, rule of thumb) [17].
  - *Hysteresis Buffer:* Use separate **Enter Radius** (e.g., 75 m) and **Exit Radius** (e.g., 90 m) (rule of thumb) to prevent spawn/despawn thrashing when players strafe across a grid edge.
- **Dynamic Quadtrees / Octrees:** Recursively subdivide cells into 4 quadrants (or 8 octants for 3D aerial bosses/verticality) once a node exceeds a capacity cap (e.g., > 50 entities) [17]. Keeps queries bounded near $O(N \log N)$ under uneven crowd clustering, at the cost of pointer chasing and re-balancing on fast movers [17].
- **Relevance Priority Queues & Crowding Caps:** When a crowded boss arena exceeds a client's entity budget (e.g., max 60–100 replicated remote players per client, rule of thumb), rank entities by gameplay relevance: *active combat targets & World Bosses > party/guild members > nearest threats > ambient players/cosmetics* [17].
- **Server-Side Occlusion / Fog-of-War Culling:** For anti-wallhack protection in indoor/cave zones, combine spatial distance checks with coarse line-of-sight or portal-zone visibility before replicating enemy coordinates [36].

```text
512m x 512m World @ 32m Cell Size => 16 x 16 = 256 Uniform Cells
Cell(x, z) = (clamp(floor(x / 32), 0..15), clamp(floor(z / 32), 0..15))
Query 5x5 cell ring (~80m radius) -> Apply Hysteresis:
  Enter AOI if distSq <= 75^2  |  Exit AOI if distSq > 90^2
  Sort remaining candidates by Priority: Boss/Target > Party > Threat > Ambient
```

### Real-Game Examples
- **Unity Netcode for Entities (*Megacity Metro* Load Test):** Achieved 1,700+ simultaneous simulated players on a single server instance largely through native **Ghost Relevancy**, culling updates for out-of-range entities so per-client bandwidth stayed bounded [24].
- **MMO Netgames Research & Production Engines:** Combine uniform grids for rural open fields with priority queues and multi-tier distance rings (active combat vs. horizon presence) to survive flash crowds [17].

### Common Pitfalls & Anti-Patterns
- **Running Physics Overlap Queries per Client per Tick for AOI:** Calling `Physics.OverlapSphere` for every player every tick wastes physics engine time; maintain a lightweight spatial hash grid updated only when an entity moves across cell coordinates (or every 5–10 Hz).
- **Zero-Hysteresis Boundary Popping:** Triggering full `NetworkObject` spawn/despawn at an exact distance threshold causes repeated prefab instantiation and network bursts as players weave in and out of range.

---

## 4. World Topology: Zoning, Seamless Meshing, Sharding, Channels & Phasing

### Principles
A single CPU thread/process typically bottlenecks after a few hundred combat-active entities [11]. World topology defines how a large world distributes load across processes and how players are grouped socially without destroying immersion.

| Topology Pattern | How It Splits Load | Loading Screens? | Crowd Handling | Operational Complexity |
|---|---|---|---|---|
| **Zoned / Instanced Maps** (*GW2*) | Separate server process per map/zone ("macroservice") [7][9] | Yes (at zone portals) | Spins up parallel map copies (Megaserver) [9][10] | Low–Medium |
| **Channels** (*BDO*) | Multiple full-world copies per region [37] | No (in-world) / Brief reload on hop | Players switch channels (3–5 min cooldown) [37] | Medium |
| **Sharding & Layering** (*WoW*) | Dynamic sub-zone shards or continent-wide layers [11] | None (seamless handoff) | Auto-splits hot zones; collapses off-peak [11] | High |
| **Seamless Server Meshing** (*New World* Hubs) | Spatial grid nodes + ghost proxies across borders [14][15][17] | None | Transfers ownership across node boundaries [17] | Very High |

### Concrete Techniques & Numbers
- **Megaserver Heuristic Routing (*GW2*):** Instead of locking players to static home servers, a central routing service assigns entering players to the best map instance using weighted scores for **party/squad membership, guild roster, language, and home world**, spinning up new instances elastically during world boss surges [9][10].
- **Zone Handoff & Ghost Proxies:** In seamless topologies, border regions replicate read-only **ghost proxies** of entities near the seam so combat/projectiles cross process borders before authoritative ownership transfers [17].
- **Phasing vs. Sharding:**
  - *Sharding* balances **player count** dynamically across parallel zone copies [11].
  - *Phasing* alters **per-player visibility lists** (NPCs, terrain states, quest props) based on individual quest flags without moving the player to a different simulation process [11].
- **Channel Cooldowns (*BDO*):** Enforcing a 3–5 minute channel-switch cooldown prevents players from trivially hopping channels to farm world bosses or contested resource nodes continuously [37].
- **Recommended Zone Capacity Envelopes (Rule of Thumb):** For action-combat Unity `NGO` shards, size open-world zone instances around **50–100 concurrent players** (matching `ProjectTips.md`) and cap localized siege/boss arenas or soft-split at **150–250 players** before tick degradation sets in.

### Real-Game Examples
- **World of Warcraft (Blizzard):** Uses **Gateway Proxies** in front of virtualized Zone Processes, layering entire continents during expansion launches (then collapsing layers as population stabilizes), sharding high-density sub-zones, and applying per-player visibility flags for narrative phasing [11].
- **Guild Wars 2 (ArenaNet):** Replaced static server segregation in PvE with the **Megaserver** in 2014, pooling regional populations so low-level zones stay populated and World Boss events spin up fresh parallel instances automatically [9][10].
- **New World (Amazon Games):** Divided each ~2,000–2,500-player world across AWS EC2 "Hub" instances using grid-based spatial sharding behind `C5.2xlarge` Remote Entry Points (REPs) [14][15].

### Common Pitfalls & Anti-Patterns
- **Uncontrolled Mid-Combat Shard Hopping:** In *WoW*, joining a cross-realm group or crossing an invisible sub-zone seam could abruptly phase players out of World PvP fights [11]. Lock shard transfers while flagged in combat!
- **Over-Engineering Seamless Meshing for an Early Vertical Slice:** Building cross-process ghost proxies and distributed physics handoffs before locking the core combat loop burns engineering runway; `ProjectTips.md` explicitly warns against seamless multi-server streaming early on.

---

## 5. Dedicated Server Scaling & Headless Cloud Orchestration

### Principles
Unlike stateless web APIs behind HTTP load balancers, **Dedicated Game Servers (DGS)** are **stateful, long-lived, and disruption-averse** [28]. Clients connect directly via UDP/IP:Port (or via an edge relay/proxy), and an orchestrator must never autoscale-kill a pod while players are mid-boss or mid-combat [28].

### Concrete Techniques & Numbers
- **Warm-Buffer Fleet Autoscaling:** Maintain a pre-warmed pool of `Ready` headless containers/VMs (e.g., 10–20% buffer above active `Allocated` servers, rule of thumb) because booting a full Unity Linux server scene takes seconds—too slow for synchronous player zone transitions.
- **Containerized Lifecycle States (Agones CRD Pattern):** Track explicit server states: `Scheduled -> Ready -> Allocated -> Shutdown` [28][29]. Mark active zone/dungeon servers `Allocated` with protective webhooks/annotations so Kubernetes scale-down only reclaims `Ready` idle servers [28][29].
- **Hardware Packing & Bare-Metal vs. Cloud:**
  - *ArenaNet* historically time-sliced multiple map instances across CPU cores on bare-metal server blades for predictable frame times, later combining AWS cloud storage/services with performance-tuned compute [7][8].
  - *New World* scaled horizontally on AWS EC2 (`C5.2xlarge` REPs + Hub nodes) [14][15].
- **Build Stripping (`UNITY_SERVER`):** Strip textures, meshes (except collision geometry if needed), shaders, audio clips, and UI canvases from Linux server builds to cut RAM footprint and container image pull times dramatically [22][23].
- **Graceful Drain & Evacuation:** On patch rollout or scheduled node recycle, mark the instance `Draining` (stop routing new joins), warn connected players with a countdown, flush all player states to DB, and transfer active parties to fresh instances before terminating the pod.

### Real-Game Examples
- **Agones (Google Cloud & Ubisoft):** Open-source Kubernetes extension adding `GameServer` and `Fleet` CRDs for cloud-agnostic DGS orchestration and buffer autoscaling [28][29].
- **Amazon GameLift & Unity Multiplay:** Managed alternatives providing global multi-region fleet placement, matchmaking integration, and built-in DDoS mitigation—often adopted by studios migrating off self-hosted multi-region Kubernetes/Agones to shed operational complexity [30].

### Common Pitfalls & Anti-Patterns
- **Running Desktop `-batchmode -nographics` in Production:** Standard desktop builds retain client rendering assets, audio banks, and UI overhead; always compile with the dedicated Linux Server subtarget (`UNITY_SERVER`) [22][23].
- **Naive Kubernetes HPA (CPU-Based Killing):** Standard web autoscalers terminate pods randomly on scale-in, disconnecting entire raids mid-fight [28].

---

## 6. Persistence, Databases & Atomic Economy Integrity

### Principles
MMORPG persistence reconciles two conflicting demands: **microsecond read/write latency** during combat/movement and **strict ACID financial/inventory integrity** for items, currencies, and Transformation Cards [6][12]. Relying purely on synchronous RDBMS calls stalls gameplay, while relying naively on an eventually consistent write-behind cache invites item duplication ("duping") on server crashes or race conditions [14].

### Concrete Techniques & Numbers
- **Tiered Persistence Architecture:**
  - *Hot In-Memory State + Write-Behind Flush:* Player stats, stamina, buffs, and coordinates live in RAM on the zone server and flush periodically (e.g., every **30–120 seconds** rule of thumb, plus immediate flush on zone transfer, logout, or boss kill).
  - *Synchronous ACID Ledger for High-Value Mutations:* Trades, auction house purchases, currency spends, crafting, and rare drops bypass lazy batching and execute inside a single **ACID database transaction** with row-level locking (`SELECT ... FOR UPDATE`) or Optimistic Concurrency Control (OCC) [6].
- **Idempotency Tokens (`op_id`) & OCC Pattern:** Every client/server economic intent carries a unique UUID (`op_id`), and inventory/wallet rows carry a monotonically increasing `version` column:

```sql
BEGIN;
INSERT INTO processed_ops (op_id, character_id) VALUES (@opId, @charId); -- Fails on duplicate op_id
UPDATE player_inventory
   SET items_json = @newItems, gold = gold - @cost, version = version + 1
 WHERE character_id = @charId AND version = @expectedVersion AND gold >= @cost;
-- If 0 rows updated -> ROLLBACK and reconcile state
INSERT INTO outbox_events (event_id, payload) VALUES (@opId, @auditJson);
COMMIT;
```

- **Transactional Outbox Pattern:** Updating inventory and inserting an immutable audit event into `outbox_events` inside the **same** ACID transaction guarantees analytics, GM rollback logs, and Kafka/Redpanda consumers never diverge from DB truth.
- **NoSQL vs. Relational Split:** High-throughput session/world-state caches work well in Redis or Cassandra (as in *Albion Online*, which uses Cassandra as a distributed hash table for inventories/market orders alongside SQL for strict relational queries), while financial ledgers benefit from ACID RDBMS/distributed SQL [12][13].

### Real-Game Examples
- **EVE Online (CCP Games):** Runs live world state in RAM and flushes market/inventory mutations via asynchronous tasklet queues into enterprise SQL Server clusters backed by high-IOPS SSD storage [4].
- **New World (Amazon Games):** Suffered repeated launch-era item and gold dupes when storage-shed, trading, and housing transactions lacked strict server-side atomic locks, idempotency checks, and disconnect rollback safeguards [14].

### Common Pitfalls & Anti-Patterns
- **Sequential Read-Then-Write Handlers:** Reading player gold, checking `gold >= price` in C#, awaiting an async call, and then writing `gold - price` allows two parallel packets (e.g., rapid-clicking or dual-client login) to spend the same balance twice.
- **Crash-Rollback Window Duping:** Allowing a player to trade or bank an item in RAM, flushing Player B's gain immediately while Player A's loss waits in a write-behind buffer, and then crashing Player A's zone server leaves the item on *both* accounts. Always process two-party transfers in one atomic server/DB transaction!

---

## 7. Economy Design: Faucets, Sinks, Inflation & Marketplaces

### Principles
As Raph Koster's virtual-economy framework explains, an MMO economy is a **plumbing system of faucets and sinks**—and, more fundamentally, a **social trust network** that binds combat players, crafters, gatherers, and traders together [26][27]. Any system that mints currency or items (**faucet**) without an equal or greater mechanism destroying them (**sink**) produces hyperinflation ("mudflation"), destroying the value of loot, quest rewards, and player effort [26].

### Concrete Techniques & Numbers
- **Mandatory & Scaling Sinks:**
  - *Marketplace Transaction Taxes:* *World of Warcraft* removes 5% on standard Auction Houses and up to 15% on neutral AHs [12]; scaling percentage taxes automatically drain more currency as prices inflate.
  - *Gear Maintenance & Item Destruction:* Repair bills, fast-travel/teleport fees, crafting station/guild upkeep (*Albion*), and permanent item destruction ("trashing" a percentage of dropped gear on PvP death in *Albion* Red/Black zones) [12][26].
  - *Systemic Item Buybacks (*Albion* Black Market):* An NPC market algorithm buys player-crafted items using silver sinks and redistributes them into PvE mob loot tables, linking PvE drops directly to crafter demand [12].
- **Binding Rules to Separate Earned vs. Bought Power:**
  - *Bind on Pickup (BoP):* Endgame raid/boss trophies and mythic unlocks tied strictly to active gameplay—prevents pure gold/RMT bypassing of prestige milestones [12].
  - *Bind on Equip (BoE):* Tradable world/crafted drops that create liquid market demand while permanently removing supply from circulation once equipped [12].
- **Risk-Tiered Resource Distribution:** Placing highest-tier materials (`Tier 5–8` in *Albion*'s full-loot Black Zones vs. safe `Tier 2–4` Blue Zones) creates organic logistics, escort play, and natural supply bottlenecks [12].

| Economy Lever | Primary Faucets | Primary Sinks | Binding / Control |
|---|---|---|---|
| **World of Warcraft** | Quests, mob loot, vendor trash | 5–15% AH cut, repairs, luxury vendor mounts | BoP raid gear vs. BoE luxury world drops [12] |
| **Albion Online** | Silver drops, resource nodes, Focus | Full-loot PvP trashing, repair/tax, island upkeep | Black Market NPC buybacks feeding mob tables [12] |
| **EVE Online** | Bounties, mining, mission payouts | Ship/module destruction in combat, market fees | Regional market hubs (e.g., *Jita 4-4*) [4] |
| **ZendaUnity Target** | Boss/mob loot, Runegate bounties | Marketplace % tax, weapon/card crafting & tuning fees | BoP Mythic Boss Cards vs. BoE crafted mods |

### Real-Game Examples
- **EVE Online (CCP Games):** Features an almost entirely player-driven production chain backed by permanent ship destruction in combat, regional market hubs (e.g., *Jita 4-4*), and continuous economic telemetry [4].
- **Albion Online (Sandbox Interactive):** Solves the infinite-gear problem via full-loot PvP item trashing, Black Market mob-loot injection, repair/tax/island-upkeep silver sinks, and daily crafting Focus limits [12].
- **World of Warcraft (Blizzard):** Balances BoP raid gear against BoE luxury drops and 5–15% AH cuts; whenever mandatory sinks flatten at level cap while raw-gold faucets (dailies, bots) persist, expansions suffer inflation requiring multi-million-gold vendor mounts and Black Market sinks [12].

### Common Pitfalls & Anti-Patterns
- **Uncapped Raw-Currency Mob Drops Without Percentage Sinks:** Fixed vendor repair fees quickly become negligible once player wealth grows 100×, making inflation irreversible without economy resets.
- **No Auction House at Launch (*FFXIV 1.0*):** Forcing players to browse scattered NPC "Retainer" stalls in an instanced market ward collapsed trade liquidity and drove players away [31].

---

## 8. Progression, Loot & Retention Loops (Horizontal vs. Vertical)

### Principles
Progression dictates *why* players return after week one. **Vertical progression** increases raw numerical power (levels, item level, +damage tiers), delivering clear short-term dopamine at the cost of invalidating every previous zone and gear set each patch [34]. **Horizontal progression** expands capabilities, build diversity, traversal, and utility without inflating the power ceiling, keeping old content evergreen and respecting returning players' time [34].

### Concrete Techniques & Numbers
- **Hybrid Anchor-and-Breadth Model:** Cap baseline combat stats early (e.g., fixed max level + bounded weapon power ceiling like *GW2*'s Ascended/Legendary cap) and channel long-term progression into **sidegrades, build-defining artifacts/cards, and account-wide traversal/utility masteries** [34].
- **Evergreen Reward Loops:** Route daily/weekly rewards through universal currencies, cosmetic unlocks, and modular crafting reagents sourced across all biomes—including starter zones—so high-level players still mingle with newcomers [26][34].
- **Non-Combat Retention Roles:** Following Raph Koster's "plumber, barista, and raider" principle, support gatherers, builders, traders, and collectors whose outputs combat players genuinely consume [26][27].
- **Smart Bad-Luck Protection:** Pair RNG boss drops with deterministic token/currency progress toward target items (rule of thumb) so players see measurable progress every session without trivializing chase drops.

| Dimension | Pure Vertical Progression | Pure Horizontal Progression | Recommended Hybrid (ZendaUnity) |
|---|---|---|---|
| **Power Ceiling** | Rises every patch/expansion | Fixed cap (*GW2* Lvl 80 / Ascended) [34] | Bounded ceiling + seasonal/card sidegrades |
| **Old Zone Relevance** | Decays into ghost towns [26][34] | Remains evergreen [34] | World bosses & biome resources stay relevant |
| **PvP / Skill Balance** | Gear score dominates skill | Skill & build synergy dominate | FPS aim + Naraka parry stay decisive |
| **Burnout Risk** | High ("treadmill" invalidation) | Low (if mastery goals stay compelling) | Balanced chase without gear-reset resentment |

### Real-Game Examples
- **Guild Wars 2 (ArenaNet):** Permanently capped character level at 80 and gear stats at Ascended/Legendary; expansions add **Masteries** (gliding, specialized mounts, auto-loot, world interactions) and elite specializations, keeping core 2012 world bosses and maps active over a decade later [34].
- **Star Wars Galaxies (Raph Koster):** Tied combat progression to player-crafted consumables, medical buffs, and decaying equipment, creating deep social interdependency [26][27].

### Common Pitfalls & Anti-Patterns
- **Punishing Attunement Gates & Chore Bloat (*WildStar*):** Locking endgame raids behind grueling multi-step attunement chains and mandatory daily grinds drove D7–D30 casual/mid-core churn, starving the financial base needed to sustain live-ops.
- **Pure Vertical Power Creep in Hybrid PvP/Action Combat:** Unbounded gear multipliers in an FPS/melee skill game destroy parry/aim skill expression and make open-world PvP unwinnable for newer players.

---

## 9. Social Systems & Open-World PvE/PvP Encounters

### Principles
Open-world MMOs thrive when bumping into another player feels **exciting rather than adversarial** in PvE, and **fairly structured** in PvP [32]. Legacy "first-hit tagging" turns every nearby player into a loot thief, while unscaled static world bosses either evaporate in seconds under a 100-player zerg or wipe small groups [32][33].

### Concrete Techniques & Numbers
- **Universal Participatory Tagging:** Replace first-hit tags with **contribution thresholds**—any player dealing meaningful damage, healing allies, parrying/staggering, or buffing inside an encounter receives independent, instanced loot rolls and full XP [32][33].
- **Dynamic Encounter Scaling:** Continuously count active participants within the boss/event radius and scale:
  - *HP & Stagger Thresholds:* Non-linear HP scaling plus stagger/break-bar scaling so 30 players cannot stunlock a boss permanently [32][33].
  - *Add Waves & Objective Counts:* Spawn extra adds, crystal pylons, or hazard telegraphs proportionally [32][33].
  - *Anti-Leech Safeguard:* Scale *out* inactive/AFK bystanders outside combat participation so spectators don't inflate boss HP unfairly (rule of thumb).
- **Structured PvP Risk Zones / Opt-In Channels:** Isolate full-loot or guild territory wars onto dedicated war channels (e.g., *BDO* Node Wars stripping PvE mobs on war channels to reclaim server CPU) or explicit risk-tiered zones (*Albion* Blue/Yellow/Red/Black) [12][37].
- **Social Graph Hooks:** Auto-suggest party/squad joins on world-boss entry, route friends/guildmates onto the same zone instance (*GW2* Megaserver heuristics), and provide lightweight guild territory/event objectives [9][10].

| Encounter Mechanic | Design Rule | Anti-Abuse / Edge Guard |
|---|---|---|
| **Kill Credit / Tagging** | Universal contribution tracking (damage, parry-stagger, healing) [32][33] | Minimum active threshold (e.g., ≥ 1–2% contribution or active combat window, *rule of thumb*) |
| **Boss HP & Stagger** | Scale HP & stagger bar sub-linearly with active attackers [33] | Exclude AFK/out-of-arena players from scaling count; cap burst stunlock |
| **Mechanics & Adds** | Scale add waves, AoE telegraphs, and objective counts dynamically [33] | Enforce phase-floor HP gates so zergs cannot skip core telegraphs |
| **Loot & Progression** | Per-player independent loot rolls & Transformation Charge [32] | Server-seeded RNG + `op_id` ledger write on chest/boss death |

### Real-Game Examples
- **Guild Wars 2 (ArenaNet):** Replaced kill-stealing with participatory rewards and real-time vector scaling (HP, level up-scaling e.g. up to level 84 in level-80 zones, veteran/champion templates, and wave sizes), turning 100-player world bosses like Tequatl into cooperative spectacles [32][33].
- **Black Desert Online (Pearl Abyss):** Runs guild Node/Conquest Wars on designated channels that temporarily despawn normal PvE monsters to free CPU ticks for 100+ PvP combatants [37].

### Common Pitfalls & Anti-Patterns
- **First-Tag / Party-Lock Open-World Bosses:** Causes toxic spawn-camping, burst-stealing, and solo players avoiding group content.
- **Linear `HP * N` Scaling Without Mechanics:** Simply multiplying boss HP by player count turns a 2-minute fight into a tedious bullet sponge unless phase telegraphs, add spawns, and stagger mechanics adapt too.

---

## 10. Anti-Cheat & Trust Boundaries

### Principles
Every byte crossing from client to server is **untrusted user input** [16][36]. Anti-cheat is a layered defense: **server-side invariants** eliminate entire bug classes (damage hacks, infinite ammo, duping, teleporting), **network visibility culling** starves information cheats (wallhacks/ESP), and **client integrity/behavioral telemetry** detects aimbots, memory editors, and bots [16][18][36].

### Concrete Techniques & Numbers
- **Strict Server Validation Checklist:**
  - *Movement:* Step player motor server-side against `WORLD_STATIC` capsules (`MoveIntent`), clamp speed/jump/dash vectors against `KineticMovementProfileSO` / stamina, and reject impossible deltas or air-walking.
  - *Combat & Determinism:* Recompute firearm spread server-side from a shared/server-verified `shotSeed`, validate fire-rate cooldowns and magazine counts, sweep melee arcs server-side, and clamp lag-compensation rewind to a max window (e.g., **150–250 ms**, rule of thumb) [14][35].
  - *Explosions & Cover:* Validate blast occlusion rays against `WORLD_STATIC` exclusively on the server (`ExplosionResolver`) [16].
- **Server-Side Relevancy / Fog-of-War:** Never send hidden or out-of-range enemy coordinates (`CheckObjectVisibility`) to clients that have no gameplay reason to perceive them—starving ESP/radar tools at the socket [18][36].
- **Kernel Anti-Cheat & Platform Attestation:** For competitive FPS/action modes, pair server validation with client drivers (e.g., *Riot Vanguard*, requiring Secure Boot / TPM 2.0 on Windows 11) to detect memory tampering and external input injection—understanding that anti-cheat **augments** server authority rather than replacing it [14][36].
- **Behavioral & Statistical Telemetry:** Log headshot percentages, reaction-time distributions, impossible parry accuracy, and currency-per-hour anomalies to an offline analytics pipeline for delayed ban waves (denying cheat authors instant feedback on which signature triggered detection, rule of thumb).

| Cheat Vector | Weak / Broken Defense | Robust Server-Authoritative Fix |
|---|---|---|
| **Speed / Teleport / Fly** | Client position sync (`NetworkTransform`) | Server steps `MoveIntent` against `WORLD_STATIC` & clamps velocity |
| **No-Spread / Rapid-Fire** | Client rolls spread or triggers hit RPC | Server enforces fire rate, ammo, & deterministic `shotSeed` spread |
| **Window-Freeze Invulnerability** | Client frame loop drives buff/death timers | Server tick clock (`NetworkTickSystem`) owns i-frames & death state [14] |
| **ESP / Wallhack** | Broadcast all entities globally | `CheckObjectVisibility` + indoor/distance culling [18][36] |
| **Inventory / Gold Dupe** | Sequential read-then-write cache | Single ACID DB tx + `op_id` idempotency + OCC `version` lock [14] |

### Real-Game Examples
- **Valorant (Riot Games):** Enforces strict server authority, minimizes peeker's advantage with 128-tick simulation and *Riot Direct* routing, and layers *Riot Vanguard* (ring-0 driver + TPM/Secure Boot checks) to guard against aimbots and memory hacks [36].
- **New World (Amazon Games):** Integrated Easy Anti-Cheat, yet still suffered invulnerability, speed-hack, and inventory dupes because client window-pauses and transactional APIs leaked trust across the boundary [14][16].

### Common Pitfalls & Anti-Patterns
- **Client-Authoritative Hit Claims ("I hit Player B for 200 dmg"):** Any RPC accepting damage, crit flags, or target IDs without server-side ray/sweep/LOS verification will be exploited within hours of launch [16].
- **Shipping Debug/GM Commands in Client Builds:** Always strip admin/warp/spawn RPCs with `#if UNITY_SERVER` or strict server-side role checks tied to authenticated account claims.

---

## 11. Login, Auth, Session Handoff & Perimeter Security

### Principles
Game simulation nodes are high-value, low-latency targets; exposing their IP addresses directly to unauthenticated internet traffic invites DDoS, connection flooding, and credential stuffing [4][11][14]. Secure MMOs isolate authentication, terminate untrusted traffic at **edge gateway proxies**, and transfer players between servers using short-lived, single-use **handoff tickets** [4][11].

### Concrete Techniques & Numbers
- **Decoupled Auth & Handoff Sequence:**
  1. Client authenticates via HTTPS/TLS against an isolated **Login / Identity Service** (OAuth/Steam/JWT), which queries the account DB and returns a short-lived signed **Security Token** (e.g., JWT or opaque session ticket with a 5–15 min TTL, rule of thumb).
  2. Client connects to a public **Gateway Proxy / Edge Router** (e.g., AWS *Remote Entry Points* or *Proxy Nodes*), presenting the token for signature/expiry validation before any packet reaches internal subnets [4][14].
  3. On zone entry or server transfer, the session manager mints a **single-use Connection Nonce / Handoff Ticket** bound to `(accountId, targetServerId, expirySeconds)` (e.g., 30–60 s TTL, rule of thumb).
  4. Client connects to the target Zone Server (directly or via proxy), presents the nonce, and the Zone Server validates + consumes it over a private back-channel before spawning the player avatar.

```text
[Client] --(1. HTTPS Login)--> [Login Server] --(JWT / Session Token)--> [Client]
[Client] --(2. Token)--> [Gateway Proxy / REP] --(3. Single-Use Nonce)--> [Zone Server]
                                                          ^
                                           (4. Back-Channel Consume + Lock)
                                                          v
                                            [Session Manager / Redis]
```

- **Session & Concurrency Locks:** Enforce a **distributed session lock** (e.g., in Redis with TTL heartbeat) so an account cannot remain logged into two Zone Servers simultaneously during a transfer—closing a classic cross-server item-duplication vector.
- **Transport Encryption & Anti-DDoS:** Use DTLS/encryption for UDP gameplay traffic, rate-limit unauthenticated connection handshakes at the edge, and route through managed DDoS-protected relays (e.g., GameLift/Cloudflare/Steam Datagram Relay) [30].

### Real-Game Examples
- **EVE Online & World of Warcraft:** Both place dedicated **Proxy / Gateway** clusters in front of private simulation blades to handle TLS/socket management, packet routing, and DDoS absorption [4][11].
- **New World:** Terminates public client connections on `C5.2xlarge` Remote Entry Point (REP) EC2 instances so internal Hub simulation nodes remain hidden inside private AWS subnets [14][15].
- **Guild Wars 2:** Migrated away from static IP/port/PlayerID bindings toward implicit routing keyed by `ProgramID` and `Player/Group GUIDs`, enabling seamless re-routing across microservices [7].

### Common Pitfalls & Anti-Patterns
- **Reusing Long-Lived Auth Passwords or Static Tokens on Zone Transfers:** Allows packet replay or session hijacking when moving between zones.
- **Allowing Dual-Login Before Old Zone Flush Completes:** If Server B loads a player's DB snapshot before Server A flushes their latest inventory and releases the session lock, players can trade items on Server A and log onto Server B with their old inventory intact.

---

## 12. Live-Ops, Content Cadence & MMO Postmortem Lessons

### Principles
An MMORPG is not a shipped box product; it is a **multi-year live-service ecosystem** whose survival depends equally on technical scalability, UI/gameplay responsiveness, sustainable content velocity, and community trust [31].

### Concrete Techniques & Numbers
- **Three-Tier Content Cadence:**
  - *Micro (Weekly/Bi-weekly):* Balance hotfixes, bug triage, rotating world-boss modifiers.
  - *Meso (Quarterly, ~8–16 weeks):* New monsters, Transformation Cards, dungeons, seasonal zones—avoiding *WildStar*'s unsustainable 1-month major drop promise that caused severe crunch and regression bugs.
  - *Macro (Annual / Multi-year):* Major biome expansions and horizontal progression tracks (*GW2* Masteries) [34].
- **Zero-Downtime / Rolling Deployments:** Structure services like ArenaNet's `SpawnSrv` so new map instances spin up on the patched build while older instances drain gracefully—avoiding multi-hour maintenance blackouts [7].
- **Data-Driven Content Pipelines & Startup Validators:** Externalize all weapon, monster, drop-table, and biome definitions into schema-validated JSON/ScriptableObjects checked automatically before server boot so designers and AI tools can ship content safely without C# rewrites.
- **Asset & Crowd Budgets from Day One:** Enforce strict polygon, draw-call, and LOD/VAT crowd budgets early; *FFXIV 1.0* famously choked client GPUs because decorative flowerpots carried as many polygons as character models [31].

**Launch-Readiness & Live-Ops Checklist:**
- Validate every external JSON/`ScriptableObject` combat, loot, and drop table automatically before server boot (`ProjectTips.md`).
- Enforce tiered crowd LODs (`< 15 m` full rig, `15–50 m` reduced LOD/throttled bones, `> 50 m` GPU-instanced/VAT or impostors per `ProjectTips.md`).
- Support graceful instance draining (warn players -> flush state -> block new joins -> migrate parties) before recycling server builds [7].
- Instrument telemetry dashboards for tick-time P99, DB queue depth, currency faucet/sink net delta, and D1/D7/D30 retention cohorts.

### Real-Game Examples
- **Final Fantasy XIV 1.0 -> A Realm Reborn (Square Enix, GDC 2014):** Naoki Yoshida's postmortem identified three fatal mistakes in 1.0: (1) unhealthy obsession with raw asset poly counts over MMO crowd performance, (2) ignoring genre UX standards (fatigue XP penalties, scarce *Anima* teleportation, missing Auction House, 1–2s UI/DB lag), and (3) dismissing beta tester feedback out of brand arrogance—forcing Square Enix to run 1.0 free-to-play while rebuilding 2.0 from scratch [31].
- **WildStar (Carbine Studios):** Targeted only hardcore raiders with punishing dungeon attunements while promising massive monthly "Content Drops"; casual/mid-core players churned past D30, devs burned out under crunch, bugs piled up, and a 2015 F2P pivot could not save the studio from shutting down in 2018.

### Common Pitfalls & Anti-Patterns
- **Ignoring Beta Telemetry & UX Friction:** Treating player complaints about laggy menus, punishing travel, or unfair progression walls as "they don't get our vision" destroys launch retention (*FFXIV 1.0*, *WildStar*) [31].
- **Bespoke Code per Boss/Item:** Writing custom MonoBehaviours for every weapon or monster stalls live-ops velocity; build generic data-driven engines configured via validated tables.

---

## Unity 6 / URP / Netcode for GameObjects Implementation Notes

ZendaUnity runs **Unity `6000.6.7f1`** with **`com.unity.netcode.gameobjects` `2.14.0`** (`NGO 2.14.0`). Implementing the patterns above in NGO 2.x requires leveraging its modern APIs while respecting its structural limits [18][19][20][21][25].

### 1. Spatial AOI via `NetworkObject.CheckObjectVisibility`
By default, every spawned `NetworkObject` in NGO is globally visible and replicated to **all** connected clients [18]. For an open-world MMORPG, you must override this:
- Assign a custom delegate to `NetworkObject.CheckObjectVisibility` on the server **before** calling `networkObject.Spawn()` (or inside `OnNetworkSpawn` paired with periodic visibility re-evaluation via `NetworkObject.NetworkShow(clientId)` / `NetworkObject.NetworkHide(clientId)`) [18][21].
- Back `CheckObjectVisibility` with a **fast O(1) spatial hash grid** (e.g., `32×32` m cells over ZendaUnity's `512×512` m world) and hysteresis radii (e.g., show `< 75` m, hide `> 90` m, rule of thumb) rather than per-object `Vector3.Distance` scans across every client every tick.

```csharp
public override void OnNetworkSpawn()
{
    if (IsServer)
    {
        NetworkObject.CheckObjectVisibility = clientId =>
            SpatialInterestGrid.IsVisibleToClient(NetworkObject, clientId);
    }
}
```

- **Host Mode Caveat:** When running as Host (local server + local client in one process), hiding a `NetworkObject` via `CheckObjectVisibility` stops replication to *remote* clients, but the Host's own local client shares the scene hierarchy—disable renderers explicitly if Host visibility differs [18].

### 2. `NetworkVariable<T>` vs. Unified `[Rpc(SendTo...)]` in NGO 2.x
- **Use `NetworkVariable<T>` for persistent, late-joiner state:** Health, stagger state, boss phase index, active Transformation Card ID, and equipped weapon slot belong in server-write `NetworkVariable<T>` fields (`NetworkVariableWritePermission.Server`), because NGO automatically syncs their latest values to late-joining or newly-AOI-entered clients and raises `.OnValueChanged` for decoupled HUD updates [19].
- **Use NGO 2.x Unified `[Rpc]` for transient intents and events:** NGO 2.0+ replaced legacy `[ServerRpc]` / `[ClientRpc]` with `[Rpc(SendTo.Server)]`, `[Rpc(SendTo.NotServer)]`, and runtime **`RpcTarget`** filtering (`RpcTarget.Single(clientId, RpcTargetUse.Temp)`, `RpcTarget.Group(...)`) [20].

```csharp
[Rpc(SendTo.Server)]
public void SubmitFirearmShotRpc(FirearmShotIntent intent, RpcParams rpcParams = default)
{
    // Validate cooldown, ammo, deterministic shotSeed spread, and hit rewind on server
    ulong[] nearbyClients = SpatialInterestGrid.GetObserverClientIds(transform.position);
    BroadcastDamageResultRpc(result, RpcTarget.Group(nearbyClients, RpcTargetUse.Temp));
}

[Rpc(SendTo.SpecifiedInParams)]
private void BroadcastDamageResultRpc(DamageResult result, RpcParams rpcParams = default)
{
    // Render local hit markers, sparks, and floating damage numbers
}
```

- **Avoid Default `NetworkTransform` on Crowds:** Default `NetworkTransform` uses full transforms and per-object overhead [25]. For `KineticStateSnapshot` and `BossStateSnapshot`, implement custom `INetworkSerializable` structs with quantized positions/rotations and `NetworkTickSystem` fixed-tick processing.

### 3. Headless Linux Dedicated Server Builds (`UNITY_SERVER`)
- **Build Subtarget:** Configure Unity 6 **Build Profiles** for **Linux Server** (`StandaloneBuildSubtarget.Server`) or build in CI with `-buildTarget Linux64 -standaloneBuildSubtarget Server` [23].
- **Why Not Plain `-batchmode -nographics`:** Only the Dedicated Server subtarget strips client textures, shaders, audio clips, and URP rendering assets—slashing RAM usage and container image size [22][23].
- **Code Guarding:** Wrap client-only URP shaders, `Camera.main`, `Cinemachine`, `AudioSource`, and `OnGUI` HUD references in `#if !UNITY_SERVER` (or `#if UNITY_SERVER` for server-only DB/auth initialization) [23], and parse CLI arguments (`-port`, `-server`, `-maxPlayers`) at startup.
- **Strict Pure/Adapter Split:** Keep `CombatMath`, `BossCombatMath`, `BiomeMath`, and `KineticMotor` pure C# with zero `Camera` or `Material` dependencies so dedicated Linux servers execute identical ballistic, spread, and movement math headlessly.

```csharp
#if UNITY_EDITOR
using UnityEditor;

public static class LinuxServerBuildScript
{
    public static void BuildLinuxDedicatedServer()
    {
        var opts = new BuildPlayerOptions
        {
            scenes = new[] { "Assets/_Project/Scenes/OpenWorld_Demo.unity" },
            locationPathName = "Builds/LinuxServer/ZendaServer.x86_64",
            target = BuildTarget.StandaloneLinux64,
            subtarget = (int)StandaloneBuildSubtarget.Server
        };
        BuildPipeline.BuildPlayer(opts);
    }
}
#endif
```

### 4. Known NGO Limits vs. Netcode for Entities (`NfE`) / Custom Transport
- **NGO Comfort Zone:** Designed around `MonoBehaviour` / managed C# heap patterns; scales smoothly for **2–16 players** out of the box and up to **~32–64 active players** in a shared vicinity with custom bit-packed serialization, object pooling, and `CheckObjectVisibility` [25].
- **Where `NfE` Differs:** Unity's DOTS-based *Netcode for Entities* offers native chunk memory, built-in delta compression, Ghost snapshots, and native Ghost Relevancy—demonstrated at **1,700+ concurrent players** in *Megacity Metro* [24][25]—at the cost of rewriting `MonoBehaviour` gameplay into ECS [25].
- **Pragmatic Path for ZendaUnity:** Keep **NGO 2.14.0** for Gate 3 Ticket `T7` (vertical slice & 16–64 player regional shards/instances) by replacing default `NetworkTransform` with quantized snapshots, pooling projectiles, and enforcing spatial grid `CheckObjectVisibility`. If ZendaUnity later targets 200+ players in a single unsharded melee/gunfight arena, migrate hot-path movement/projectile replication to `NfE` or a dedicated server-side spatial relay while keeping URP rendering on clients.

---

## Applying This to ZendaUnity

The table below maps these industry principles onto verified files and systems currently in `e:\ZendaUnity` (`AGENTS.md`, `GDD.md`, `PROTOCOL.md`, `ProjectTips.md`, `Packages/manifest.json`, and `Assets/_Project/Scripts/`).

| Priority | Recommendation | Affected system/file | Effort |
|---|---|---|---|
| **P0** | Convert combat & health state to server-authoritative NGO `NetworkBehaviour`s: clients send `MeleeSwingIntent` / `FirearmShotIntent` via `[Rpc(SendTo.Server)]`; server verifies cooldowns, ammo, range, and `CombatMath.ComputeDeterministicSpread(shotSeed)`, then emits `DamageResult` and `NetworkVariable<float>` HP updates. | [HealthComponent.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Combat/HealthComponent.cs), [FirearmCombatSystem.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Combat/FirearmCombatSystem.cs), [MeleeCombatSystem.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Combat/MeleeCombatSystem.cs), [CombatMath.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Combat/Pure/CombatMath.cs), [PROTOCOL.md](file:///e:/ZendaUnity/PROTOCOL.md) | **L** |
| **P0** | Enforce server-side `ExplosionResolver` execution + `CHARACTER_HURTBOX` hitbox history ring buffer (150–250 ms max rewind cap) so high-ping clients cannot bypass `WORLD_STATIC` cover or hit after dodging. | [ExplosionResolver.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Combat/ExplosionResolver.cs), [BallisticProjectileManager.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Combat/BallisticProjectileManager.cs), [FirstPersonMMOController.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Player/FirstPersonMMOController.cs) | **M** |
| **P0** | Implement `32×32` m spatial hash grid over the `512×512` m world driving `NetworkObject.CheckObjectVisibility` (with 75 m enter / 90 m exit hysteresis) and `RpcTarget.Group` filtering for `DamageResult` / `ExplosionEvent`. | [PROTOCOL.md](file:///e:/ZendaUnity/PROTOCOL.md), [OpenWorldTerrainBuilder.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/World/OpenWorldTerrainBuilder.cs), new `SpatialInterestGrid` in `Scripts/WorldStreaming/` | **M** |
| **P0** | Make [WorldZoneTrigger.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/WorldStreaming/WorldZoneTrigger.cs) server-guided instead of pure client `OnTriggerEnter` additive loading: validate zone transitions on the server and gate client scene streaming / AOI subscription cleanly. | [WorldZoneTrigger.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/WorldStreaming/WorldZoneTrigger.cs) | **S** |
| **P1** | Replicate [DragonBossController.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/AI/DragonBossController.cs) and [MonsterBrain.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/AI/MonsterBrain.cs) strictly via server-authoritative `NavMeshAgent` + `BossStateSnapshot` (`INetworkSerializable`) consumed by [DragonBossVisualRig.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/AI/DragonBossVisualRig.cs); move client-only visual FX behind `#if !UNITY_SERVER`. | [DragonBossController.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/AI/DragonBossController.cs), [DragonBossVisualRig.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/AI/DragonBossVisualRig.cs), [MonsterBrain.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/AI/MonsterBrain.cs), [BossPhaseConfigSO.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Data/BossPhaseConfigSO.cs) | **M** |
| **P1** | Add universal participatory tagging + dynamic HP/stagger scaling to [HealthComponent.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Combat/HealthComponent.cs) / [MonsterDefinitionSO.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Data/MonsterDefinitionSO.cs) so every player contributing damage or parry-stagger against `Ignis-Vael` / `Monolith` earns independent loot & Transformation Charge. | [HealthComponent.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Combat/HealthComponent.cs), [MonsterDefinitionSO.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Data/MonsterDefinitionSO.cs), [GDD.md](file:///e:/ZendaUnity/GDD.md) | **M** |
| **P1** | Build Ticket `T6` (`TransformationCardController`) using `TransformCardIntent`, server-authoritative duration/cooldown tracking from [TransformationCardSO.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Data/TransformationCardSO.cs), and `NetworkVariable` form state so stat multipliers cannot be spoofed or stuck permanently. | [TransformationCardSO.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Data/TransformationCardSO.cs), [PROTOCOL.md](file:///e:/ZendaUnity/PROTOCOL.md), [GDD.md](file:///e:/ZendaUnity/GDD.md) | **M** |
| **P1** | Add a Linux Dedicated Server Build Profile (`StandaloneBuildSubtarget.Server` + `#if !UNITY_SERVER` guards around URP/Camera/Audio/IMGUI HUDs like [FPSCombatHUD.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/UI/FPSCombatHUD.cs)) and headless server CLI bootstrap. | [FPSCombatHUD.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/UI/FPSCombatHUD.cs), [FirstPersonMMOController.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Player/FirstPersonMMOController.cs), [AGENTS.md](file:///e:/ZendaUnity/AGENTS.md) | **S** |
| **P2** | Design Gate 1–2 persistence & economy schemas before adding inventory/trading: ACID transactions with `op_id` idempotency, OCC `version` columns, BoP boss/Transformation Card drops vs. BoE crafted firearms, and percentage market taxes/repair sinks. | [GDD.md](file:///e:/ZendaUnity/GDD.md), [ProjectTips.md](file:///e:/ZendaUnity/ProjectTips.md), [WeaponDefinitionSO.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/Data/WeaponDefinitionSO.cs) | **L** |
| **P2** | Plan regional shard/instance orchestration (50–100 players per `512×512` m world shard per `ProjectTips.md`) behind an auth token + gateway handoff flow before attempting multi-server seamless meshing. | [ProjectTips.md](file:///e:/ZendaUnity/ProjectTips.md), [SeededWorldLayout.cs](file:///e:/ZendaUnity/Assets/_Project/Scripts/World/Pure/SeededWorldLayout.cs) | **L** |

---

## Glossary

- **ACID (Atomicity, Consistency, Isolation, Durability):** Database transaction guarantees ensuring multi-step economy mutations (e.g., player-to-player trades) either complete wholly or roll back cleanly [6].
- **Area of Interest (AOI):** Spatial relevance filtering determining which nearby entities a server replicates to a specific client [17].
- **Bind on Equip (BoE) / Bind on Pickup (BoP):** Item ownership rules locking loot permanently to a character immediately on acquisition (BoP) or only after first equipping (BoE) [12].
- **Client-Side Prediction & Reconciliation:** Executing local movement/actions immediately on the client for zero perceived lag, then smoothly correcting divergence against authoritative server snapshots [3][35].
- **Faucet / Sink:** Virtual-economy mechanisms that inject currency/items into circulation (faucets) or permanently remove them (sinks) to regulate inflation [26].
- **Hitbox Rewind (Lag Compensation):** Rolling back server-recorded target capsules to the shooter's latency-adjusted timestamp before ray/sweep hit validation [35].
- **Horizontal vs. Vertical Progression:** Advancing via expanded utility, traversal, and sidegrade options (horizontal) versus strictly higher numerical gear/level tiers (vertical) [34].
- **Idempotency Token (`op_id`):** Unique operation identifier stored with a DB uniqueness constraint to prevent duplicate execution on network retries or event-log replays.
- **Megaserver:** Regional instance orchestrator that dynamically spins up map copies and routes players heuristically near friends, guildmates, and language peers [9][10].
- **Optimistic Concurrency Control (OCC):** Versioning database rows (`version = version + 1`) so concurrent conflicting writes abort cleanly rather than silently overwriting state.
- **Phasing / Sharding / Layering:** Visibility isolation per player quest state (phasing), dynamic sub-zone population splitting (sharding), and continent-wide parallel realm copies (layering) [11].
- **Server Authority:** Architectural model where the server owns canonical game state and validates all client intents across the trust boundary [16][36].
- **Snapshot Interpolation vs. State Synchronization:** Sending periodic server world snapshots for client interpolation versus exchanging inputs plus authoritative state/velocity corrections [1][2][3].
- **Time Dilation (`TiDi`):** *EVE Online* mechanism that slows simulation clock speed proportionally during CPU overload to keep massive fleet battles deterministic and fair [4][5].
- **Write-Behind Cache:** Keeping active player state in RAM and flushing changes asynchronously to persistent storage, trading immediate durability for tick throughput unless paired with synchronous critical-path flushes.

---

## Sources

1. [Introduction to Networked Physics — Gaffer On Games](https://gafferongames.com/post/introduction_to_networked_physics/) — Comparison of deterministic lockstep, snapshot interpolation, and state synchronization architectures.
2. [Snapshot Interpolation — Gaffer On Games](https://gafferongames.com/post/snapshot_interpolation/) — Jitter buffering, interpolation delay (`100–150 ms`), and bandwidth trade-offs for server-authoritative snapshots.
3. [State Synchronization — Gaffer On Games](https://gafferongames.com/post/state_synchronization/) — Synchronizing dual simulations using inputs, state/velocity corrections, and priority-ordered updates.
4. [EVE Online Architecture — High Scalability](https://highscalability.com/eve-online-architecture/) — Single-shard cluster topology, Stackless Python tasklets, SOL blades, proxy nodes, 1 Hz tick, and SQL persistence.
5. [Paint Your Ship Red and Make It Faster — EVE Online](https://www.eveonline.com/news/view/paint-your-ship-red-and-make-it-faster) — CCP engineering breakdown of server tick mechanics, simulation cycles, and TiDi behavior.
6. [ACID Transactions Overview — MotherDuck](https://motherduck.com/glossary/acid-transactions/) — Reference definitions for Atomicity, Consistency, Isolation, and Durability in transactional databases.
7. [ArenaNet: Guild Wars MMORPG Migration — AWS Game Tech Blog](https://aws.amazon.com/blogs/gametech/arenanet-guild-wars-mmorpg-migration/) — Hybrid cloud/bare-metal infrastructure and microservice decoupling in *Guild Wars* / *GW2*.
8. [Guild Wars Microservices & Macroservices — GDC Vault](https://gdcvault.com/play/mediaProxy.php?sid=1024442) — Stephen Clarke-Willson's talk on `SpawnSrv.exe`, concurrent builds, CPU time-slicing, and GUID routing.
9. [Introducing the Megaserver System — Guild Wars 2](https://www.guildwars2.com/en/news/introducing-the-megaserver-system/) — ArenaNet's design for dynamic PvE map instancing and heuristic player routing.
10. [Megaserver — Guild Wars 2 Wiki](https://wiki.guildwars2.com/wiki/Megaserver) — Operational details of regional map pooling, `/ip` instance diagnostics, and squad taxiing.
11. [Sharding, Phasing, and Layering — Blizzard World of Warcraft Forums](https://eu.forums.blizzard.com/en/wow/t/sharding-phasing-and-layering/376939) — Official explanation distinguishing zone sharding, narrative quest phasing, and Classic continent layering.
12. [Albion Online Cross-Platform PvP MMO Architecture — Unity Blog](https://unity.com/blog/albion-online-cross-platform-pvp-mmo-architecture) — Sandbox Interactive's decoupled MVC server/Unity client architecture and economic sinks/zones.
13. [Albion Online Tech & Architecture Talk (Quo Vadis 2016) — David Salz](https://davidsalz.de/wp-content/uploads/2016/06/Albion-Online-Quo-Vadis-2016-talk.pdf) — Cassandra + SQL persistence split, Photon/C# server design, and single-world scaling.
14. [The Unique Architecture Behind Amazon Games' Seamless MMO, New World — AWS Game Tech Blog](https://aws.amazon.com/blogs/gametech/the-unique-architecture-behind-amazon-games-seamless-mmo-new-world/) — Remote Entry Points (`C5.2xlarge` REPs), Hub spatial sharding, and 30 Hz world simulation.
15. [New World Game Architecture — DEV Community](https://dev.to/awscommunity-asean/new-world-game-architecture-46pb) — Breakdown of AWS subnet isolation and per-world node scaling in *New World*.
16. [Server-Authoritative vs. Client-Authoritative Architecture — AccelByte](https://accelbyte.io/blog/server-authoritative-vs-client-authoritative-architecture) — Trust boundary trade-offs, anti-cheat implications, and postmortem lessons on client trust.
17. [Bandwidth & AOI Scaling with Spatial Partitioning — NUS CS4344 / NetGames](https://www.comp.nus.edu.sg/~cs4344/0607s1/netgames06/s01Conf96_a32.pdf) — Uniform grids vs. quadtrees, AOI aura filtering, and avoiding $O(N^2)$ broadcast collapse.
18. [Object Visibility (`CheckObjectVisibility`) — Unity Netcode for GameObjects 2.4 Docs](https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.4/manual/basics/object-visibility.html) — Per-client visibility callbacks, despawn culling, and Host-mode visibility nuances.
19. [NetworkVariable — Unity Netcode for GameObjects 2.4 Docs](https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.4/manual/basics/networkvariable.html) — Persistent state replication, write permissions, `.OnValueChanged`, and late-joiner sync.
20. [RPC Parameters & `RpcTarget` — Unity Netcode for GameObjects 2.4 Docs](https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.4/manual/advanced-topics/message-system/rpc-params.html) — Unified `[Rpc]` targeting (`SendTo`, `RpcTarget.Single`, `RpcTarget.Group`) in NGO 2.x.
21. [Unity.Netcode API Reference (2.0) — Unity Docs](https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.0/api/Unity.Netcode.html) — `NetworkObject`, `NetworkShow`/`NetworkHide`, and `NetworkTickSystem` API surface.
22. [Dedicated Server Introduction — Unity 6 Documentation](https://docs.unity3d.com/6000.2/Documentation/Manual/dedicated-server-introduction.html) — Stripping rendering/audio/asset overhead in Unity's Dedicated Server build target vs. desktop headless mode.
23. [Building a Dedicated Server — Unity 6.7 Manual](https://docs.unity.com/en-us/engine/6000.7/manual/platform-specific/dedicated-server/build) — Linux Server Build Profiles, `-standaloneBuildSubtarget Server`, `BuildPlayerOptions`, and `UNITY_SERVER`.
24. [1,700+ Players in Megacity Metro Loadtest — Unity Discussions](https://discussions.unity.com/t/1700-players-in-megacity-metro-netcode-for-entities-loadtest/945952) — DOTS Netcode for Entities scalability benchmark using Ghost Relevancy.
25. [NGO vs. Netcode for Entities Comparison — Unity Discussions](https://discussions.unity.com/t/which-networking-is-suitable-for-my-game-network-for-gameobjects-or-network-for-entities/1560766) — Recommended player-count envelopes, GC/serialization overhead, and ECS complexity trade-offs.
26. [Astromech Stats & Economy Stats — Raph Koster](https://www.raphkoster.com/games/essays/astromech-stats-economy-stats/) — Foundational faucets-and-sinks model, mudflation, item decay, and interdependent crafting loops.
27. [Player-Driven Economies — Raph Koster](https://www.raphkoster.com/2021/04/01/player-driven-economies/) — Why economies function as social trust networks and why non-combat roles sustain retention.
28. [Introducing Agones: Open-Source Multiplayer DGS on Kubernetes — Google Cloud Blog](https://cloud.google.com/blog/products/containers-kubernetes/introducing-agones-open-source-multiplayer-dedicated-game-server-hosting-built-on-kubernetes) — Stateful dedicated game server orchestration vs. stateless web workloads.
29. [Agones Overview — Agones Docs](https://agones.dev/site/docs/overview/) — `GameServer` and `Fleet` CRDs, lifecycle states, and warm-pool autoscaling.
30. [Migrating from Kubernetes & Agones to Amazon GameLift Servers — AWS Game Tech Blog](https://aws.amazon.com/blogs/gametech/migrating-from-kubernetes-and-agones-to-amazon-gamelift-servers/) — Operational trade-offs between self-managed Kubernetes fleets and managed hosting with DDoS protection.
31. [Behind the Realm Reborn — Naoki Yoshida, GDC 2014 (GDC Vault)](https://gdcvault.com/play/1020796/Behind-the-Realm) — *FFXIV 1.0* technical/design postmortem: poly-count bloat, DB/UI lag, anti-player systems, and rebuilding 2.0.
32. [Guild Wars 2: Scaling from One to Millions — GDC Vault](https://gdcvault.com/play/1018198/Guild-Wars-2-Scaling-from) — Cooperative open-world design, participatory tagging, and world-boss scaling.
33. [Dynamic Event — Guild Wars 2 Wiki](https://wiki.guildwars2.com/wiki/Dynamic_event) — Mechanics of dynamic enemy HP/level scaling, affixes, and objective scaling by participant count.
34. [Reimagining Progression: The Mastery System — Guild Wars 2](https://www.guildwars2.com/en/news/reimagining-progression-the-mastery-system/) — Horizontal progression via account-wide utility tracks instead of vertical gear-score resets.
35. [Game Backend Deep Dive: Overwatch Netcode Architecture — Edgegap](https://edgegap.com/blog/game-backend-deep-dive-overwatch-2016-netcode-architecture-rollback) — Summary of Timothy Ford's GDC 2017 talk on 60 Hz deterministic ticks, ECS, client prediction, and "favor the shooter" rewind.
36. [Peeking into VALORANT's Netcode — Riot Games Technology](https://www.riotgames.com/en/news/peeking-valorants-netcode) — 128-tick server authority, peeker's advantage mitigation, and trust-boundary principles.
37. [Server / Channel Structure — Black Desert Online Wiki](https://www.naeu.playblackdesert.com/fr-fr/Wiki?wikiNo=304) — Regional "One World" multi-channel topology and channel-switch cooldown rules.

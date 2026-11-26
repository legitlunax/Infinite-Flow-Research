# First-Person Shooter Gunplay & Netcode

First-person shooter (FPS) combat lives or dies in the narrow gap between human perception and networked state: players expect instantaneous, tactile weapon response on their local screen while demanding deterministic, cheat-resistant fairness across imperfect internet connections. Bridging that gap requires harmonizing two intertwined disciplines—**gunplay engineering** (ballistics, spread and recoil math, focal-length ADS scaling, TTK curves, multi-channel hit feedback, input-fair aim assist, and anti-headglitch sightline geometry) and **authoritative netcode** (client-side prediction, server reconciliation, snapshot interpolation, lag-compensated hitbox rewind, bounded "favor the shooter" arbitration, and server-side anti-cheat). For **ZendaUnity**—a Unity `6000.6.7f1` / URP `17.6.0` / Netcode for GameObjects `2.14.0` hybrid-combat MMORPG blending *Naraka: Bladepoint*-style melee with *CS2 / COD*-style mythic firearms and colossal World Bosses—getting this architecture right in Milestone `T7` determines whether gunplay feels crisp at 60+ FPS without letting high-ping clients shoot players around corners or break PvE/PvP economy curves.

## Key Takeaways

- **Use hybrid ballistics tied to weapon role and range:** Hitscan delivers zero-latency feel for close-to-mid-range rifles and pistols, whereas stepped segment-raycast projectiles (`CombatMath.StepBallisticProjectile`) belong on long-range snipers, rockets, and boss artillery where travel time and gravity drop prevent cross-map beaming [18].
- **Never trust raw client hit claims; rewind server hitboxes on fixed ticks:** Server-side lag compensation reconstructs target `CHARACTER_HURTBOX` transforms at the shooter's rendered timeline (`ServerTick - RTT/2 - InterpDelay`) using a pre-allocated ring buffer [1, 14, 15], freeing players from artificially leading moving targets [1].
- **Cap lag-compensation rewind strictly (150–200 ms rule of thumb):** Uncapped rewind (such as `sv_maxunlag 1.0` default in Source [2] or high-latency inclusivity in *Apex Legends* [8]) causes "dying around corners" at `300 ms` ping [8]; capping rollback [31] and defining explicit tie-breakers for dodge/parry skills preserves defender fairness.
- **Sub-tick timing fixes quantization, not network cadence:** *Counter-Strike 2*'s sub-tick timestamps record exact inter-tick trigger instants to eliminate `15.6 ms` (64 Hz) tick snapping [3], whereas *VALORANT* halves server frame time to `7.8125 ms` via 128-tick simulation and ~1 frame of interpolation delay [4, 5]; NGO `2.14.0` games typically pair a fixed `30–60 Hz` `NetworkTickSystem` [29] with deterministic client prediction [13].
- **Separate local prediction from remote interpolation:** Local player movement and weapon fire run immediately on predicted ticks with server reconciliation replaying unacknowledged `MoveIntent` inputs [13], while remote entities interpolate between buffered past snapshots (`100–150 ms` playback delay, or 2× snapshot interval) [14, 16].
- **Derive `shotSeed` deterministically on both client and server—never let the client pick an arbitrary seed:** Client-chosen `shotSeed` values invite spread-seed cherry-picking ("no-spread" cheats); derive seeds from `(serverMatchSalt, attackerNetId, seqTick, ammoRemaining)` so only server-known entropy governs `CombatMath.ComputeDeterministicSpread`.
- **Decouple deterministic recoil from dynamic spread error:** Initial deterministic kick (first 4–7 rounds, as in *VALORANT* [20]) rewards muscle memory, while progressive firing bloom and movement error punish mindless full-auto spraying across long sightlines [20].
- **Scale ADS sensitivity by focal-length / Monitor Distance ratio:** Scaling hip-to-ADS mouse sensitivity via $\tan(\text{FOV}_{\text{ADS}}/2) / \tan(\text{FOV}_{\text{hip}}/2)$ with a configurable Monitor Distance Coefficient (`1.33` for 4:3, `1.78` for 16:9) preserves consistent screen-space muscle memory across zoom levels [19].
- **Design TTK around `(STK - 1) * (60 / RPM)` and explicit hit-zone multipliers:** Subtracting `1` from Shots-to-Kill accounts for $t = 0$ on the first round [21]; tiered distance falloff, `1.5x–4.0x` headshot multipliers, and `0.7x–0.9x` limb modifiers prevent meat-shielding and cross-role dominance [21, 22].
- **Prevent headglitching at the architecture level:** Tracing shots purely from `playerCamera` lets players shoot over chest-high cover (`1.4–1.5 m`, rule of thumb) while exposing only a sliver of forehead [26]; always validate muzzle-to-aim clearance or trace from the physical barrel past close obstructions.
- **Layer hit feedback across 4 simultaneous channels:** Distinct hitmarkers (body vs crit/armor vs kill), 3-layer procedural audio (transient click + material/flesh thud + kill stinger), world tracers, and target flinch/sparks sell weapon punch even before server confirmation returns [23].
- **Enforce server-side Fog of War and kinematic bounds:** Withholding enemy network updates until spatial PVS/visibility or audio thresholds (as in *VALORANT*'s Fog of War [6]) neutralizes global ESP wallhacks, while `MaxSpeed * dt + Tolerance` kinematic bounds catch speed and teleport exploits.

---

## 1. Hitscan vs Stepped Projectile Ballistics & Hybrid Switching

### Principles
First-person shooters model bullet travel using either **hitscan** (an instantaneous raycast along the aim vector at fire time) or **stepped ballistic projectiles** (simulated rounds integrated forward each fixed step with velocity, gravity drop, and segment collision checks) [18]. Hitscan prioritizes twitch reflex, crosshair placement, and O(1) server collision cost, whereas projectiles introduce muzzle-velocity lead time, gravity drop, and readable trajectory arcs that prevent hitscan laser-beaming across large open maps [18].

### Concrete Techniques & Numbers
- **Pure Hitscan:** Zero travel time (`0 ms`), zero bullet drop, single raycast (plus lag-compensated rewind) per shot [18]. Ideal where realistic muzzle velocities (`700–950 m/s`, rule of thumb) would traverse the entire combat sightline inside a single simulation tick (`~11–16 m` per `16.67 ms` tick at `60 Hz`).
- **Stepped Segment-Raycast Projectiles:** Instead of spawning a Unity `Rigidbody`—which risks tunneling through thin walls and adds PhysX solver overhead—each round stores `(position, velocity, gravity)` and integrates one fixed step (`dt = Time.fixedDeltaTime`), casting a ray from `prevPos` to `nextPos`. ZendaUnity already implements this pure math contract in `CombatMath.StepBallisticProjectile` (midpoint trapezoidal integration: `nextVel = vel + up * g * dt`, `nextPos = pos + 0.5 * (vel + nextVel) * dt`) and `BallisticProjectileManager.FixedUpdate`.
- **Hybrid Range-Switching Threshold ("Tick-0 Hitscan -> Ballistic"):**
  1. On shot tick `0`, compute tick-0 travel distance $d_0 = v_{\text{muzzle}} \times \Delta t_{\text{tick}}$ (e.g., `800 m/s * 0.01667 s = 13.3 m`, rule of thumb).
  2. Cast an instantaneous lag-compensated ray from `origin` up to $d_0$. If it hits, resolve damage immediately with zero projectile spawn overhead.
  3. If it misses, spawn a stepped projectile at `origin + dir * d_0` and simulate subsequent ticks via `StepBallisticProjectile`.
- **Archetype / Stance Switching:** Alternatively, switch explicitly per `WeaponDefinitionSO.usesHitscan` flag (`true` for SMGs/ARs/pistols, `false` for snipers/launchers) or by ADS state [18].

| Ballistic Mode | Travel Time | Gravity Drop | Server CPU Cost | Aiming Skill Tested | Best Fit in ZendaUnity |
|---|---|---|---|---|---|
| **Pure Hitscan** | `0 ms` [18] | None [18] | Low (1 raycast + rewind) | Flick reflex, crosshair placement [18] | Pistols, SMGs, ARs (`< 120 m`) |
| **Stepped Projectile** | $d / v_{\text{muzzle}}$ [18] | $\frac{1}{2} g t^2$ | Medium (per-tick segment rays) | Leading targets, drop estimation [18] | Snipers, railguns, rockets, dragon breath |
| **Hybrid (Tick-0 Ray + Projectile)** | `0 ms` inside $v \cdot \Delta t$, ballistic beyond | Beyond tick 0 | Medium-Low | Close twitch + long-range lead | Mythic long-range rifles / energy bows |

### Real-Game Examples
- ***Counter-Strike 2* & *VALORANT*:** Standard rifles and pistols use hitscan across compact tactical sightlines (`~10–50 m`), centering skill on stopping accuracy, recoil control, and headshot placement [18].
- ***Apex Legends* & *PUBG*:** Nearly all firearms simulate physical projectiles with distinct muzzle velocities and gravity drop so high-mobility players traversing large open zones cannot be instantly beamed across the map [18].
- ***Overwatch*:** Runs a true mixed sandbox—hitscan heroes (e.g., Cassidy, Soldier: 76) coexist with physical projectile heroes (Pharah rockets, Mei icicles), and Ana dynamically switches from hipfire projectiles to ADS hitscan darts [18].

### Common Pitfalls & Anti-Patterns
- **Using `Rigidbody` + sphere colliders for fast bullets:** High-velocity rounds (`> 100 m/s`) tunnel through thin cover unless continuous collision detection is enabled, and per-bullet rigidbodies bloat physics memory. Always use stepped segment raycasts (`prevPos -> nextPos`).
- **Divergent client tracer vs. server impact:** Spawning a tracer purely from the muzzle while raycasting from camera center looks skewed inside `5 m`. Always compute the camera aim endpoint first, verify muzzle clearance, and draw the client tracer from `muzzleOrigin` to that impact point.

---

## 2. Lag Compensation & Hitbox Rewind

### Principles
In a client-server architecture, packets take $\text{RTT} / 2$ to reach the server and remote players are rendered in the past via interpolation buffers [1, 14, 15]. Consequently, when a shooter aims directly at an enemy on their screen, they are aiming at a *historical* world state [1, 15]. **Lag compensation** bridges these timelines: the server records a rolling history of entity hitboxes, rewinds targets back to the timestamp matching what the shooter saw when firing, runs the raycast, and immediately restores live positions [1, 15].

### Concrete Techniques & Numbers
1. **Valve Source Engine Model (`sv_unlag`, `sv_maxunlag`, `cl_interp`):**
   - Every server tick, the server logs player positions, orientations, and hitboxes in a history ring buffer capped by `sv_maxunlag` (default `1.0` second; competitive configs commonly tighten to `0.2–0.3 s`) [2].
   - Target rewind timestamp is computed as `CommandTime - (ShooterLatency + ClientLerp)` where `cl_interp` (lerp) smooths snapshots (historically `100 ms` default, tuned down to `15.6–31 ms` on low-jitter connections) [1].
   - Valve also documented **NPC Lag Compensation** (`NPC_Lag_Compensation`), noting that server-controlled NPCs moving along deterministic paths must also be rewound in PvE/PvPvE fights so higher-ping players do not have to lead monsters [2].
2. **Blizzard *Overwatch* GDC 2017 Model:**
   - Built on a strict Entity Component System (ECS) so replication, prediction, and rollback across dozens of unique abilities flow through a small set of core systems [9, 10].
   - Standard servers tick at `62.5 Hz` (`16 ms` command frames) [10]; rather than using a rigid fixed playback delay under jitter, the server nudges client simulation speed via **dynamic time dilation/contraction** to keep input buffers healthy [10].
3. **Riot *VALORANT* 128-Tick Model:**
   - Runs servers at `128 Hz` (`7.8125 ms` per tick), cutting server frame contribution in half compared to 64-tick (`15.625 ms`) [4].
   - Enforces a ~1-frame (`~7.8125 ms`) network interpolation delay alongside Riot Direct routing (`< 35 ms` ping target) [4].
   - Sustaining 128-tick globally required optimizing server frame CPU time down to `< 2 ms` within the `7.8125 ms` tick budget [5].
4. **Valve *Counter-Strike 2* Sub-Tick Architecture:**
   - Decouples *input timing precision* from discrete server tick intervals [3].
   - Clicks, movement transitions, and throws carry high-precision intra-tick timestamps; the server evaluates/interpolates historical states to that exact fractional moment between ticks rather than snapping inputs to tick boundaries [3].

### Real-Game Examples
- ***Counter-Strike 2*:** Sub-tick timestamping eliminates "who fired first within the same 15.6 ms tick" order ambiguity without requiring 128-tick global bandwidth [3].
- ***VALORANT*:** Demonstrated that server tick rate (`7.8125 ms`), minimal interp (`7.8125 ms`), one-way network latency, and client framerate (`60 FPS` vs `144+ FPS`) combine to determine peeker's advantage (`~141 ms` at 60 FPS down to `~71 ms` at 144+ FPS under standard routing) [4].
- ***Destiny* / *Destiny 2* (Bungie):** Splits cloud hosting into spatial **Bubbles** with a cloud **Mission Host** (activity/objective logic, running background scripts as low as `10 Hz` to pack server density) and a **Physics Host** (moved from console P2P in *Destiny 1* to Bungie's cloud data centers in *Destiny 2* to eliminate host migrations and cable-pull exploits), while clients retain responsive local movement prediction [12].

### Common Pitfalls & Anti-Patterns
- **Moving colliders in Unity without calling `Physics.SyncTransforms()`:** PhysX caches collider broadphase bounds until `FixedUpdate` unless `Physics.SyncTransforms()` is invoked (with `Physics.autoSyncTransforms = false` for runtime efficiency) [33]. Rewinding transforms without syncing causes raycasts to test stale live positions.
- **Rewinding player hitboxes while omitting boss/monster hitboxes:** In an open-world MMORPG like ZendaUnity, failing to record `DragonBossController` and `MonsterBrain` hurtbox histories forces 120 ms ping players to lead dashing wolves or diving dragons [2].

---

## 3. Client-Side Prediction, Server Reconciliation, & Interpolation/Extrapolation

### Principles
Fast-paced multiplayer runs three synchronized timelines simultaneously [13, 14, 15]:
1. **Local Player ("Present"):** Simulated immediately via **Client-Side Prediction (CSP)** so movement, recoil, and firing incur zero perceived network lag [13].
2. **Server ("Truth"):** Processes client inputs delayed by $\text{RTT} / 2$ and emits authoritative state snapshots [13, 14].
3. **Remote Entities ("Past"):** Rendered via **Snapshot / Entity Interpolation** between two received historical server states so remote players and monsters glide smoothly despite discrete network updates [14, 16].

### Concrete Techniques & Numbers
- **Gambetta's CSP + Reconciliation Algorithm:**
  1. Sample local inputs on a fixed tick, tag each payload (`MoveIntent`) with an incrementing `seqTick` (`uint32`), execute local simulation immediately, and store `(seqTick, input, predictedState)` in a fixed ring buffer (e.g., `128` ticks = `~2.13 s` at `60 Hz`) [13].
  2. Server steps incoming inputs and replies with `KineticStateSnapshot` carrying `ackTick` and authoritative `(position, velocity, moveState)` [13].
  3. Client discards entries `<= ackTick`, compares authoritative state against its buffered prediction at `ackTick`, and—if divergence exceeds a small threshold (e.g., `> 0.02 m`, rule of thumb)—resets to the server state and deterministically replays every unacknowledged input `(ackTick + 1 .. currentTick)` [13].
- **Snapshot Interpolation vs. State Synchronization (Glenn Fiedler):**
  - **Snapshot Interpolation:** Server transmits compressed state snapshots; clients run **zero** physics simulation on remote objects and interpolate between buffered past snapshots using a playback delay (`100–150 ms` typical for loss tolerance, or `~2 × sendInterval`) [16]. Produces butter-smooth visuals at the cost of fixed render delay and higher bandwidth [16].
  - **State Synchronization:** Both client and server simulate physics locally; packets prioritize critical objects and include **linear velocity, angular velocity, position, and orientation** so clients extrapolate forward between sparse updates [17]. Cuts bandwidth and perceived delay, but requires handling visual "pops" and convergence smoothing on misprediction [17].
- **Extrapolation Safety Cap:** If packet loss starves the interpolation buffer, clients may extrapolate remote velocity briefly (rule of thumb: max `100–150 ms`) before clamping/freezing velocity so remote targets do not extrapolate through walls.

### Real-Game Examples
- ***Overwatch*:** Aggressively predicts not only player locomotion, but weapon fire, projectile spawns, and hero abilities locally by default, reconciling divergence via ECS component snapshots [9, 10].
- ***Apex Legends*:** Simulates at `20 Hz` (`50 ms` tick interval; `~60 kB/s` baseline bandwidth vs `~180 kB/s` at `60 Hz`), relying on client prediction and snapshot interpolation to keep 60-player gunfights responsive [8].

### Common Pitfalls & Anti-Patterns
- **Using NGO's default `NetworkTransform` on a client-predicted player:** NGO's built-in `NetworkTransform` interpolates transforms passively and fights manual CSP input replay, causing severe rubberbanding [30]. Disable it for the local predicted player and use it (or a custom snapshot interpolator) only for remote proxies.
- **Variable `Time.deltaTime` on client vs. fixed tick on server:** Using `Update()` `Time.deltaTime` in `FirstPersonMMOController` while validating `MoveIntent` on fixed server ticks guarantees continuous prediction drift. Step both simulations on identical fixed tick durations (`1 / TickRate`).

---

## 4. "Favor the Shooter" vs Defender Fairness Tradeoffs & Max Rewind Caps

### Principles
When Player A (attacker) and Player B (defender) disagree due to network transit delay, the server must arbitrate whose screen wins [8, 9, 11]. Pure **"favor the shooter"** rewinds Player B to match Player A's render time, ensuring shots that connected visually on the shooter's screen register damage [8, 9]. Unchecked shooter favoritism, however, degrades defender fairness—causing low-ping players to die after ducking behind solid walls or activating defensive skills [8, 10].

### Concrete Techniques & Numbers
- **Riot's Peeker's Advantage Equation:**
  $$\text{Peeker's Advantage} = \text{Enemy Client Frame} + \text{Enemy 1-Way Lag} + \text{Server Frame} + \text{Your 1-Way Lag} + \text{Interp Delay}$$
  Upgrading from 64-tick (`15.625 ms`) to 128-tick (`7.8125 ms`), clamping interp to `~7.8125 ms`, optimizing routing (`< 35 ms`), and moving clients from `60 FPS` to `144+ FPS` slashes peeker's advantage from `~141 ms` to `~71 ms` [4].
- **Max Rewind Caps:**
  - *Source Engine* uses `sv_maxunlag` (default `1.0 s`, commonly clamped to `0.2 s` on competitive servers) [2].
  - *Apex Legends* avoids a low hard cutoff to preserve regional inclusivity; Respawn explicitly demonstrated a `300 ms` ping attacker vs `50 ms` ping defender to explain why getting hit behind cover occurs [8].
  - **Recommended Cap:** Clamp lag-compensation rewind to **`150–200 ms`** (`9–12` ticks at `60 Hz`, as recommended in Unity lag-compensation practice [31]). Clients exceeding `200 ms` ping are rewound only up to the cap, forcing extreme-lag attackers to lead targets rather than pulling low-ping defenders out of cover.
- **Defensive Ability Arbitration (Dodge I-Frames & Parries):**
  - In *Overwatch*, instantaneous escape/immunity abilities (Tracer's Blink, Mei's Cryo-Freeze, Reaper's Wraith Form) exposed painful edge cases where defenders heard their ability activate and lost cooldowns yet died to a lag-compensated shot [10].
  - *Rule for ZendaUnity:* Define a clear contract between `FirearmShotIntent` and `FirstPersonMMOController.IsInvulnerable` / `MeleeCombatSystem.IsParrying`. Only consume defensive cooldowns authoritatively on the server, and optionally grant active melee parries/dodge i-frames a narrow priority grace window (or reject shooter hits if the server already processed the defender's parry before receiving the shot packet).

### Real-Game Examples
- ***Halo: Reach* / *Destiny* (Bungie):** David Aldridge's GDC talk *"I Shot You First"* formalized honoring client-perceived shots across high-latency links to avoid "ghost bullets" [11].
- ***Apex Legends*:** Explicitly favors the shooter to prevent frustrating "no-reg" hits, accepting rare behind-cover deaths at extreme ping disparities as the lesser evil [8].

### Common Pitfalls & Anti-Patterns
- **Rewinding across static geometry state or letting high-ping clients shoot through closed doors:** Lag compensation only rewinds *dynamic entity hurtboxes* (`CHARACTER_HURTBOX`)—and any dynamic gates/shields must also be versioned in the history buffer.
- **Leaving `sv_maxunlag` uncapped (`> 500 ms`):** Allows deliberate lag-switch exploits where an attacker freezes outbound packets, shoots stationary enemies locally, and flushes hits retroactively.

---

## 5. Recoil Patterns, Procedural Camera Kick vs Randomized/Seeded Spread, & Recovery

### Principles
Rewarding gunplay separates **camera recoil** (where the weapon kicks your view) from **spread / shooting error** (where the bullet deviates inside an inaccuracy cone around the crosshair) [20]. Fully random recoil feels unlearnable; fully static patterns encourage no-recoil mouse scripts [20]. Combining deterministic early recoil, progressive spread bloom, movement error, and server-verified seeded spread creates deep, skill-expressive shooting [20].

### Concrete Techniques & Numbers
1. **Hybrid Recoil Pattern + Procedural Camera Kick:**
   - **Early Deterministic Climb (Shots `1–6`):** Pull pitch upward and yaw along a predictable curve so players build muscle memory [20].
   - **Controlled Sway Transition (Shots `7+`):** Blend toward bounded sinusoidal/seeded horizontal sway during deep sprays, discouraging blind 35-round laser sprays across long sightlines [20].
   - **Separate Recoil Offset with Smart Recovery:** Store `recoilOffset` separately from `playerAimAngles`. When firing stops, decay `recoilOffset` smoothly back toward zero (`recoveryRate` deg/s), clamping recovery reduction by any downward mouse compensation the player already applied so the camera never snaps below their crosshair target (rule of thumb).
2. **Dynamic Spread Cone (Shooting Error + Movement Error):**
   $$\theta_{\text{total}} = \theta_{\text{base}} + \theta_{\text{bloom}}(n_{\text{burst}}) + \theta_{\text{move}}\left(\frac{\|v_{\text{horiz}}\|}{v_{\text{sprint}}}\right) + \theta_{\text{air}}$$
   - **First-Shot Inaccuracy:** Keep a small stationary floor (`adsSpreadDegrees`: e.g., `0.08°–0.18°` in `Weapon_StarterPistol.asset` / `Weapon_StarterRifle.asset`) so long-range rifles cannot invalidate dedicated sniper rifles [20].
   - **Polar Disk Distribution:** Uniformly sampling `yawRand, pitchRand` in `[-1, 1]` (current `CombatMath.ComputeDeterministicSpread`) yields a *square* distribution biased toward corners. Map two uniform hashes $(u_1, u_2) \in [0, 1)^2$ to polar disk coordinates:
     $$\phi = 2\pi u_1, \qquad r = \tan(\theta_{\text{total}}) \cdot \sqrt{u_2} \quad (\text{or } u_2^{0.75} \text{ for center bias, rule of thumb})$$
     and offset along `(right * cos(phi) + up * sin(phi)) * r`.
3. **Cryptographically Unpredictable Seed Derivation:**
   - Derive `shotSeed` identically on client and server from `(serverMatchSalt, attackerNetId, seqTick, magazineAmmoLeft)` so clients cannot manipulate seeds for zero-spread shots [7].

### Real-Game Examples
- ***VALORANT*:** Enforces predictable vertical kick on the first ~5–7 bullets before transitioning into randomized horizontal sway, paired with strict movement error and a visible **Shooting Error Graph** (yellow bars = weapon error, blue bars = movement error) [20].
- ***Counter-Strike 2*:** Uses weapon-specific fixed spray patterns overlaid with per-bullet inaccuracy spread, rewarding spray transfers while limiting effective range via spread growth.

### Common Pitfalls & Anti-Patterns
- **Mutating `_pitch` directly in `FirstPersonMMOController.AddRecoil`:** Without a dedicated recoverable `recoilOffset`, players cannot benefit from automatic burst-reset recovery, and vertical mouse pull-down fights raw camera state.
- **Calling `UnityEngine.Random.Range` for yaw kick (`FirearmCombatSystem.cs` line 189):** Breaks client/server determinism; seed recoil yaw using the same deterministic hash as spread.

---

## 6. ADS, FOV Scaling, Focal-Length Sensitivity Scaling, & Weapon Handling Feel

### Principles
Aiming Down Sights (ADS) narrows camera Field of View (FOV), centers the weapon viewmodel, and tightens spread. However, changing camera FOV without scaling mouse sensitivity breaks aim muscle memory because a 1-degree turn sweeps across a larger fraction of the monitor at narrow zoom FOVs [19].

### Concrete Techniques & Numbers
1. **Focal-Length & Monitor Distance Sensitivity Scaling:**
   - A perspective projection maps half-FOV to screen distance $r = f \cdot \tan(\text{FOV}/2)$ [19].
   - Matching physical mouse travel for a target at Monitor Distance Coefficient $C$ (`0` = center/pure focal length; `1.33` = 4:3 edge; `1.78` = 16:9 edge) uses [19]:
     $$m(C) = \begin{cases} \dfrac{\tan(\text{FOV}_{\text{ADS}}/2)}{\tan(\text{FOV}_{\text{hip}}/2)} & C = 0\text{ (pure focal-length match)} \\[10pt] \dfrac{\operatorname{atan}\!\left(C \cdot \tan(\text{FOV}_{\text{ADS}}/2)\right)}{\operatorname{atan}\!\left(C \cdot \tan(\text{FOV}_{\text{hip}}/2)\right)} & C > 0\text{ (Monitor Distance match)} \end{cases}$$
   - **Concrete ZendaUnity Numbers:** On `Weapon_StarterRifle.asset` (`defaultFov = 75°`, `adsFov = 55°`), pure focal-length scaling ($C=0$) multiplies sensitivity by $\tan(27.5^\circ) / \tan(37.5^\circ) = 0.5206 / 0.7673 \approx \mathbf{0.678}$. Without this, ADS feels ~47% overly sensitive! On `Weapon_StarterPistol.asset` (`adsFov = 60°`), the multiplier is $\tan(30^\circ)/\tan(37.5^\circ) \approx \mathbf{0.752}$.
2. **Framerate-Independent Exponential ADS Blend (`adsAlpha`):**
   - Replace `Mathf.Lerp(..., Time.deltaTime * adsLerpSpeed)` with `adsAlpha = Mathf.MoveTowards` or exponential damping `1f - Mathf.Exp(-adsSpeed * Time.deltaTime)` so `150–240 ms` ADS transitions feel identical at 60 FPS and 144 FPS (rule of thumb).
   - Drive camera FOV, `weaponMount.localPosition`, spread interpolation (`Lerp(hipSpread, adsSpread, adsAlpha)`), and sensitivity scaling from that single `adsAlpha` scalar.
3. **Weapon Handling Feel (Sway, Walk Bob & Wall Clipping):**
   - Apply mouse-velocity lag sway (`±1.5°` clamp) and subtle locomotion bob to `weaponMount`, attenuating both by `~75%` when `adsAlpha -> 1` so sight alignment remains rock-steady (rule of thumb).
   - Prevent close-wall viewmodel clipping via a dedicated URP viewmodel overlay pass or proximity pullback raycast.

### Real-Game Examples
- ***Battlefield* (Uniform Soldier Aiming):** Defaults to coefficient `133` (`1.33`, 4:3) and recommends `178` (`1.78`, 16:9) so muscle memory transfers seamlessly from iron sights to high-power sniper optics [19].
- ***Call of Duty* (Relative ADS):** Exposes `Relative` ADS scaling with the exact same `1.33` / `1.78` Monitor Distance Coefficient and `Gradual` vs `Instant` zoom transition curves [19].

### Common Pitfalls & Anti-Patterns
- **Zooming `playerCamera.fieldOfView` without scaling `FirstPersonMMOController.mouseSensitivity`:** Currently `FirearmCombatSystem.UpdateAds` lerps FOV down to `55°` while `HandleMouseLook` leaves sensitivity unscaled.
- **Using `Time.deltaTime * speed` inside `Mathf.Lerp`:** Frame-rate dependent smoothing causes slightly slower/faster ADS snap across refresh rates.

---

## 7. Time-to-Kill (TTK), Damage Falloff, Hit Multipliers, & Armor Mitigation

### Principles
**Time-to-Kill (TTK)** governs combat pacing and skill expression: fast TTK (`< 250 ms`) rewards positioning and first-shot precision, while slower TTK (`600–1200+ ms`) shifts mastery toward sustained tracking, movement tech, and defensive abilities [21]. True TTK emerges from base damage, fire rate, distance falloff, hitbox location multipliers, and armor/shield mitigation [21].

### Concrete Techniques & Numbers
1. **Exact STK & Ideal TTK Formulas:**
   $$\text{STK} = \left\lceil \frac{\text{EffectiveHP}}{\text{DamagePerShot}} \right\rceil, \qquad \text{TTK}_{\text{ideal}} = (\text{STK} - 1) \times \frac{60}{\text{RPM}} = \frac{\text{STK} - 1}{\text{APS}}$$
   Subtracting `1` accounts for the first bullet impacting at $t = 0$ [21].
2. **Tiered Damage Falloff Curves:**
   - Specify 3 range checkpoints per firearm: full damage inside `[0, R_full]`, linear decay across `[R_full, R_mid]`, and floor damage (`~55–75%` for ARs, `~35–50%` for SMGs, rule of thumb) past `R_mid` up to `effectiveRange`.
3. **Hitbox Zone Multipliers & Limb Penetration:**
   - **Head / Monster Weakpoint:** `1.5x–4.0x` (`4.0x` in tactical shooters like *VALORANT* [22]; `1.5x–2.2x` in higher-TTK tracking shooters, rule of thumb).
   - **Torso:** `1.0x`.
   - **Limbs (Arms/Legs):** `0.7x–0.9x` (preventing bullet-sponge side-angles, paired with limb-penetration checks so arms held across the chest don't block torso hits) [21].
4. **Armor / Shield Mitigation:**
   - *Segmented Shield Pool* (*Apex* / *Halo*): Extra absorb layer before flesh HP [21].
   - *Split Mitigation + Durability* (*VALORANT* / *CS2*): Armor absorbs a percentage of incoming damage until shield durability hits zero, rewarding headshots and high-penetration rifles.

### Real-Game Examples
- ***VALORANT* (Vandal vs Phantom):**
  - **Vandal:** `40` body damage, `4x` headshot (`160` damage), `9.75` rounds/sec, **zero falloff**—always 1-taps a `150` HP armored opponent at any range [22].
  - **Phantom:** `11.0` rounds/sec, `4x` headshot with 3 range tiers: `0–15 m` (`39` body / `156` head, 1-tap), `15–30 m` (`35` body / `140` head, leaves full-armor targets at `10 HP`), `30+ m` (`31` body / `124` head)—trading long-range 1-taps for fire rate, 30-round mag, and silencer [22].
- **ZendaUnity Baseline (`Weapon_StarterRifle.asset` & `Weapon_StarterPistol.asset`):**
  - *Draconic Hellfire AR:* `32` dmg, `10` APS (`600 RPM`), `35` mag, `1.6 s` reload. Against `100` HP PvP target: $\text{STK} = 4$, $\text{TTK}_{\text{body}} = (4 - 1) / 10 = 0.30\text{ s}$. Against `500` HP `HealthComponent` default: $\text{STK} = 16$, $\text{TTK} = 1.50\text{ s}$.
  - *Cyber Neon Blaster:* `58` dmg, `4.5` APS (`270 RPM`), `14` mag, `1.2 s` reload. Against `100` HP PvP target: $\text{STK} = 2$, $\text{TTK}_{\text{body}} = (2 - 1) / 4.5 = 0.222\text{ s}$.

| Weapon / Target Scenario | Base Dmg | APS (RPM) | Falloff / Hit Mult | Effective HP | STK | Ideal TTK |
|---|---|---|---|---|---|---|
| *VALORANT* Vandal (any range, head) [22] | `40` | `9.75` (`585`) | `1.0x` falloff, `4.0x` head | `150` (full shield) | `1` | `0.000 s` |
| *VALORANT* Phantom (`0–15 m`, head) [22] | `39` | `11.0` (`660`) | `1.0x` falloff, `4.0x` head | `150` (full shield) | `1` | `0.000 s` |
| *VALORANT* Phantom (`15–30 m`, head) [22] | `35` | `11.0` (`660`) | `~0.897x` falloff, `4.0x` head | `150` (full shield) | `2` | `0.091 s` |
| Zenda `Draconic Hellfire AR` (body, `100` HP) | `32` | `10.0` (`600`) | None (needs falloff) | `100` (unarmored) | `4` | `0.300 s` |
| Zenda `Cyber Neon Blaster` (body, `100` HP) | `58` | `4.5` (`270`) | None (needs falloff) | `100` (unarmored) | `2` | `0.222 s` |
| Zenda `Draconic Hellfire AR` (body, `500` HP) | `32` | `10.0` (`600`) | None | `500` (`HealthComponent`) | `16` | `1.500 s` |

### Common Pitfalls & Anti-Patterns
- **Flat `baseDamage` across `160 m` (`FirearmCombatSystem.cs`):** Without distance falloff, ZendaUnity's starter AR deals full `320` burst DPS at sniper ranges, erasing weapon class boundaries.
- **No weakpoint/headshot collider distinction on `CHARACTER_HURTBOX`:** Missing head/weakpoint multipliers flattens aiming skill to center-mass spraying.

---

## 8. Weapon Archetypes & PvE/PvP Balance Math

### Principles
In an open-world hybrid MMORPG, weapons must feel lethal in crisp PvP skirmishes (`0.25–0.65 s` TTK, rule of thumb) while sustaining multi-second boss encounters (`3–180 s` boss TTK enforced by `Tools/verify_balance.py`) and coexisting fairly with *Naraka*-style melee (`Katana` Focus Strikes and Parries).

### Concrete Techniques & Numbers
1. **Burst DPS vs. Reload-Inclusive Sustained DPS:**
   $$\text{DPS}_{\text{burst}} = \text{BaseDamage} \times \text{APS}, \qquad \text{DPS}_{\text{sustained}} = \frac{\text{BaseDamage} \times \text{MagSize}}{\frac{\text{MagSize}}{\text{APS}} + \text{ReloadSeconds}}$$
   *(Already verified in `Tools/verify_balance.py` lines 81–83).*
   - For *Draconic Hellfire AR*: $\text{DPS}_{\text{burst}} = 320$, $\text{DPS}_{\text{sustained}} = (32 \times 35) / (3.5 + 1.6) = 1120 / 5.1 = \mathbf{219.6\text{ DPS}}$.
   - For *Cyber Neon Blaster*: $\text{DPS}_{\text{burst}} = 261$, $\text{DPS}_{\text{sustained}} = (58 \times 14) / (3.111 + 1.2) = 812 / 4.311 = \mathbf{188.4\text{ DPS}}$.
2. **Weapon Archetype Sandbox Targets (Rule of Thumb for Hybrid PvE/PvP):**

| Archetype | Ballistic Mode | Ideal Range | RPM / APS | Headshot Mult | PvP Ideal TTK (`100–150 HP`) | PvE Role vs Bosses / Pack Mobs |
|---|---|---|---|---|---|---|
| **Assault Rifle** | Hitscan (`25–60 m` falloff) | `15–55 m` | `600–750` (`10–12.5`) | `1.5x–2.0x` | `0.27–0.40 s` | Consistent mid-range weakpoint DPS |
| **SMG / PDW** | Hitscan (`> 20 m` steep drop) | `0–22 m` | `800–1000` (`13.3–16.7`) | `1.35x–1.5x` | `0.24–0.36 s` | High mobility, pack clear, melee swap |
| **Precision Pistol** | Hitscan | `5–35 m` | `240–360` (`4–6`) | `2.0x–2.5x` | `0.22–0.45 s` | Quick-swap finisher & stagger punish |
| **DMR / Battle Rifle** | Hitscan or fast projectile (`> 600 m/s`) | `30–90 m` | `180–300` (`3–5`) | `2.0x–2.5x` | `0.33–0.50 s` | Precision sniping (`Ignis-Vael` head) |
| **Sniper / Railgun** | Stepped projectile (`700–1000 m/s`) | `50–180 m` | `45–75` (`0.75–1.25`) | `2.5x–4.0x` | `0.00 s` (1-tap head) / `0.8 s` | Heavy armor/stagger break bursts |
| **Shotgun** | Multi-pellet seeded ring | `0–14 m` | `60–180` (`1–3`) | `1.25x–1.5x` | `0.00–0.45 s` | Close-range rival to Katana Focus |

3. **Target-Type Scalar Separation (PvE vs. PvP):**
   - Keep RPM, recoil, falloff breakpoints, and spread identical across PvE and PvP so muscle memory never breaks; multiply final damage by a target-class scalar (`pveDamageMultiplier` vs `pvpDamageMultiplier`) or boss weakpoint/armor multiplier.
4. **Melee-vs-Firearm Equilibrium:**
   - Because guns project power at range, melee (`Weapon_StarterKatana.asset`) must retain decisive close-range lethality (`< 3.2 m`) through `FirstPersonMMOController.IsInvulnerable` dodge dashes, `Parry` (`2.5 s` stagger + `ParryCounter`), and `FocusStrike` (`2.1x` multiplier) gap-closing.

### Real-Game Examples
- ***Destiny 2*:** Uses identical handling/recoil feel across PvE and PvP while tuning combatant-type scalars (minor/major/boss vs Guardian) separately.
- ***ZendaUnity* (`verify_balance.py`):** Already enforces `0.4–30.0 s` trash TTK and `3.0–180.0 s` world boss TTK bounds directly against `WeaponDefinitionSO` and `MonsterDefinitionSO` YAML assets.

### Common Pitfalls & Anti-Patterns
- **Tuning one raw `baseDamage` for both `100` HP players and `15,000` HP World Bosses:** Creates either instant PvP deletion or bullet-sponge PvE bosses.
- **Forgetting reload downtime in DPS audits:** High-mag LMGs and fast-reload pistols converge quickly once reload duration enters `sustainedDPS`.

---

## 9. Hit Feedback Loops (Hitmarkers, Audio Layering, Tracers, Blood/Sparks, Flinch)

### Principles
Game feel relies on tight, unmistakable feedback bridging trigger pull to world impact [23]. In networked shooters, players perceive responsiveness in the first `0–50 ms` [23], so local firing cues must play immediately while hit confirmation cues wait cleanly on server `DamageResult` (or clearly distinguish local spark predictions from confirmed damage).

### Concrete Techniques & Numbers
1. **Two-Stage Networked Feedback:**
   - **Stage A — Local Fire (`0 ms`):** Muzzle flash point light (`0.045 s`), gunshot audio, camera trauma (`CombatFeelConfigSO.firearmShotTrauma = 0.14f`), viewmodel kick, and pooled emissive tracer (`0.065 s` fade).
   - **Stage B — Server Confirmed (`DamageResult`):** Screen hitmarker (`~150–200 ms`; `FPSCombatHUD` uses `0.18 s`), hit-confirm audio, floating damage number (`0.85 s`), and target material hit-flash (`HealthComponent.flashDuration = 0.14 s`).
2. **Visual Hitmarker Hierarchy:**
   - **Body hit:** Crisp white diagonal ticks (`×`).
   - **Armor / Shield hit:** Cyan/blue ticks or shield-crack icon cue.
   - **Headshot / Boss Weakpoint:** Red/gold thickened ticks (`1.3x` scale pulse) + distinct crit color number.
   - **Kill confirmation:** Brief double-pulse crimson marker + kill-feed cue.
3. **3-Layer Combat Audio:**
   - **Layer 1 (Transient Click):** High-frequency `2–4 kHz` snap (`30–50 ms`; `ProceduralCombatAudio._clipHitmarker` synthesizes `2450 Hz`) cutting through dense combat mixes.
   - **Layer 2 (Surface / Flesh Thud):** `100–350 Hz` wet flesh impact, metallic armor ping, or stone/dirt crack matching the hit surface.
   - **Layer 3 (Kill / Stagger Stinger):** Distinct rising harmonic chime or bass punch played exclusively on lethal/staggering hits.
4. **Tracers, Sparks & Flinch:**
   - Pool `LineRenderer` tracers and `ParticleSystem` bursts (`CombatVFXFeedback` pools `6` of each) oriented along `hit.normal`.
   - Apply upper-body additive **flinch** animations on hit monsters/remote characters; avoid strong random camera aim-punch on human victims in PvP, relying instead on peripheral vignette (`playerHitVignetteSpike = 0.44f`) and subtle trauma (`playerDamagedTrauma = 0.56f`).

### Real-Game Examples
- ***Call of Duty* & *Apex Legends*:** Layer crisp transient clicks, shield-break audio stingers, color-coded hitmarkers/damage numbers, and distinct kill dings so players instantly read enemy armor and health state mid-spray.
- ***Escape from Tarkov* / *Insurgency*:** Strip UI hitmarkers entirely in favor of diegetic blood mist, ragdoll/stagger animations, and directional flesh impacts.

### Common Pitfalls & Anti-Patterns
- **Uniform hitmarker and single audio beep for all hits:** `FPSCombatHUD` currently draws one identical red `×` and `ProceduralCombatAudio` plays one identical `_clipHitmarker` regardless of body, headshot, armor, or kill.
- **Unbounded screen shake / flashing:** Always honor `CombatFeelConfigSO` accessibility toggles (`reduceFlashing`, `reduceCameraMotion`, `minFlashIntervalSec = 0.34f`).

---

## 10. Aim Assist (Bullet Magnetism vs Reticle Slowdown) & Fairness

### Principles
Thumbsticks lack the broad dynamic range and micro-correction bandwidth of a mouse. Cross-input shooters balance Mouse & Keyboard (MnK) against gamepads by separating **Reticle Friction / Rotational Aim Assist** (input-level assistance exclusive to controllers) from **Bullet Magnetism** (trajectory bending inside a weapon cone) [24, 25].

### Concrete Techniques & Numbers
1. **Reticle Slowdown (Friction) — Controller Only:**
   - Surround enemy hurtboxes with an outer **Slowdown Bubble** and inner **Target Capsule**. Inside the bubble, scale look sensitivity by `0.4x–0.65x` (rule of thumb) to prevent overshooting during horizontal sweeps [24, 25].
   - Taper slowdown to zero past each weapon's effective range so distant silhouettes do not hijack aim.
2. **Rotational Aim Assist — Controller Only:**
   - While the player supplies active stick input (movement strafe or look stick deflection above deadzone), apply bounded angular tracking toward the target's lateral velocity to offset the `~180–220 ms` human reaction floor against instant AD-strafing [25].
   - **Real-Game Reference Tuning (*Apex Legends*):** Respawn runs **`0.6` (60%)** aim assist strength on native consoles (compensating for lower FPS, higher latency, and narrower FOV) and **`0.4` (40%)** on PC when using a controller [25].
3. **Bullet Magnetism — Optional / Strictly Bounded:**
   - Casts a tight cone (`0.5°–1.5°`, rule of thumb) around the primary ray; if the primary ray narrowly misses and unoccluded line-of-sight exists, bend the shot to the edge of the hurtbox [24].
   - Keep bullet magnetism disabled on MnK for competitive precision, or explicitly expose it as a weapon/PvE stat if desired (as in *Destiny 2* [24]).
4. **Device Spoofing Guard:**
   - Enable slowdown/rotational assist **only** when `Gamepad.current` drives the current tick and zero `Mouse.current.delta` events occurred in the last `500 ms` (rule of thumb), preventing Xim/reWASD mouse-spoofing abuse.

### Real-Game Examples
- ***Destiny 2* / *Halo* (Bungie):** Separates *Bullet Magnetism* (active on both MnK and controller, governed by weapon Aim Assist + Range stats) from *Reticle Friction* (strictly controller-only sensitivity slowdown) [24].
- ***Apex Legends* (Respawn):** Tunes `0.6` console vs `0.4` PC-controller rotational assist multipliers to preserve crossplay parity against MnK [25].

### Common Pitfalls & Anti-Patterns
- **Target-switching yanks in crowded PvE packs:** Weight target selection by angular proximity plus `~150 ms` current-target hysteresis so a rushing add crossing in front of a boss doesn't rip the player's crosshair off a weakpoint.
- **Client-authoritative hit bending:** Even if client-side aim assist curves a controller's view or magnetism cone, the server must still validate the submitted `aimDir` within weapon spread/cone bounds.

---

## 11. Encounter & Level Design for Gunfights

### Principles
Gunfight fairness depends on how level geometry interacts with **camera eye height**, **character head top**, and **weapon muzzle offset** [26]. Poorly calibrated cover heights create one-way "headglitches," while unbudgeted sightlines let long-range rifles shut down melee and short-range builds entirely.

### Concrete Techniques & Numbers
1. **Standard Humanoid Cover Metrics (`~1.80 m` character, eye/camera at `~1.60–1.65 m`, rule of thumb):**
   - **Waist / Crouch Cover (`~0.95–1.05 m`):** Fully conceals a crouching player; standing exposes upper torso and head.
   - **Chest / Standing Cover (`~1.35–1.45 m`):** Shields lower torso while forcing upper chest, shoulders, and head above the lip when shooting—preventing invisible hairline peeks.
   - **Full Sightline Blockers (`> 2.10 m`):** Completely breaks line-of-sight for safe healing, reloading, and flanking rotations.
2. **Eliminating Headglitching:**
   - **The Geometric Bug:** Tracing bullets directly from `playerCamera.transform.position` lets a player hide their entire chest and weapon model behind a `1.50 m` wall while only `5–10 cm` of forehead peeks over [26].
   - **Code Fix (Muzzle Clearance Validation):** Cast a validation ray/small sphere (`radius ~0.04 m`) from `muzzleOrigin` toward `hit.point` (or a `1.2 m` forward clearance check). If `WORLD_STATIC` blocks the muzzle within close range, impact the cover wall instead of firing through solid geometry.
   - **Level Fix (Beveled/Sloped Tops):** Angle top edges of rocks and parapets slightly downward toward the defender's side or add irregular trim so players must step up to clear their barrel.
3. **Sightline Budgeting & Hybrid Melee/Gunplay Lanes:**
   - Break long open sightlines (`> 50–60 m`) every `12–20 m` with hard cover islands, terrain dips, or flanking tunnels (rule of thumb) so melee builds (`Katana` + `Dodge Dash` + future grapple/slide) can close distance without crossing empty killzones.
   - Ensure every elevated sniper ridge or boss-arena ledge has at least two flank approaches.

### Real-Game Examples
- ***Rainbow Six Siege* & *Squad*:** Check physical barrel clearance / muzzle origin, forcing players to expose shoulders and upper torso to shoot over cover.
- ***VALORANT* & *Counter-Strike 2*:** Enforce strict standardized box/wall heights (`~1.0 m` crouch boxes, `> 2.0 m` sight blockers) to eliminate accidental 1-pixel headglitches and keep crosshair placement consistent.

### Common Pitfalls & Anti-Patterns
- **Tracing purely from `playerCamera.transform.position` (`FirearmCombatSystem.cs` line 159):** Allows headglitching over every `1.5 m` boulder generated by `ProceduralRockGenerator` or `OpenWorldTerrainBuilder`.
- **Symmetrical flat cover without flank routes:** Turns hybrid melee-vs-gun duels into stagnant long-range peek wars.

---

## 12. Anti-Cheat for Shooters (Speed/Teleport, Silent Aim, Spread Manipulation, Fog of War)

### Principles
Kernel-level client anti-cheat (e.g., Riot Vanguard) raises the barrier against memory injection and binary hooks [7], **but an authoritative MMO server must never trust client claims** [6, 27]. Robust shooter anti-cheat pairs deterministic physics validation, server-owned randomness, information withholding (Fog of War), and statistical/temporal telemetry analysis [6, 27, 28].

### Concrete Techniques & Numbers
1. **Speed Hacks, Teleports & Chrono-Hacks (Deterministic Physics):**
   - Validate every `MoveIntent` against last verified `(P_{t-1}, T_{t-1})` and active server states (sprint, dash, swim, surface mod):
     $$\text{MaxDistance} = (\text{MaxAllowedSpeed} \times \Delta T) + \text{JitterTolerance}$$
   - Clamp violations back to `P_{t-1}` and enforce a strict `seqTick` submission rate ceiling against server wall-clock time so speed-hacked clients cannot submit 2× ticks per second.
2. **Spread Seed Manipulation ("No-Spread"):**
   - Never let clients pick arbitrary `shotSeed` values; derive `shotSeed` on the server from `(ServerMatchSalt, AttackerNetId, seqTick, ServerAmmoCount)` (and replicate the match salt only when needed, or compute spread strictly server-side if cosmetic divergence is acceptable).
3. **Silent Aim & Aimbot Detection (Heuristics + Temporal ML):**
   - **Silent Aim:** Client locks `aimDir` onto a target on fire ticks without corresponding camera rotation. Reject or flag shots where `Vector3.Angle(aimDir, ExpectedViewForward(lastMoveIntent))` exceeds latency-adjusted angular velocity bounds, and log `DeltaViewAngles` continuity across ticks [27].
   - **Temporal AI Telemetry:** Evaluate multi-second sequences (`128`-tick windows) of aim velocity, acceleration, crosshair-to-hitbox offset, and Time-to-Damage using sequential classifiers (LSTMs/Transformers) calibrated to `< 1%` false-positive rates rather than banning off single flicks [28].
4. **Wallhacks / ESP (Server-Side Fog of War):**
   - Broadcasting all entity positions globally lets local memory readers draw ESP overlays through walls [6].
   - **PVS-Accelerated Fog of War (*VALORANT*):** Naive per-tick player-to-player raycasting nearly doubled server frame time [6]. Instead, pre-compute spatial **Potentially Visible Sets (PVS)** across map cells and withhold remote player replication until PVS visibility, imminent corner-peek timing, or nearby audio triggers (footsteps/gunshots) require client knowledge [6].

### Real-Game Examples
- ***VALORANT* (Fog of War + Vanguard):** Combines kernel integrity (Vanguard) [7] with PVS-backed server visibility culling so ESP cheats receive zero hidden enemy coordinates [6].
- **Temporal ML Anti-Cheat (arXiv 2607.04336):** Analyzes `128`-tick behavioral windows of aim kinematics and target offsets to distinguish human flicks from algorithmic smoothing [28].

### Common Pitfalls & Anti-Patterns
- **Client-chosen `shotSeed` in `PROTOCOL.md` (`FirearmShotIntent.shotSeed`):** Allows trivial offline seed grinding for zero-spread headshots.
- **Replicating all entities globally across ZendaUnity's `512×512+` open world:** Wastes bandwidth and hands ESP cheats free map-wide radar; combine `WorldZoneTrigger` spatial interest filtering with distance/PVS culling.

---

## Unity 6 / URP / Netcode for GameObjects Implementation Notes

Implementing deterministic gunplay and lag compensation in **Unity `6000.6.7f1`** with **URP `17.6.0`** and **Netcode for GameObjects (NGO) `2.14.0`** requires bridging NGO's lack of built-in physics rollback and client prediction [30, 31] with zero-allocation C# patterns:

1. **Deterministic Fixed Tick Timing via `NetworkTickSystem`:**
   - Configure `NetworkManager.NetworkTickSystem` at `60 Hz` (`dt = 1 / 60f`).
   - Read `NetworkTickSystem.LocalTime.Tick` (client prediction) and `NetworkTickSystem.ServerTime.Tick` (server/reconciliation) inside `Update()` or `NetworkTickSystem.Tick` callbacks—**never** inside `FixedUpdate()`, where NGO warns time properties are inaccurate [29].
   - Keep `CombatMath` simulation stepped strictly by `1f / tickRate` on both client and server so `MoveIntent` / `KineticStateSnapshot` reconciliation stays deterministic:
     ```csharp
     // Subscribe inside OnNetworkSpawn():
     NetworkManager.NetworkTickSystem.Tick += HandleNetworkTick;

     private void HandleNetworkTick()
     {
         uint localTick = NetworkManager.NetworkTickSystem.LocalTime.Tick;
         uint serverTick = NetworkManager.NetworkTickSystem.ServerTime.Tick;
         float tickDt = 1f / NetworkManager.NetworkTickSystem.TickRate;
         // Step movement prediction on localTick; record hurtboxes on serverTick (server only)
     }
     ```
   - Maintain a fixed-size `128`-slot ring buffer (`MoveIntent[128]` and `PredictedState[128]`) indexed by `tick % 128`. On receiving `KineticStateSnapshot(ackTick, pos, vel)`, compare against `PredictedState[ackTick % 128]`; if position divergence exceeds `0.02f` (rule of thumb), reset transform/velocity and replay ticks `(ackTick + 1) .. localTick` [13].

2. **Server-Authoritative `shotSeed` & Polar Disk Spread (`CombatMath.cs`):**
   - Replace sequential `_shotSequence++` and `UnityEngine.Random.Range` in `FirearmCombatSystem.cs` with pure deterministic hashing driven by a server-issued match salt:
     ```csharp
     public static uint DeriveShotSeed(uint serverSalt, ulong attackerNetId, uint seqTick, int ammoRemaining)
     {
         uint h = serverSalt ^ (uint)(attackerNetId & 0xFFFFFFFFu) ^ (uint)(attackerNetId >> 32);
         h = (h ^ seqTick) * 0x9E3779B9u;
         h = (h ^ (uint)ammoRemaining) * 0x85EBCA6Bu;
         return h ^ (h >> 16);
     }
     ```
   - Upgrade `CombatMath.ComputeDeterministicSpread` to polar disk sampling (`angle = 2f * Mathf.PI * u1`, `radius = Mathf.Tan(rad) * Mathf.Sqrt(u2)`) for circular spread cones.

3. **Zero-GC Rewind Ring Buffer & `PhysicsScene.Raycast` (`NonAlloc`):**
   - Set `Physics.autoSyncTransforms = false` globally so transform writes during normal frames incur zero overhead [33].
   - Attach a `LagCompensatedHurtbox` component to every player and boss/monster (`CHARACTER_HURTBOX`, layer `3`), storing a pre-allocated ring buffer (`const int Capacity = 64;` ~`1.06 s` at `60 Hz`) of `(uint tick, Vector3 pos, Quaternion rot)` per collider.
   - Pre-allocate `RaycastHit[] _rayBuffer = new RaycastHit[8];` and scratch transform arrays (`Vector3[] _savedPos`, `Quaternion[] _savedRot`). On `FirearmShotIntent` receipt on the server:
     1. Clamp `rewindTick` to `[serverTick - maxRewindTicks, serverTick]` (e.g., `maxRewindTicks = 12` = `200 ms` at `60 Hz`) [31].
     2. Snapshot live hurtbox transforms into scratch arrays, then move/interpolate hurtboxes to `rewindTick`.
     3. Call `Physics.SyncTransforms()` once [33].
     4. Query the scene's isolated `PhysicsScene` (`gameObject.scene.GetPhysicsScene().Raycast(origin, dir, _rayBuffer, range, mask, QueryTriggerInteraction.Ignore)`) [32], selecting the closest hit where `hit.collider.transform.root != attackerRoot`.
     5. Run a muzzle-clearance raycast (`muzzleOrigin -> hit.point` against `WORLD_STATIC`) to block headglitching.
     6. Restore live hurtbox transforms and call `Physics.SyncTransforms()` once.
   - Example zero-allocation server rewind helper:
     ```csharp
     public bool ServerRaycastWithRewind(
         PhysicsScene scene, Vector3 origin, Vector3 dir, float range,
         uint rewindTick, Transform attackerRoot, int layerMask, out RaycastHit bestHit)
     {
         bestHit = default;
         int count = HurtboxRegistry.Count;
         HurtboxRegistry.SnapshotAndRewind(rewindTick, _savedPos, _savedRot);
         Physics.SyncTransforms();

         int hits = scene.Raycast(origin, dir, _rayBuffer, range, layerMask, QueryTriggerInteraction.Ignore);
         float minDist = float.MaxValue;
         bool found = false;
         for (int i = 0; i < hits; i++)
         {
             Collider col = _rayBuffer[i].collider;
             if (col == null || col.transform.root == attackerRoot) continue;
             if (_rayBuffer[i].distance < minDist)
             {
                 minDist = _rayBuffer[i].distance;
                 bestHit = _rayBuffer[i];
                 found = true;
             }
         }

         HurtboxRegistry.Restore(_savedPos, _savedRot, count);
         Physics.SyncTransforms();
         return found;
     }
     ```

4. **Input System Mouse Delta, Recoil Recovery & Focal-Length ADS Scaling:**
   - In `FirstPersonMMOController.HandleMouseLook()`, `Mouse.current.delta.ReadValue()` already delivers frame-independent raw pixel delta (`#if ENABLE_INPUT_SYSTEM`); do not multiply by `Time.deltaTime`.
   - Separate `_recoilPitchOffset` / `_recoilYawOffset` from base `_pitch` / `_yaw`, recovering smoothly after burst end while subtracting downward manual mouse compensation from the recovery budget so the camera never overshoots downward.
   - Scale look delta dynamically by the active focal-length / Monitor Distance multiplier computed from `playerCamera.fieldOfView` vs `defaultFov` [19]:
     ```csharp
     float halfAds = currentFov * 0.5f * Mathf.Deg2Rad;
     float halfHip = defaultFov * 0.5f * Mathf.Deg2Rad;
     float adsScale = monitorCoeff <= 0.001f
         ? Mathf.Tan(halfAds) / Mathf.Tan(halfHip)
         : Mathf.Atan(monitorCoeff * Mathf.Tan(halfAds)) / Mathf.Atan(monitorCoeff * Mathf.Tan(halfHip));
     ```

5. **Client VFX & Layer Discipline (`URP 17.6` + `PROTOCOL.md`):**
   - Keep `CombatVFXFeedback` tracers (`LineRenderer`), muzzle flash lights, and spark `ParticleSystem` pools strictly on `CLIENT_DEBRIS` (`layer 7`).
   - Trigger tracers/muzzle lights/recoil immediately on local predicted fire, and trigger confirmed UI hitmarkers, floating damage numbers, and kill stingers upon authoritative `DamageResult` receipt.

---

## Applying This to ZendaUnity

| Priority | Recommendation | Affected System / File | Effort |
|---|---|---|---|
| **P0** | Replace client-chosen `shotSeed` with server-derived `DeriveShotSeed(serverSalt, attackerNetId, seqTick, ammo)` and validate `FirearmShotIntent` on the server. | `Assets/_Project/Scripts/Combat/Pure/CombatMath.cs`, `FirearmCombatSystem.cs`, `PROTOCOL.md` | **S** |
| **P0** | Implement NGO `2.14.0` `FirearmShotIntent` -> `DamageResult` server RPC loop with pre-allocated `LagCompensatedHurtbox` ring buffers (`200 ms` cap), `Physics.SyncTransforms()`, and `PhysicsScene.Raycast` (`NonAlloc`). | `Assets/_Project/Scripts/Combat/FirearmCombatSystem.cs`, `HealthComponent.cs`, new `Scripts/Networking/` (`T7`) | **L** |
| **P0** | Enforce server-side `MoveIntent` kinematic speed/teleport bounds (`MaxSpeed * dt + Tolerance`), packet-rate limits, and `FirearmShotIntent` view-angle continuity checks against silent aim. | `Assets/_Project/Scripts/Player/FirstPersonMMOController.cs`, `PROTOCOL.md`, `T7` server handler | **M** |
| **P1** | Add focal-length / Monitor Distance ADS sensitivity scaling (`tan(fov/2)`) to `HandleMouseLook()` and switch `UpdateAds` to framerate-independent `1 - exp(-speed * dt)` smoothing. | `Assets/_Project/Scripts/Player/FirstPersonMMOController.cs`, `FirearmCombatSystem.cs`, `FPSCombatHUD.cs` | **S** |
| **P1** | Replace `UnityEngine.Random.Range` yaw recoil with deterministic seeded recoil + separate recoverable `recoilOffset` (preserving player pull-down) and polar disk spread in `CombatMath`. | `Assets/_Project/Scripts/Combat/Pure/CombatMath.cs`, `FirearmCombatSystem.cs`, `CombatMathTests.cs` | **M** |
| **P1** | Add 3-tier distance falloff, headshot/weakpoint & limb multipliers, and PvE/PvP damage scalars to `WeaponDefinitionSO` and `CombatMath`, enforced by `Tools/verify_balance.py`. | `Assets/_Project/Scripts/Data/WeaponDefinitionSO.cs`, `CombatMath.cs`, `Tools/verify_balance.py` | **M** |
| **P1** | Add muzzle-clearance obstruction check before accepting camera-center raycast hits to prevent headglitching over `OpenWorldTerrainBuilder` / `ProceduralRockGenerator` cover. | `Assets/_Project/Scripts/Combat/FirearmCombatSystem.cs` | **S** |
| **P2** | Upgrade `BallisticProjectileManager` to fixed-pool storage (removing `List.RemoveAt` shifts), `PhysicsScene.Raycast`, and networked `PROJECTILE` (`6`) sync for snipers/rockets. | `Assets/_Project/Scripts/Combat/BallisticProjectileManager.cs`, `T7` networking | **M** |
| **P2** | Record hurtbox histories on `DragonBossController` and `MonsterBrain` (`CHARACTER_HURTBOX`) so high-ping players hit fast dashes and airborne flight paths cleanly. | `Assets/_Project/Scripts/AI/DragonBossController.cs`, `MonsterBrain.cs`, `LagCompensatedHurtbox` | **M** |
| **P2** | Upgrade `FPSCombatHUD` and `ProceduralCombatAudio` for 4-channel feedback: body vs crit/weakpoint vs armor hitmarkers, layered impact thud, and kill-confirm stinger. | `Assets/_Project/Scripts/UI/FPSCombatHUD.cs`, `Assets/_Project/Scripts/Audio/ProceduralCombatAudio.cs`, `CombatVFXFeedback.cs` | **S** |
| **P2** | Add spatial interest filtering / Fog of War visibility gating on `WorldZoneTrigger` so hidden remote players are withheld until PVS/range/audio visibility in `T7`. | `Assets/_Project/Scripts/WorldStreaming/WorldZoneTrigger.cs`, `T7` networking | **L** |
| **P3** | Add optional gamepad-only reticle slowdown and bounded rotational assist gated strictly on `Gamepad.current` input (locked out whenever `Mouse.current` delta arrives). | `Assets/_Project/Scripts/Player/FirstPersonMMOController.cs` | **M** |

---

## Glossary

- **ADS (Aim Down Sights):** Weapon stance that narrows camera FOV, centers viewmodel sights, and tightens spread at the cost of movement speed.
- **Bullet Magnetism:** Trajectory bending inside an angular cone that snaps near-miss shots onto a hurtbox [24].
- **Client-Side Prediction (CSP):** Immediately simulating local player inputs on the client before server confirmation to eliminate perceived input lag [13].
- **Entity Interpolation:** Rendering remote entities smoothly in the past by blending between two buffered server snapshots [14, 16].
- **Extrapolation (Dead Reckoning):** Predicting an entity's future state forward from its last known velocity when snapshot data is delayed [17].
- **Favor the Shooter:** Netcode arbitration philosophy that validates hits from the shooter's historical viewport timestamp even if the target moved behind cover locally [8, 9].
- **Fog of War (Networking):** Server-side information withholding that stops replicating hidden enemy coordinates to clients to defeat ESP wallhacks [6].
- **Headglitching:** Cover exploit where camera-originated bullets clear a ledge while only a tiny sliver of the shooter's head is exposed [26].
- **Hitscan:** Instantaneous raycast hit detection with zero bullet travel time or gravity drop [18].
- **Lag Compensation:** Server-side hitbox rewinding to evaluate a shooter's shot against where targets appeared on the shooter's screen [1, 15].
- **Monitor Distance Scaling:** Scaling ADS sensitivity using $\tan(\text{FOV}/2)$ and a screen-distance coefficient to preserve muscle memory across zoom levels [19].
- **Peeker's Advantage:** Temporal window during which an aggressor stepping out of cover sees a stationary defender before network and frame delays deliver the aggressor's movement to the defender's screen [4].
- **Potentially Visible Set (PVS):** Pre-computed spatial visibility graph allowing servers to cull out-of-sight entity replication without expensive per-tick raycasting [6].
- **Reticle Friction / Slowdown:** Controller-only sensitivity reduction applied when the crosshair sweeps across an enemy's assist bubble [24, 25].
- **Rotational Aim Assist:** Controller-only tracking assistance that subtly rotates the camera with strafing targets during active stick input [25].
- **Server Reconciliation:** Resetting predicted local state to an acknowledged server snapshot (`ackTick`) and deterministically replaying unacknowledged buffered inputs [13].
- **Silent Aim:** Cheat that alters outgoing shot angles without visibly snapping the player's camera/crosshair.
- **Sub-Tick Architecture:** Attaching high-precision intra-tick timestamps to inputs so the server resolves exact action timing between discrete network ticks [3].
- **Time-to-Kill (TTK):** Elapsed combat duration from the first round fired ($t = 0$) to lethal hit: $(\text{STK} - 1) / \text{APS}$ [21].

---

## Sources

1. [Valve Developer Community — Source Multiplayer Networking](https://developer.valvesoftware.com/wiki/Source_Multiplayer_Networking) — Canonical Source engine reference covering client-server snapshots, input prediction, entity interpolation (`cl_interp`), and lag compensation.
2. [Valve Developer Community — NPC Lag Compensation](https://developer.valvesoftware.com/wiki/NPC_Lag_Compensation) — Documentation on `sv_unlag`, `sv_maxunlag` rewind limits, and rewinding server-controlled NPCs.
3. [Valve — Counter-Strike 2: Moving Beyond Tick Rate](https://www.counter-strike.net/cs2) — Official CS2 sub-tick architecture overview decoupling intra-tick input timing from discrete network ticks.
4. [Riot Games Technology — Peeking into VALORANT's Netcode](https://www.riotgames.com/en/news/peeking-valorants-netcode) — Breakdown of the peeker's advantage formula, 128-tick `7.8125 ms` frames, ~1-frame interp delay, and client FPS impact (`~141 ms` vs `~71 ms`).
5. [Riot Games Technology — VALORANT's 128-Tick Servers](https://www.riotgames.com/en/news/valorants-128-tick-servers) — Infrastructure engineering article detailing sub-`2 ms` server frame optimization inside the `7.8125 ms` 128-tick budget.
6. [Riot Games Technology — Demolishing Wallhacks with VALORANT's Fog of War](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war) — Engineering post detailing server-side coordinate withholding, PVS spatial culling, and audio/peek visibility boundaries.
7. [Riot Games Technology — Vanguard on Demand](https://www.riotgames.com/en/news/vanguard-on-demand) — Riot Games overview of kernel-level anti-cheat integrity complementing server-authoritative spread and aim validation.
8. [Respawn Entertainment / EA — What Makes Apex Tick: A Developer Deep Dive into Servers and Netcode](https://www.ea.com/es/games/apex-legends/apex-legends/news/servers-netcode-developer-deep-dive) — Deep dive on `20 Hz` (`50 ms`) server ticks, `60 kB/s` vs `180 kB/s` bandwidth, shooter-favoring lag compensation, and `300 ms` vs `50 ms` ping tradeoffs.
9. [Blizzard / GDC 2017 — Overwatch Gameplay Architecture and Netcode (Timothy Ford)](https://www.youtube.com/watch?v=8QHHVpBiG-I) — GDC talk explaining ECS-enabled netcode, aggressive client prediction, "favor the shooter," and server authority.
10. [Edgegap — Game Backend Deep Dive: Overwatch 2016 Netcode Architecture & Rollback](https://edgegap.com/blog/game-backend-deep-dive-overwatch-2016-netcode-architecture-rollback) — Breakdown of *Overwatch*'s `62.5 Hz` (`16 ms`) command frames, rollback, dynamic time dilation, and defensive ability edge cases.
11. [GDC Vault — I Shot You First: Networking the Gameplay of Halo: Reach (David Aldridge)](https://gdcvault.com/play/1014346/I-Shot-You-First-Networking) — Bungie GDC 2011 talk on responsive shooter hit validation and latency-hiding tradeoffs.
12. [GDC Vault — Shared World Shooter: Destiny's Networked Mission Architecture (Justin Truman)](https://gdcvault.com/play/1022247/Shared-World-Shooter-Destiny) — Bungie GDC 2015 talk on spatial "Bubbles," Mission Host vs Physics Host separation, and `10 Hz` session script budgeting.
13. [Gabriel Gambetta — Client-Side Prediction and Server Reconciliation](https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html) — Foundational algorithm for numbered input buffers, `ackTick` acknowledgment, and deterministic input replay.
14. [Gabriel Gambetta — Entity Interpolation](https://www.gabrielgambetta.com/entity-interpolation.html) — Explanation of rendering remote entities smoothly in the past between authoritative server snapshots.
15. [Gabriel Gambetta — Lag Compensation](https://www.gabrielgambetta.com/lag-compensation.html) — Formalization of server-side world state reconstruction to align interpolated client views with authoritative hit detection.
16. [Gaffer On Games — Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation/) — Glenn Fiedler's analysis of buffered `100–150 ms` snapshot playback, visual smoothness, and bandwidth tradeoffs.
17. [Gaffer On Games — State Synchronization](https://gafferongames.com/post/state_synchronization/) — Glenn Fiedler's analysis of dual-side simulation with velocity/orientation extrapolation and prioritized updates.
18. [AimLabs — Hitscan vs Projectile: Understanding How Your Aim Is Impacted](https://aimlabs.com/articles/aimlabs/hitscan-vs-projectile-understanding-how-your-aim-is-impacted/) — Comparison of hitscan vs ballistic projectile travel time, gravity drop, leading shots, and hybrid sandbox design.
19. [KovaaK — Sensitivity Scaling (Focal Length & Monitor Distance)](https://www.kovaak.com/sens-scaling/) — Mathematical derivation of $\tan(\text{FOV}/2)$ focal-length scaling and Monitor Distance Coefficient (`1.33` / `1.78`).
20. [AimCodes — VALORANT Firing Error & Crosshair](https://aimcodes.com/en/valorant-firing-error-crosshair/) — Breakdown of weapon error vs movement error diagnostics, initial deterministic recoil, RNG spray transition, and reset recovery.
21. [AimHub — TTK Calculator & Mechanics](https://aimhub.gg/en/ttk-calculator/) — Core $(\text{STK} - 1) \times (60 / \text{RPM})$ formula and how falloff, hit multipliers, and armor shape TTK.
22. [EsportsDriven — Should You Use the Vandal or Phantom in VALORANT?](https://esportsdriven.com/valorant/guides/35/should-you-use-the-vandal-or-phantom-in-valorant) — Concrete damage, fire rate, `4x` headshot multiplier, and `0–15 m` / `15–30 m` / `30+ m` falloff stats (`160` vs `156`/`140`/`124`).
23. [A+ Games Studio — What Is Game Feel?](https://aplusgamesstudio.com/blog/what-is-game-feel) — Breakdown of low-latency input response and physical world reaction cues in shooter feedback loops.
24. [Reddit / r/DestinyTheGame — Bungie Aim Assist: Bullet Magnetism vs Reticle Friction](https://www.reddit.com/r/DestinyTheGame/comments/1d1uf3m/bungie_for_the_love_god_turn_down_the_aim_assist/) — Community/Bungie taxonomy distinguishing bullet magnetism (MnK + controller) from reticle friction (controller-only).
25. [Reddit / r/apexlegends — Switching from Console to PC with Controller Aim Assist](https://www.reddit.com/r/apexlegends/comments/y7692o/switching_from_console_to_pc_with_controller_aim/) — Breakdown of Respawn's `0.6` console vs `0.4` PC-controller rotational aim assist multipliers.
26. [Reddit / r/howdidtheycodeit — First-Person Camera Heights & Headglitching](https://www.reddit.com/r/howdidtheycodeit/comments/e9pvoj/why_did_they_code_it_first_person_camera_heights/) — Technical discussion on eye-level vs chest/neck camera placement and camera-ray headglitching tradeoffs.
27. [Varidata — How AI Anti-Cheat Systems Detect Aimbots in Modern Gaming](https://www.varidata.com/blog-en/how-ai-anti-cheat-systems-detect-aimbots-in-modern-gaming/) — Overview of server-side delta view-angle heuristics, linear trajectory flags, and rotation delta monitoring.
28. [arXiv:2607.04336 — Behavioral Anti-Cheat Telemetry & Sequence Modeling](https://arxiv.org/abs/2607.04336) — Research on `128`-tick time-series aim telemetry (velocity, acceleration, target offset) and `< 1%` false-positive sequential classifiers.
29. [Unity Documentation — NetworkTime and Ticks (Netcode for GameObjects 2.4)](https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.4/manual/advanced-topics/networktime-ticks.html) — Reference for `NetworkTickSystem`, `LocalTime`, `ServerTime`, and why time properties must not be queried inside `FixedUpdate`.
30. [Unity Documentation — Dealing with Latency (Netcode for GameObjects 2.4)](https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.4/manual/learn/dealing-with-latency.html) — Official NGO guidance on latency mitigation, prediction gaps, and tick-driven replication.
31. [Unity Discussions — Understanding Lag Compensation](https://discussions.unity.com/t/understanding-lag-compensation/836983) — Practical Unity guidance on collider history buffers and capping lag-compensation rollback (`~100–200 ms`).
32. [Unity Documentation — PhysicsScene.Raycast (Unity 6000.0)](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/PhysicsScene.Raycast.html) — Scripting API for querying isolated `PhysicsScene` spaces in multi-scene server architectures.
33. [Unity Documentation — Physics.SyncTransforms (Unity 6000.7)](https://docs.unity.com/en-us/engine/6000.7/script-reference/unityengine/physics/synctransforms) — API documentation for flushing manual `Transform` rewinds into PhysX before `Raycast` queries.

# Melee Combat Design & Networked Melee

Melee combat in a first-person, open-world, hybrid-combat MMORPG must simultaneously satisfy three competing demands: the split-second responsiveness of a competitive slasher, the tactile weight and readability of a third-person action RPG, and the deterministic fairness of a server-authoritative multiplayer shooter. Achieving that balance requires moving away from single-frame crosshair raycasts and global time-dilation hacks toward swept multi-frame collision arcs, strictly partitioned frame-data state machines, explicit defensive rock-paper-scissors triangles, per-rig local hitstop decoupled from network simulation ticks, and bounded server-side hurtbox rewind. This research report synthesizes GDC postmortems, frame-data breakdowns, and multiplayer engineering patterns across *Naraka: Bladepoint*, *Sekiro: Shadows Die Twice*, *For Honor*, *Chivalry 2*, *Mordhau*, *Dark Souls* / *Elden Ring*, *God of War*, *Devil May Cry 5*, *Monster Hunter: World*, *Vermintide* / *Darktide*, and *Destiny* / *Doom Eternal*, translating them into concrete implementation guidance for Unity `6000.6.7f1`, URP `17.6.0`, and Netcode for GameObjects `2.14.0` in **ZendaUnity**.

---

## Key Takeaways

- **Never rely on single-frame crosshair raycasts or raw `OnTriggerEnter` blade colliders for melee:** Fast swings tunnel between ticks, and point rays turn wide slashes into awkward pixel-hunting; instead, sweep multi-point capsules or angular arcs along the weapon's previous-to-current frame trajectory (*Chivalry 2* / *Mordhau* / *Vermintide* pattern) [13][16][17].
- **Exclude the attacker's full root hierarchy and deduplicate hits per swing:** In multi-mesh `.glb` rigs with nested hurtboxes, always filter `hit.collider.transform.root != transform.root`, resolve `IDamageable` via `GetComponentInParent<IDamageable>()`, and track a `HashSet<ulong>` of already-struck targets per swing ID so one active window cannot multi-hit the same target.
- **Partition every attack into explicit Startup, Active, and Recovery phases in milliseconds:** Treat `60 Hz` fixed ticks (`16.67 ms`/frame) or accumulated elapsed seconds as the canonical clock so frame windows stay identical across `30 FPS`, `60 FPS`, and `144 FPS` clients [12][18][25].
- **Use asymmetrical, local-only hitstop in multiplayer:** Global `Time.timeScale` freezes break server tick alignment and punish bystanders; freeze only the attacker's viewmodel/animator, target hit-reaction, and slash trail (`45–125 ms` scaled by attack weight) while letting world simulation ticks advance uninterrupted [1][10][11][13].
- **Pair a tight input buffer (`100–150 ms`, rule of thumb) with late-recovery cancel windows:** Queuing attacks, dodges, and parries during the final frames of an action eliminates dropped inputs without encouraging mindless button mashing [7][31].
- **Anchor melee mind-games on an explicit Rock-Paper-Scissors triangle:** Following *Naraka: Bladepoint*, Light Attacks interrupt Parry startups, armored Blue Focus Strikes power through Light Attacks (`30%` DR + Super Armor), and timed Parries disarm/counter Focus Strikes—forcing reads rather than spam [20][21][23].
- **Punish parry-spam with shrinking active windows rather than huge startup lag:** *Sekiro* grants a generous `12-frame` (`200 ms`) deflect window on clean presses but shrinks it down to `4 frames` (`~66 ms`) or `0 frames` on rapid mashing, resetting only after `30 frames` (`500 ms`) of restraint or a clean deflect [24][25].
- **Separate Player Poise/Hyper-Armor from Enemy Stance/Posture Meters:** Giving World Bosses an invisible Stance HP pool (with decay after idle periods) prevents heavy strikes from trivially stunlocking multi-phase bosses while still rewarding sustained aggression with dramatic Riposte windows [26][27].
- **Solve first-person melee tunnel vision with wide viewmodel arcs, generous FOV (`90–105°` horizontal), and AI attacker token budgets:** In first-person views, players cannot see flanking wind-ups; limit simultaneous melee attackers via token slots and rely on directional audio/off-screen indicators [1][9][13].
- **Design multi-phase bosses around positional geometry, not just HP scaling:** Trigger aerial/enraged transitions at clear HP thresholds (`~50%`), deploy rear-arc punishment skills (`TailWhip`), and vary wind-up delays (`450–1000 ms`, rule of thumb) to catch panic-dodging [8][29][30].
- **Cap melee server-side hurtbox rewind at `200–300 ms` and call `Physics.SyncTransforms()`:** Circular ring buffers on the server enable WYSIWYG melee registration without letting extreme-latency clients pull defenders back out of cover [33][34][35][36].
- **Give melee and firearms distinct tactical roles plus fast transitions:** Melee wins close-quarters through lunge gap-closers, ADS/reload flinch interruption, and conditional projectile deflection, while firearms dominate open sightlines and punish committed gap-closers [14][22][23].

---

## 1. Hit Detection Architectures

### Principles
Melee hit detection must reconcile visual weapon motion with discrete physics ticks. Unlike hitscan firearms—which resolve along a single infinite-velocity ray on the firing tick—melee weapons sweep an arc through 3D space over `100–450 ms` [16][18]. If collision is tested at only a single instant (e.g., button release) or with a naive trigger collider attached to an animated blade mesh, fast swings skip straight through thin character capsules (*tunneling*) [16] or feel disconnected from the visible slash ribbon [13]. Reliable melee hit detection therefore models the attack as a **continuous swept volume** evaluated across every fixed tick of the active phase [13][16].

### Concrete Techniques & Numbers
1. **Multi-Point Swept Blade Traces ("Mordhau / Chivalry Method"):**
   - Place `3 to 8` socket points linearly along the blade from crossguard to tip [16].
   - Every fixed tick during the **Active (Release)** phase, cast a segment or `SphereCast` / `CapsuleCast` from each socket's `previousTickWorldPos` to `currentTickWorldPos` [16].
   - This converts discrete ticks into continuous swept ribbons that detect intersections regardless of framerate or rapid mouse dragging [16][17].
2. **Volume Sweep Arcs / Fan-Shaped Sweeps ("Vermintide / Darktide Method"):**
   - First-person PvE slashers approximate the weapon arc using a sequence of oriented `OverlapBox` / `CapsuleCast` slices or multi-ray fans swept across the camera's horizontal/vertical swing plane [13].
   - Combine the volume sweep with **cleave / mass budgets** (rule of thumb: light katana hits `1–3` unarmored targets before stopping; heavy greatsword/focus strike cleaves `4–6+` or bounces off heavy armor with a distinct clang) [13].
3. **Animation-Driven Hitboxes vs. Camera-Anchored Sweeps:**
   - *Third-person / Boss AI:* Attach capsule hitboxes directly to skeletal bones (`mouthSocket`, `clawLeftSocket`, `clawRightSocket`, `tailTipSocket`) and enable swept segment checks strictly during the clip's `[activeStart, activeEnd]` normalized window [8][12].
   - *First-person player viewmodels:* Viewmodels are rendered near the camera's near-clip plane with skewed scale/FOV; driving world collision directly off the tiny viewmodel mesh creates miniature hitboxes. Instead, project the swept arc from the **player's eye/chest pivot** in world space using `WeaponDefinitionSO` arc angle, `effectiveRange`, and `meleeHitRadius`, while keeping the viewmodel slash ribbon visually synchronized [9][13].
4. **Environment Clash & Multi-Mesh Root Exclusion:**
   - Always test `WORLD_STATIC` (layer `0`) alongside `CHARACTER_HURTBOX` (layer `3`)—or cast a blocking LOS ray from eye/shoulder to contact point—so blades cannot hit targets cleanly through solid stone pillars [16][35].
   - For multi-mesh `.glb` characters with child colliders, exclude self-hits via `hit.collider.transform.root != attackerRoot`, resolve damageable targets via `hit.collider.GetComponentInParent<IDamageable>()`, and record struck `NetworkObjectId`s in a per-swing `HashSet` so a `150–250 ms` active sweep applies damage at most once per target.

| Architecture | Accuracy vs. Visuals | Tunneling Risk | Networking Cost | Best Fit |
|---|---|---|---|---|
| **Single-frame Camera `SphereCast`** | Low (crosshair pixel-hunt) | High on fast movement | Very Low | Prototype / basic punch |
| **Static Blade `OnTriggerEnter`** | Medium | Very High at `<=60 Hz` | High (PhysX rig sync) | Avoid for fast weapons [16] |
| **Multi-point Swept Blade Segments** | Very High (`3–8` sockets) | Near Zero | Medium (`3–8` casts/tick) | PvP duelers, third-person bosses [16] |
| **Camera-Origin Swept Capsule / Arc** | High (matches wide FPS swing) | Very Low | Low (`1–3` casts/tick) | First-person hybrid MMORPGs [13] |

### Real-Game Examples
- ***Mordhau* & *Chivalry 2*:** Embed multiple trace sockets along the physical weapon mesh and trace previous-to-current positions each frame during Release, enabling world-geometry clangs and real-time camera drags/accels [16][17][18].
- ***Warhammer: Vermintide 2* & *Darktide*:** Decouple crosshair point-aim from wide swept melee arcs with explicit cleave mass limits, letting players hit enemies on the edges of their screen without pixel-accurate aiming [13][14].
- ***Super Smash Bros.*:** Masahiro Sakurai emphasizes that hitboxes cannot simply be auto-generated from meshes; designers and animators hand-author overlapping spheres tied to specific active frames and limb extensions [12].

### Common Pitfalls & Anti-Patterns
- **Point-and-Click Crosshair Rays:** Requiring the center pixel of the screen to touch an enemy's chest makes first-person melee feel like a short-range gun rather than a sweeping blade [13].
- **Auto-Triggering Multi-Hits on Multi-Collider Rigs:** Failing to deduplicate by root `IDamageable` / `NetworkObjectId` causes a single slash across a boss's head, neck, and torso colliders to deal `3x` damage in one frame.
- **Unbounded Overlap Boxes Behind the Attacker:** Centering a `Physics.OverlapBox` on the player hits enemies standing completely behind the camera. Always filter hit candidates with a forward hemisphere / cone dot-product check (`Vector3.Dot(toTargetDir, aimForward) >= cos(halfArc)`).
- **Skipping Capsule/Sphere Sub-Stepping on Wide Swings:** Sweeping `120°` horizontally across `3 ticks` (`50 ms` per tick if a client hitches, or `16.67 ms` at `60 Hz`) with a single `0°` center ray skips slim targets on the left/right edges of the slash; sub-step `2–3` angular rays per tick across `[yawPrev, yawCurr]` so no blind wedge exists inside the swing arc [13][16].

---

## 2. Frame Data Anatomy & Telegraphing

### Principles
Every melee action—attack, dodge, or parry—is a contract between player intent and opponent counterplay. Dividing actions into **Startup (Anticipation/Windup)**, **Active (Release/Hitbox)**, and **Recovery (Follow-Through)** phases establishes when an input can be read, when it threatens space, and when it can be punished [3][12][18]. In modern framerate-independent engines, designers author these phases in **milliseconds (`ms`)** or **fixed simulation ticks** (`16.67 ms` at `60 Hz`), never raw `Update()` frame counts [12][18][25].

### Concrete Techniques & Numbers
1. **The Three-Phase Timeline:**
   - **Startup / Windup:** From button press (or AI decision) until the hitbox activates. Visual silhouettes must exaggerate pose and weapon pull-back so opponents can classify fast vs. heavy strikes [3][12].
     - *Fast Light Attack:* `200–350 ms` (rule of thumb for snappy PvE action; *For Honor* neutral lights sit at `500 ms` to remain reactable in competitive PvP [5], while *Mordhau* fast strikes like the Warhammer wind up around `~475 ms` [19]).
     - *Heavy / Blue Focus Attack:* `600–1000 ms` (*For Honor* opener heavies run `700–1000 ms` [5]; *Naraka*-style Focus strikes charge across `~650 ms` for Level 1).
   - **Active / Release:** Frames where swept collision is live (`50–150 ms` for snappy RPG slashes, rule of thumb; `400–600 ms` in *Chivalry 2* / *Mordhau* where swing manipulation drags the blade across time [17][18]).
   - **Recovery / Follow-Through:** Post-active cooldown returning to neutral (`200–450 ms`, rule of thumb). Whiffs enforce full recovery to make spacing matter, while hits or combo chains truncate recovery into the next windup [12][18].

```text
Time (ms)   0         250       350             600        800
            |----Startup----|----Active----|------Recovery------|
Player/AI:  [ Wind-up Pose  ][ Hitbox Live ][  Follow-Through  ]
Parry Win:         [===Last 200ms (For Honor model)===]
Feint Win:  [==Early Startup==]X (closed before parry window)
Cancel Win:                                    [==Dodge/Combo==]
```

   | Attack Archetype | Startup (`ms`) | Active (`ms`) | Recovery (`ms`) | Hit / Combo Link (`ms`) | Source / Basis |
   |---|---|---|---|---|---|
   | **Katana Light 1–2** | `160–220` | `100–120` | `220–280` | Late Active -> `120 ms` Recovery | Rule of thumb (FPS action) |
   | **Katana Blue Focus** | `650` charge + `150` release | `140–180` | `350–420` | Dodge/Crouch cancel anytime pre-release | *Naraka* / *ZendaUnity* [20] |
   | ***For Honor* Neutral Light** | `500` (Parry last `200`) | `100` | `~600` (chainable) | Chain light/heavy | *For Honor* Info Hub [5] |
   | ***For Honor* Opener Heavy** | `700–1000` (Feint `<=400` pre-hit) | `100` | `~700–800` | Chain / Feint-to-GB | *For Honor* Info Hub [5] |
   | ***Chivalry 2* / *Mordhau* Swing** | `~350–600+` (`475` Warhammer) | `400–600` | `400–600` (whiff) | Riposte skips Windup; Combo skips Recovery | Polehammer / Mordhau [18][19] |

2. **Human Reaction Budget & Unreactable vs. Reactable Thresholds:**
   - Simple human visual reaction time averages `150–200 ms`, and choice reaction (distinguishing left/right or light/heavy) adds processing overhead plus display/network latency (`~50–100 ms`) [25][31].
   - Therefore, any attack meant to be **reactively parried on sight** needs at least `350–500 ms` of clear visual/audio telegraph before impact (*For Honor* `500 ms` lights; *Sekiro* `200 ms` deflect window paired with readable boss wind-ups) [5][24][25]. Attacks under `300 ms` total startup are functionally **read/prediction checks**, not reaction checks (rule of thumb).
3. **Asymmetric / Dynamic Telegraphing:**
   - **Feint Cutoffs:** In *For Honor*, heavy attacks can only be feinted up to `400 ms` before impact—closing well before the final `200 ms` parry window opens—so defenders who attempt to parry a feint get caught in their own heavy startup [5].
   - **Delayed Release ("Hang-Time"):** *Elden Ring* bosses hold raised limbs briefly before snapping down, punishing players who dodge on startup frame 1 instead of watching the weight transfer into release [29][30].

### Real-Game Examples
- ***For Honor*:** Standardizes lights at `500 ms`, heavies at `700–1000 ms`, and anchors the parry window strictly to the **last `200 ms`** (`300 ms` to `100 ms` before impact) regardless of how long the wind-up lasts [5].
- ***Chivalry 2* & *Mordhau*:** Expose millisecond-accurate Windup, Release, and Recovery tables (e.g., on Polehammer.net), where Ripostes skip Windup entirely and Hits override Recovery into fast Combo transitions [18][19].
- ***Masahiro Sakurai on Creating Games*:** Highlights "follow-through" frames as the primary carrier of physical weight—removing recovery turns powerful strikes into weightless, unpunishable spam [12].

### Common Pitfalls & Anti-Patterns
- **Tying Hitbox Timing to Variable Framerates:** Driving frame counters in `Update()` causes `120 FPS` clients to swing twice as fast as `60 FPS` clients. Always accumulate elapsed seconds or fixed ticks [18][25].
- **Identical Wind-Up Silhouettes for Fast & Heavy Hits:** If a `300 ms` light poke and an `850 ms` unblockable cleave share the first `200 ms` of pose, defenders cannot make informed reads [3][12].
- **Zero Recovery on Whiff:** Letting players instantly block or parry on frame 1 after missing a heavy attack destroys neutral spacing and creates stalemate turtling.

---

## 3. Hitstop, Camera Impulse, Weapon Trails & Audiovisual Crunch

### Principles
Digital melee hits pass effortlessly through air unless the presentation layer manufactures **perceived physical resistance** [1][10]. Hitstop (hit-freeze / hitlag), procedural camera trauma, HDR slash trails, and layered transient audio form a synchronized sensory triad [7][11]. As *Devil May Cry 5* and *Monster Hunter* demonstrate, hitstop acts as **rhythmic punctuation**: too frequent on fast combos makes combat feel stuttery, while reserving deep freezes for heavy finishers and parry counters creates unforgettable kinetic contrast [7].

### Concrete Techniques & Numbers
1. **Hitstop / Hit-Freeze Scaling:**
   - *Light Combo Hits:* `0–45 ms` (`0–3 frames` at 60 FPS)—short enough to preserve combo flow (*Devil May Cry* style) while subtly registering contact [7][10].
   - *Heavy / Focus Strikes:* `80–110 ms` (`5–7 frames` at 60 FPS)—long enough for the brain to register armor resistance and flesh impact (*Monster Hunter* Great Sword / *God of War* Axe) [1][7][10].
   - *Parry / Counterstrikes:* `110–150 ms` (`7–9 frames` at 60 FPS)—maximizes dramatic framing on high-stakes defensive reversals (rule of thumb, matching ZendaUnity's `125 ms` `parryCounterHitStopSec`).
   - **Micro-Vibration During Freeze:** Per Sakurai's Famitsu breakdown, oscillating the frozen attacker/target mesh by a few millimeters (`0.005–0.015 m` jitter, rule of thumb) during hitstop prevents the freeze from looking like a framerate hitch [10][11].

   | Event Weight | Hitstop (`ms`) | Target Time Scale (1P) / Local Freeze | Trauma Spike | Audio & Trail Accent |
   |---|---|---|---|---|
   | **Light Combo (1–2)** | `35–45` | Local viewmodel/rig pause [11] | `0.25–0.35` | Crisp slash transient + amber HDR ribbon |
   | **Combo Finisher / Heavy** | `65–85` | Local pause + `0.006 m` jitter [10] | `0.45–0.55` | Deeper body thud + crimson ribbon |
   | **Blue Focus Strike** | `85–110` | Local pause + `0.010 m` jitter [10] | `0.65–0.75` | Heavy sub-bass crunch + electric blue ribbon |
   | **Parry Counterstrike** | `110–150` | Local pause + `-3°` FOV snap [10] | `0.85–0.95` | Resonant steel ring + gold ward + vignette |
2. **Trauma-Based Camera Impulse:**
   - Drive shake via squared trauma (`shake = trauma^2`) with directional pitch/yaw kicks aligned to the slash vector rather than pure random noise, paired with subtle FOV punch (`-2° to -4°` snap on parry/focus impact, rule of thumb) [1][13].
   - Provide an accessibility toggle (`Reduce Camera Motion` / `Reduce Flashing`) that clamps camera roll to `0°` and caps full-screen luminance pulses (`minFlashIntervalSec >= 0.34 s`) to satisfy WCAG photosensitive safety guidelines.
3. **Weapon Trails & Contact VFX:**
   - Drive HDR slash ribbons directly off weapon tip/base sockets across the Active window, color-coded by mechanic state (amber/orange for Light, crimson for Finisher, electric blue for Focus Strike, gold for Parry Ward) so allies and enemies read threat priority instantaneously [20].
   - Spawn directional sparks on armor/parry and impact bursts strictly at the swept contact `hit.point` aligned with `hit.normal` [13].
4. **Layered Audiovisual Crunch:**
   - Layer three distinct audio components per hit: (a) **whoosh** during Startup/Release, (b) **transient crack/clang** at `t = 0` of contact (varied by target material: flesh vs. chitin/armor vs. steel parry), and (c) **sub-bass thud** decaying across the hitstop duration [7][13]. Add `±5–7%` pitch jitter on rapid multi-hits to prevent ear fatigue.

### Real-Game Examples
- ***God of War (2018)*:** Mihir Sheth (GDC 2019) explained that under an intimate over-the-shoulder camera, light Leviathan Axe hits use minimal hitstop for flow while heavy executioners scale freeze frames, rumble, and directional camera shake together [1][2].
- ***Monster Hunter: World* vs. *Devil May Cry 5*:** Capcom contrasts heavy hitstop on *Monster Hunter* weak-zone hits (selling monster density) against near-zero hitstop on *DMC5* light sword combos, saving big freezes for Sin Devil Trigger or charged gauntlet finishers [7].
- ***Super Smash Bros.*:** Scales hitstop dynamically with damage dealt and sweetspots (e.g., Marth's sword tip), adding subtle hit-vibration so the freeze reads as impact energy rather than lag [10][11].

### Common Pitfalls & Anti-Patterns
- **Mutating Global `Time.timeScale` in Multiplayer:** Using `Time.timeScale = 0.05f` freezes physics ticks, breaks network clock sync, and makes nearby teammates feel like the server lagged [13]. Always freeze only local animators/viewmodels/trails in networked modes.
- **Stacking Uncapped Hitstop Coroutines:** Landing a cleave hit on 5 enemies simultaneously and launching 5 overlapping hitstop timers locks the player in slow-motion for half a second. Gate hitstop with a `hitStopId` / `Mathf.Max(endTime, ...)` and apply it once per swing tick.
- **Hitstop Without Audio Sync:** Freezing the animation while the sword whoosh finishes playing early breaks the illusion of sudden resistance [7].

---

## 4. Input Buffering, Combo Chains & Cancel Windows

### Principles
Action combat feels unresponsive when inputs pressed slightly before an animation ends are silently dropped, yet feels sloppy when buffered inputs fire seconds later after the tactical situation has changed [7][31]. A **bounded input buffer** paired with **explicit cancel windows** bridges human timing variance (`±50–120 ms`) and deterministic machine state transitions, letting designers tune exactly how "committed" (Soulslike) versus "freeform" (DMC/Naraka) the combat feels [7][31][32].

### Concrete Techniques & Numbers
1. **Bounded Fixed-Tick Input Buffer:**
   - Store only the **most recent** pending action (`Attack`, `FocusHold`, `Dodge`, `Parry`, `WeaponSwap`) with an expiration timestamp (`bufferDuration = 100–150 ms`, or `6–9 ticks` at `60 Hz`, rule of thumb) [31].
   - Clear or overwrite stale buffered actions immediately if the player presses a higher-priority defensive input (`Dodge` or `Parry` overwrites a buffered `LightAttack`), and wipe the buffer when hit-stunned or staggered [31].
2. **Combo Chain Windows:**
   - Split combo progression into **Link Window** (during late Active / early Recovery, where pressing LMB queues `Light2` or `Light3` seamlessly without returning to Idle) and **Combo Reset Timeout** (`~800–1200 ms` after recovery before `_comboStep` resets to `0`).
   - *Naraka: Bladepoint* Pattern: Light 1 -> Light 2 -> **Auto-Focus Finisher** (3rd hit automatically becomes a parriable Blue Focus strike, giving opponents a predictable parry cue unless the attacker cancels or swaps weapon) [20][21].
3. **Cancel Hierarchy & Cancel Windows:**
   - **Focus-Charge Cancel:** Holding LMB to charge a Blue Focus strike must be cancelable at **any time prior to release** via Dodge (`Q`) or Crouch/Jump, enabling bait mind-games against panic parries [20][21].
   - **Attack-to-Dodge / Attack-to-Parry Cancels:** Allow `Dodge` or `Parry` to interrupt late Recovery frames (e.g., last `40%` of recovery, rule of thumb) or early Windup (`feint window`), but **forbid canceling Active frames** once the hitbox is live [5][18][31].
   - **Block/Parry Cancel (*Vermintide* / *Darktide*):** Allowing recovery frames to be canceled into a Block/Parry (`block-canceling`) makes first-person melee feel razor-sharp against sudden flanking threats [13][15].

   | Current State | Combo Light | Blue Focus | Dodge (`Q`) | Parry (`RMB`/`F`) | Quick-Swap (`1/2/3`) |
   |---|---|---|---|---|---|
   | **Startup (Early `0–40%`)** | Buffer | — | Feint-Cancel (Focus/Heavy) | Feint-Cancel | Blocked |
   | **Active (Hitbox Live)** | Buffer | Buffer | Blocked (commit) | Blocked (commit) | Blocked |
   | **Recovery (Early `0–60%`)** | Buffer | Buffer | Buffer | Parry-Cancel (*Darktide* style) | Buffer |
   | **Recovery (Late `60–100%`)** | Immediate Link | Immediate Link | Immediate Cancel | Immediate Cancel | Immediate Cancel |
   | **Focus Charging (Pre-Release)** | — | Hold | Immediate Bait-Cancel | Immediate Cancel | Immediate Cancel [21] |

### Real-Game Examples
- ***Devil May Cry 5*:** Hideaki Itsuno's team combines generous input queues across melee/gun transitions with Jump Canceling out of aerial recovery frames, enabling uninterrupted airborne combo flow [6][7].
- ***Dark Souls* / *Elden Ring*:** Intentionally disallow attack-to-dodge cancels during windup and active frames—forcing full animation commitment—while using a large input buffer so queued rolls fire on the very first recovery exit frame [31][32].
- ***Naraka: Bladepoint*:** Allows players to hold Blue Focus charges and dodge-cancel, crouch-cancel, or weapon-swap mid-charge to bait out enemy parries before punishing recovery [20][21].

### Common Pitfalls & Anti-Patterns
- **Unbounded ("Forever") Input Queues:** Remembering a dodge pressed `400 ms` into a heavy swing causes the player to involuntarily dodge off a cliff half a second later after eating a hit [31]. Always cap buffer TTL at `<= 150 ms` and flush on stagger/damage.
- **Zero-Buffer Hard Lockouts:** Ignoring inputs pressed 1–2 frames before `_nextActionTime` makes high-APS melee feel broken and unresponsive ("dropped inputs") [31].
- **Unrestricted Active-Frame Cancels:** Letting players parry out of active attack frames removes all risk from swinging blindly.

---

## 5. Parry, Block, Dodge i-Frames & Combat Triangles

### Principles
Without defensive counterplay, melee collapses into a DPS race where the fastest weapon wins. Across the genre's benchmarks, defensive mechanics serve two distinct philosophies: **spatial evasion** (dodge i-frames, spacing) and **active confrontation** (block, parry/deflect, clash) [32]. When combined into a **Rock-Paper-Scissors (RPS) triangle**—as in *Naraka: Bladepoint*—every offensive commitment carries a clear counter and every defensive button carries a clear risk [20][23].

### Concrete Techniques & Numbers
1. **The *Naraka*-Style Hybrid RPS Triangle:**
   ```text
              [ Light Attack ]
               /            \
      beats   /              \  loses to
     (interrupts)             (armored)
             v                \
        [ Parry ] <------- [ Blue Focus Strike ]
                   beats (Counterstrike disarm/stagger)
   ```
   - **Light Attacks beat Parry:** Fast startups interrupt parry poses and deal full damage through mistimed parries [20][23].
   - **Blue Focus Strikes beat Light Attacks:** Charging/releasing Focus grants **Super Armor** (uninterruptible by light hits) plus `~30%` damage reduction (*Naraka* standard) [20], trading favorably against button-mashers.
   - **Parry beats Blue Focus Strikes:** Landing a parry during an opponent's Blue Focus release triggers a **Counterstrike** (`2.5 s` stagger, disarm/knockdown, and massive counter damage) [20][21][23].
   - **Dodge / Spacing beats Unblockables & Whiffed Commitments:** Dodging grants brief invulnerability (`i-frames`) to slip horizontal arcs or reposition behind the attacker's back.
2. **Parry & Block Timing Benchmarks Across Genres:**

| Game | Defense Type | Startup | Active Window | Penalty / Anti-Spam Rule |
|---|---|---|---|---|
| ***Sekiro*** [24][25] | Deflect (L1 tap) | `0 ms` (Frame 1) | `200 ms` (`12 frames` @ 60fps) -> Guards on `13–36+` | Rapid re-taps shrink window to `66 ms` (`4f`) or `0f`; resets after `500 ms` (`30f`) idle or clean deflect |
| ***For Honor*** [5] | Directional Parry | `0 ms` (Heavy input) | Fixed `200 ms` (`300–100 ms` before impact) | Must match 1 of 3 guard directions; baitable via feints before `400 ms` |
| ***Mordhau*** [19] | Extended Parry Box | `0 ms` (Frame 1) | `325 ms` (weapon), `375 ms` (round shield), `425 ms` (kite shield) | Drains stamina on block; prolonged whiff recovery if baited |
| ***Dark Souls 3 / Elden Ring*** [28] | Dodge Roll i-frames | `0 ms` (Frame 1) | `~433 ms` (`26 frames` @ 60fps; `13f` @ 30fps logic) | Vulnerable during `~27` recovery frames out of `53f`; punished by delayed boss swings |
| ***Naraka: Bladepoint*** [20][21] | Counterstrike Parry | Brief flash startup | `~250–350 ms` (rule of thumb) | Loses cleanly to Light attacks; only beats Blue Focus / Gold-exempt rules |

3. **Anti-Spam Diminishing Returns:**
   - Adopting *Sekiro*'s diminishing deflect rule prevents players from macro-tapping Parry (`RMB`/`F`): track `lastParryPressTime`; if pressed again within `500 ms` without landing a counter, halve the active parry window (e.g., `350 ms -> 175 ms -> 80 ms`) and only reset on a successful Counterstrike or `500 ms` cooldown [24][25].

### Real-Game Examples
- ***Sekiro: Shadows Die Twice*:** Treats L1 frames `1–12` (`200 ms`) as Deflect (zero HP damage, zero posture break even when posture bar is full) and frames `13–36+` as Block (safe HP, heavy posture damage) [24][25].
- ***Naraka: Bladepoint*:** Introduces **Purple/Gold Focus** tiers on special skills that cannot be conventionally parried, giving bosses or ultimate transformations an unambiguous override layer [20].
- ***God of War (2018)*:** Pairs directional shield parries (yellow-ring parriable vs. red-ring unblockable attacks) so the player immediately knows whether to stand ground or dodge-roll [1][2].

### Common Pitfalls & Anti-Patterns
- **Parry That Beats Everything:** If a single `350 ms` parry counters Light attacks, Focus strikes, *and* projectiles with zero vulnerability to Light spam, optimal play devolves into passive staring contests [20].
- **Unreadable Parry Colors:** Failing to distinguish parriable Focus/heavy attacks (Blue/Gold glint) from unparriable grabs/AoEs (Red glint) makes defensive mistakes feel unfair.
- **Zero-Cooldown Instant Dodges:** Giving dodge dashes generous i-frames (`> 300 ms`) with tiny cooldowns (`< 0.5 s`) invalidates positioning and melee spacing.

---

## 6. Stamina, Poise, Hyper-Armor, Posture & Riposte Rewards

### Principles
Health bars alone turn melee combat into mindless attrition. **Secondary combat resources**—Stamina (action economy), Poise/Hyper-Armor (interruption resistance), and Posture/Stance (cumulative stagger)—create dramatic momentum swings, reward aggressive pressure even when HP barely moves, and define clear roles for fast light weapons versus slow heavy weapons [24][26][27].

### Concrete Techniques & Numbers
1. **Stamina vs. Posture Philosophy:**
   - *Stamina Management (Dark Souls / Mordhau):* Attacking, blocking, and dodging spend stamina; running out prevents swings or causes a guard-break stagger. Best for slower, tactical stamina rationing [19][32].
   - *Posture / Stance Breaking (Sekiro / Elden Ring):* Aggressive attacks and clean deflects fill an enemy's **Posture/Stance meter** [24][27]. In *Sekiro*, enemy posture regeneration slows dramatically as Vitality drops below `50%`, tying chip damage directly to posture breaks [24]. In *Elden Ring*, bosses hold an invisible Stance HP pool where charged heavies and jump attacks deal heavy stance damage (`~15–40+` per hit), decaying only if the boss takes no hits for several seconds [27].
2. **Player Poise & Active Hyper-Armor:**
   - Separate **Passive Poise** (shrugging off stray light pokes at thresholds like *Elden Ring*'s `51` / `101` PvE Poise breakpoints) from **Active Hyper-Armor** (only active during specific startup/release frames of heavy attacks and Blue Focus charges) [26].
   - Never grant instant frame-1 hyper-armor on neutral attacks without a charge cue; delay hyper-armor activation by `100–200 ms` (rule of thumb) or tie it visibly to the Blue Focus glow so fast interrupts remain viable early in startup [20][26].
3. **Riposte & Counterstrike Payoffs:**
   - Breaking an enemy's posture or landing a Counterstrike parry opens a `2.0–2.5 s` stagger window (`Riposte State`) [20][27].
   - Reward the defender with: (a) guaranteed critical multiplier (`2.0x–3.0x` base damage or weapon disarm), (b) temporary invulnerability frames during an optional scripted finisher animation (critical in group fights), and (c) bonus resource refund (stamina refill or Transformation Card charge).

### Real-Game Examples
- ***Sekiro*:** Ties posture recovery rate to missing Vitality—forcing players to deal HP damage before posture bars stick on high-health bosses—while guaranteeing zero posture break on perfect deflects even at `100%` posture [24].
- ***Dark Souls 3* & *Elden Ring*:** *Elden Ring* layers passive armor poise (`51`/`61`/`101`) underneath weapon-class hyper-armor multipliers and boss Stance HP pools that open critical Riposte windows upon depletion [26][27].
- ***Naraka: Bladepoint*:** Grants `30%` damage reduction and stagger immunity ("Blue Focus armor") while charging/releasing Focus strikes, balanced strictly by vulnerability to Parry Counterstrikes [20].

### Common Pitfalls & Anti-Patterns
- **Stunlocking World Bosses With Single Heavy Hits:** Applying a flat `1.1 s` hard stagger on every charged Focus hit trivializes boss encounters in co-op MMO parties (4 players chain-stagger a dragon endlessly). Require depleting a **Boss Stance Meter** (with diminishing returns or cooldown immunity after each break) instead [27].
- **Hidden Posture Decay That Resets Too Fast:** If boss stance resets after `2 seconds` without hits, ranged/hit-and-run phases (like an aerial dragon cycle) wipe all melee progress. Pause or slow stance decay during unattackable aerial transitions.

---

## 7. Lock-On vs. Free-Aim & First-Person vs. Third-Person Readability

### Principles
First-person melee trades third-person spatial omniscience for visceral immersion [13]. Without a rear-view camera showing a character's silhouette against surrounding threats, players suffer from severe **tunnel vision**, misjudge weapon reach, and get blind-sided by off-screen enemies [1][9]. Solving this requires deliberate FOV management, camera-decoupled viewmodel arcs, peripheral threat UI, and AI attack-slot coordination [9][13].

### Concrete Techniques & Numbers
1. **Free-Aim vs. Soft Aim-Assist (No Hard Camera Lock in FPS):**
   - *Hard Lock-On* (snapping camera pitch/yaw to a boss center as in *Dark Souls* / *Sekiro*) causes severe motion sickness and ruins rapid target-switching or firearm aiming in first-person shooters.
   - Use **Free-Aim + Subtle Melee Magnetism / Soft Lunge** instead: when initiating a swing within `[effectiveRange, effectiveRange + 1.2 m]` (rule of thumb) toward a target inside a `±25°` forward cone, apply a gentle horizontal dash impulse (`lunge`) without hijacking the player's mouse look [13].
2. **FOV & First-Person Viewmodel Architecture:**
   - Target a generous default FOV (`75°–90°` vertical / `95°–105°` horizontal, rule of thumb) so flanking monsters stay visible at screen edges [13]. Keep ADS zoom (`55°`) strictly scoped to firearms, snapping smoothly back on melee swap.
   - Offset the melee viewmodel slightly right/down (`hipLocalPosition`) and sweep it across `60–75%` of screen width during slashes so the visual blade path confirms hit coverage [13].
   - Decouple the **view-space arms/weapon** from the **world-space collision capsule** (the "Two-Body System") so local camera shake/sway never shifts authoritative hurtboxes [9].
3. **Peripheral Awareness & AI Token Budgets:**
   - Implement an **AI Attacker Token System** (typically `1–2` active melee attack tokens per player in PvE swarms, rule of thumb) so pack monsters like Direwolves circle and snarl while waiting their turn rather than hitting the player's back simultaneously [9].
   - Surface directional **off-screen threat arrows** (flashing yellow during enemy wind-up, red at impact) plus distinct directional audio cues (`3D spatialized whooshes/growls`) before off-screen strikes land [1][9].

### Real-Game Examples
- ***God of War (2018)*:** Moving to a tight over-the-shoulder camera forced Santa Monica Studio to invent color-coded radial threat indicators around Kratos and Atreus vocal callouts ("Behind you!") to compensate for lost peripheral vision [1][2].
- ***Vermintide 2* & *Darktide*:** Maintain pure mouse free-aim, generous FOV, sweeping screen-wide viewmodel arcs, and unmistakable backstab "whoosh" audio stingers `~300–400 ms` (rule of thumb) before an off-screen enemy lands a hit [13][14].
- **GDC First-Person Melee Talks:** Highlight the Two-Body setup (independent 1P arms vs. 3P body) and AI attack-slot tokens as foundational prerequisites for readable 1P melee [9].

### Common Pitfalls & Anti-Patterns
- **Rendering the Player's Own Body Capsule Over the Camera:** Leaving root `MeshRenderer` enabled or placing shoulder armor inside the near clip plane blocks viewmodel readability.
- **Hard Camera Lock-On in Hybrid FPS/Melee:** Snapping the camera away from mouse control disorients FPS players trying to weave quick gunshots or track aerial bosses.
- **Silent Flanking Hits:** Letting AI enemies attack from `180°` behind with zero directional UI or spatialized wind-up sound feels cheap rather than challenging [1][9].

---

## 8. Enemy Telegraphing, Positional Attacks & Multi-Phase Boss Design

### Principles
Great bosses are **spatial puzzles in motion** [29]. Instead of inflating HP pools or giving bosses instant unreactable swipes, designers communicate intent through clear anatomical silhouettes, positional counter-moves that punish blind-spot camping, and multi-phase transformations that remix arena geometry and movement rules [8][29][30].

### Concrete Techniques & Numbers
1. **Multi-Modal Telegraphing (Silhouette + VFX + Audio):**
   - **Anatomical Wind-Ups:** Large creatures must telegraph from their center of mass—pulling wings back, coiling shoulders, or rearing jaws—for `500–850 ms` depending on lethality (e.g., fast `450–550 ms` bite vs. `750–1000 ms` heavy slam/dive, rule of thumb) [8][29].
   - **Color-Coded Intent Cues:** Pair emissive socket glow (`telegraphHdrColor` on mouth/claws) with distinct audio cues (sharp metallic chime for parriable strikes, low guttural roar for unblockable ground slams or breath) [1][29].
   - **Avoid Fixed Uniform Telegraph Timers:** Giving every skill an identical `0.65 s` telegraph trains players into metronome muscle memory; vary wind-ups per skill (`Bite` fast, `TailWhip` medium, `AirDive` long with trajectory lock).

   | Boss Skill | Trigger Zone (Range & Angle) | Telegraph (`ms`, rule of thumb) | Counterplay & Parry Rule | Recovery Punish (`ms`) |
   |---|---|---|---|---|
   | **`Bite`** | `<= meleeAttackRange`, front cone `|ang| < 60°` | `450–550` (jaw snap cue) | Parriable or side-dodge | `450–600` |
   | **`ClawSwipe`** | `<= meleeAttackRange`, front/flank | `600–750` (delayed shoulder hang) | Parriable (Blue/Gold glint); punishes early dodge [29] | `650–800` |
   | **`TailWhip`** | `<= meleeAttackRange`, rear `|ang| >= 110°` [30] | `550–700` (tail coil + hiss) | Jump/dodge i-frames or parry | `700–900` |
   | **`FireBreath`** | `7–28 m`, LOS, ground or airborne | `850–1000` (chest glow + inhale) | **Unparriable** (Red cue); pillar cover / sprint flank | `900–1200` |
   | **`AirDive`** | `Airborne` cycle finisher | `900–1100` (wing tuck + ground marker) | Dodge timing at impact; transitions to `Landing` | `1200–1600` (stagger-prone) |
2. **Positional Attacks & Safe-Zone Subversion:**
   - Map skill selection to **distance + signed horizontal angle** relative to the boss's facing (`BossCombatMath.ComputeSignedHorizontalAngleDeg`) [30]:
     - *Front Cone (`|angle| < 60°`, close):* `Bite` / `ClawSwipe` (punishes face-tanking).
     - *Rear Arc (`|angle| >= 110°`, close):* `TailWhip` (punishes hugging hind legs, forcing players to read tail coiling and dodge/parry) [30].
     - *Mid/Long Range (`7–28 m`):* `FireBreath` cone or gap-closing lunge [30].
     - *Unreachable NavMesh Target:* Launch into `Takeoff -> Airborne` rather than standing awkwardly at cliff edges.
3. **Multi-Phase Transitions (Ground <-> Airborne):**
   - Trigger Phase 2 cleanly at `~50% HP` with an unmistakable transition state (`Takeoff` burst / roar shockwave) that resets spatial pressure [29].
   - During **Airborne** phases, keep melee players engaged rather than idling: alternate `FireBreath` strafing runs with committed `AirDive` slams that return the boss to ground recovery windows, or allow grappling/Transformation Card aerial counters.

### Real-Game Examples
- ***Monster Hunter: World*:** Grounds monster telegraphs in anatomy—footfalls, tail twitches, and wing-spreads precede hitboxes—while Rage/Phase transitions physically change hitzones and move speeds [8][30].
- ***Elden Ring*:** Combines proximity-triggered combos (extending or branching strings based on whether the player stays in front or rolls behind) with delayed overhead hangs to punish reflexive panic-rolling [29][30].

### Common Pitfalls & Anti-Patterns
- **Input-Reading Punishes on Frame 1:** Making a boss instantaneously fire a projectile the exact frame the player taps heal/reload feels artificial and unfair. Gate reactive punishes behind natural animation reaction delays (`>= 200 ms`, rule of thumb).
- **Perpetual Airborne Stalling:** A dragon that stays `14 m` in the air for `20+ seconds` renders pure melee builds useless and turns hybrid fights into tedious rifle plinking. Keep airborne strafes short (`8–14 s`) and end every cycle with a punishable `Landing` or `AirDive` recovery.
- **Clip-Through Unbounded Hitboxes:** Failing to check line-of-sight (`WORLD_STATIC`) on cone breath or tail sweeps lets boss attacks hit players standing cleanly behind arena pillars.

---

## 9. Networked Melee: Latency Hiding, Rewind, Trades & Clashes

### Principles
Because melee operates over `100–450 ms` sweeps at close range, naive server-only evaluation causes high-ping attackers to whiff visibly on their own screen, while naive client-authoritative hits invite trivial teleport/range cheats [33][34]. Networked melee therefore relies on **WYSIWYG client-side prediction** (instant local animation, slash trails, and predicted hit sparks) paired with **server-authoritative validation over a bounded hurtbox history buffer** [33][34][35].

### Concrete Techniques & Numbers
1. **Client-Side Latency Hiding (Zero Perceived Input Delay):**
   - On `MeleeSwingIntent` press, the local client immediately plays viewmodel animation, sound, and `MeleeSlashTrailVFX` without waiting for server RTT [33][35].
   - Play **tentative impact sparks/audio** if local predicted sweep touches a hurtbox, but reserve **authoritative damage numbers, stagger, and kill confirmations** for the server's `DamageResult` event.
2. **Server-Side Hurtbox Rewind (Lag Compensation):**
   ```text
   Client (120ms RTT)              Server (60Hz Tick)
   t=100ms: Swing Intent --------> arrives at t=160ms
            (seqTick = T_100)      1. Clamp lookback <= 250ms
                                   2. Binary-search ring buffer -> T_100
                                   3. Rewind target hurtboxes + SyncTransforms()
                                   4. Run swept capsule + LOS + range check
                                   5. Restore live transforms + SyncTransforms()
                                   6. Broadcast DamageResult / ClashResult
   ```
   - **History Ring Buffer:** Every fixed server tick (`60 Hz`, `16.67 ms`), record `{tick, timestamp, position, rotation, capsuleBounds}` for every `CHARACTER_HURTBOX` in a circular buffer holding `0.5–1.0 s` (`30–60` snapshots) [34][35][36].
   - **Timestamp Clamping:** When `MeleeSwingIntent` arrives with `seqTick`, compute rewind time `T_eval` and **clamp max lookback to `200–300 ms`** [34][35] so high-ping players (`> 300 ms`) cannot pull defenders backward out of cover after a full second.
   - **Interpolate -> Sync -> Sweep -> Restore:** Bracket `T_eval` in the target's ring buffer, `Lerp`/`Slerp` hurtbox colliders to historical transforms, call `Physics.SyncTransforms()`, execute the server's swept arc check (plus `WORLD_STATIC` LOS check and `effectiveRange + tolerance` sanity bound), and immediately restore live transforms + `Physics.SyncTransforms()` [34][35][36].
3. **Trade Resolution & Clash Mechanics:**
   - **Mutual Trades:** When Player A and Player B strike within the same server evaluation window (`<= 50–80 ms` difference after rewind, rule of thumb), evaluate both intents before applying lethal/stagger state so equal-priority swings produce fair **Clashes** (sparks, knockback, minor chip damage, neutral reset) rather than arbitrarily favoring whichever packet arrived 1 ms earlier [20].
   - **Priority Override Hierarchy (Server Resolution):** On near-simultaneous hits, enforce deterministic RPS precedence: `ParryCounter > FocusStrike (Armored) > LightAttack` [20]. If Player A initiates `Parry` within valid server-reconciled timing before Player B's `MeleeFocus` impact tick, upgrade Player B's hit into a `ParryCounter` stagger on Player B.

### Real-Game Examples
- ***For Honor*:** Used a deterministic simulation model (originally P2P, later dedicated servers) where attack startups (`500 ms`), feint windows, and `200 ms` parry windows are synchronized around crisp state timestamps rather than raw physics collisions [3][4][5].
- ***Naraka: Bladepoint*:** Resolves equal-priority simultaneous melee collisions (Light vs. Light, Focus vs. Focus) into a **Weapon Clash** spark/reset state, turning latency-induced trades into an intentional tactical mechanic [20].
- **Unity Netcode Ecosystem:** Unity's official Netcode documentation notes that server-side rewind is essential for responsive hit registration, while Unity Discussions confirms `Netcode for GameObjects` (unlike `Netcode for Entities` with `PhysicsWorldHistorySingleton`) requires a custom hurtbox history buffer and `Physics.SyncTransforms()` [33][36].

### Common Pitfalls & Anti-Patterns
- **Forgetting `Physics.SyncTransforms()` After Rewind/Restore:** Modifying `Transform.position` outside PhysX's automatic step leaves broadphase bounds stale, causing `SphereCast`/`OverlapBox` to test against pre-rewind positions [36].
- **Unclamped Client Timestamps:** Trusting a client-supplied `timestamp` without capping `<= 250–300 ms` allows hacked clients to replay old timestamps and hit targets across the map [34][35][36].
- **Rewinding Static World Geometry:** Only rewind dynamic `CHARACTER_HURTBOX` entities; keep `WORLD_STATIC` stationary so wall occlusion stays consistent.

---

## 10. Balancing Melee Alongside Firearms in Hybrid Combat

### Principles
In a hybrid melee-and-gunplay game, firearms inherently control **sightlines and range** while melee inherently demands **closing distance and animation commitment** [14][23]. If firearms melt targets before melee can close `15 m`, melee becomes a cosmetic gimmick; conversely, if melee sprints through gunfire with unlimited speed and instant one-shots, gunplay feels obsolete [14]. Healthy hybrid balance relies on **range specialization, transition speed, tactical counter-tools, and TTK parity** [14][22][23].

### Concrete Techniques & Numbers
1. **Gap-Closers & Kinetic Momentum:**
   - Pair melee with directional **Dodge Dashes**, **Sprint/Slide**, and **Grapple Hooks** (or lunge attacks) so melee players can cross `10–25 m` under cover [23].
   - Balance gap-closers with *counterplay*: as in *Naraka: Bladepoint*, linear grapple paths are readable and punishable by charging a Blue Focus strike or pre-aiming a burst rifle if used recklessly out in the open [23].
2. **Parry / Deflect vs. Bullets & Interruption Rules:**
   - *Melee Hits Interrupt Gunplay:* Landing any melee hit on an ADS or reloading gunner should inflict brief flinch/interrupt (canceling reload or jarring ADS aim), rewarding players who close the gap [22][23].
   - *Conditional Projectile Deflection:* Avoid making melee `Parry` grant 360° infinite bullet immunity. Instead, allow timed Parries (`300–350 ms` window) to **deflect incoming projectiles within a narrow forward cone (`±35°`, rule of thumb)** at a stamina/cooldown cost (similar to *Naraka* Longsword wave parries), while leaving explosives/AOEs and flanking shots effective [22].
3. **Weapon-Swap Speed & Hybrid Flow:**
   - Keep quick-swap draw times fast (`150–250 ms` draw, `0–100 ms` holster-cancel from gun recovery, rule of thumb) [14]. If swapping from an AR to a Katana takes `600 ms`, players will never swap mid-duel to parry an incoming rush.
   - Design **Weapon-Swap Cancels** as an intentional hybrid combo: soften a charging monster with AR rounds -> quick-swap to Katana -> parry its lunge -> swap back to Neon Pistol while it staggers.
4. **TTK Parity & Range Envelopes:**
   - *Effective Ranges:* Firearms dominate `15–60+ m` with ADS precision and hitscan/fast ballistics; Melee dominates `0–4 m` with cleave, `30%` Focus armor, and `2.5 s` Parry Counter bursts.
   - *TTK Parity:* A clean 3-hit melee combo (`~1.2–1.5 s` total) or Focus Strike + Light follow-up should achieve roughly equal or slightly faster TTK inside `4 m` than an Assault Rifle's close-range body-shot TTK (`~1.0–1.5 s`, rule of thumb), compensating for the risk of closing distance.

   | Combat Band | Dominant Weapon Role | Key Counterplay Mechanic | Target TTK / Tempo (Rule of Thumb) |
   |---|---|---|---|
   | **`0–4 m` (Pocket)** | Katana / Melee combos & Parry | Light beats Parry; Focus beats Light; Melee flinches ADS | `~1.0–1.5 s` (3-hit or Counter burst) |
   | **`4–15 m` (Transition)** | Dash/Grapple gap-close vs. Hipfire/SMG/Pistol | Pre-charged Blue Focus punishes linear grapple rushes [23] | `~1.2–1.8 s` |
   | **`15–60+ m` (Ranged)** | Mythic AR / Precision ADS firearms | Smoke/terrain cover (`WORLD_STATIC`); forward-cone Parry deflect [22] | `~1.4–2.4 s` (recoil/spread gated) |

### Real-Game Examples
- ***Naraka: Bladepoint*:** Balances bows/muskets/pistols by letting melee strikes interrupt ranged aiming animations, letting Longsword parries deflect ranged energy waves, and punishing predictable straight-line grapples with pre-charged Blue Focus strikes [22][23].
- ***Warhammer 40,000: Darktide*:** Tunes instant weapon-switching between lasguns/bolters and chainswords so players seamlessly shoot elites at range and block-cancel melee hordes up close [13][14][15].

### Common Pitfalls & Anti-Patterns
- **Sluggish `500 ms+` Weapon Swap Lockouts:** Treating melee and guns as mutually exclusive "loadouts" with heavy equip delays kills hybrid combat expression.
- **Zero Hit-Flinch on ADS Gunners:** Allowing a rifleman to calmly track headshots while actively getting sliced by a katana makes melee feel powerless in close quarters [22].
- **Omnidirectional Infinite Bullet Parries:** Letting a player hold/spam parry to nullify all gunfire from automatic rifles invalidates firearm users in open fields.

---

## Unity 6 / URP / Netcode for GameObjects Implementation Notes

### 1. Swept Melee Hit Detection (Zero-GC Fixed-Tick Sweeps)
Pre-allocate buffers once on the component so fixed-tick melee sweeps generate **zero GC allocations**:

```csharp
// Zero-GC swept arc check during Active frames (runs on client predict & server validate)
private readonly RaycastHit[] _hitBuffer = new RaycastHit[16];
private readonly HashSet<ulong> _swingHitTargets = new HashSet<ulong>(8);

private void SweepActiveArc(Vector3 origin, Vector3 forward, Vector3 up, float range, float radius, float startDeg, float endDeg)
{
    const int subSteps = 3;
    for (int s = 0; s < subSteps; s++)
    {
        float t = subSteps == 1 ? 0.5f : s / (float)(subSteps - 1);
        float yaw = Mathf.Lerp(startDeg, endDeg, t);
        Vector3 dir = Quaternion.AngleAxis(yaw, up) * forward;

        // Check WORLD_STATIC (layer 0) first or include in mask and sort by distance
        int count = Physics.SphereCastNonAlloc(origin, radius, dir, _hitBuffer, range, hitMask, QueryTriggerInteraction.Ignore);
        for (int i = 0; i < count; i++)
        {
            RaycastHit hit = _hitBuffer[i];
            if (hit.collider.transform.root == transform.root) continue;
            if (((1 << hit.collider.gameObject.layer) & worldStaticMask) != 0) break; // Occluded by wall
            IDamageable target = hit.collider.GetComponentInParent<IDamageable>();
            // Deduplicate by target instance/NetId before applying damage
        }
    }
}
```

- For third-person monsters/bosses (`DragonBossController`), query `Physics.CapsuleCastNonAlloc` between `previousSocketPos` and `currentSocketPos` on `mouthSocket`, `clawLeftSocket`, `clawRightSocket`, and `tailTipSocket` strictly during the Active normalized window, verifying `WORLD_STATIC` LOS from boss torso to target.

### 2. Deterministic Frame-State Machine & Fixed-Tick Input Buffer
Replace ad-hoc `Time.time >= _nextActionTime` gating in `MeleeCombatSystem` with an explicit state enum driven in `FixedUpdate()` (`dt = Time.fixedDeltaTime`):
- **States:** `Idle`, `LightStartup`, `LightActive`, `LightRecovery`, `FocusCharging`, `FocusStartup`, `FocusActive`, `FocusRecovery`, `ParryActive`, `ParryRecovery`, `Swapping`.
- **Input Buffer (`TTL = 0.12 s`):** Store `{ BufferedActionType kind; double expireTime; }`. Consume buffered `Light` / `Focus` during `LightRecovery` link windows; consume buffered `Dodge` / `Parry` immediately during `FocusCharging` or the final `40%` of attack recovery (`DodgeCancel` / `ParryCancel`). Wipe the buffer on stagger/stun.

### 3. Multiplayer-Safe Hitstop (Decoupling Visual Freeze from Simulation)
Never mutate `Time.timeScale` when `NetworkManager.Singleton != null && NetworkManager.Singleton.IsListening`:
- Keep `Time.timeScale = 1f` so NGO ticks, `NetworkTime`, and `FixedUpdate` client/server physics remain synchronized.
- Route `CombatFeelController` hitstop into a local `LocalHitStopFreezeRemaining` timer: pause `FirstPersonViewmodelAnimator` impulse decay, pause `MeleeSlashTrailVFX` ribbon fade, apply subtle `±0.008 m` viewmodel micro-jitter, and optionally freeze the struck monster's local `Animator.speed = 0f` for `45–125 ms` before snapping back to `1f` [10][11].

### 4. NGO `2.14.0` Server-Side Hurtbox Rewind & `PROTOCOL.md` Alignment
Because `Netcode for GameObjects` has no built-in lag-compensation world history [36], implement a lightweight `HurtboxHistoryBuffer` (`64`-slot circular array = `~1.06 s` at `60 Hz`) per `CHARACTER_HURTBOX` (layer `3`) [33][34]:

```csharp
// Server-only circular hurtbox history buffer (zero heap allocations per tick)
public struct HurtboxSnapshot
{
    public uint Tick;
    public Vector3 Position;
    public Quaternion Rotation;
}

public sealed class HurtboxHistoryBuffer
{
    private readonly HurtboxSnapshot[] _ring = new HurtboxSnapshot[64];
    private int _head = -1;
    private int _count;

    public void Record(uint tick, Vector3 pos, Quaternion rot)
    {
        _head = (_head + 1) % _ring.Length;
        _ring[_head] = new HurtboxSnapshot { Tick = tick, Position = pos, Rotation = rot };
        if (_count < _ring.Length) _count++;
    }

    public bool TrySampleAtTick(uint targetTick, out Vector3 pos, out Quaternion rot)
    {
        // Walk backwards from _head to bracket targetTick, then Lerp/Slerp
        // Return false if buffer empty or older than oldest snapshot
        pos = default; rot = Quaternion.identity;
        return _count > 0;
    }
}
```

1. On receiving `MeleeSwingIntent` (`seqTick`, `weaponId`, `kind`, `aimOrigin`, `aimDir`), compute `rewindTicks = Mathf.Clamp((int)(serverTick - intent.seqTick), 0, maxRewindTicks)` where `maxRewindTicks` caps at `<= 250 ms` (`15` ticks at `60 Hz`) [34][35].
2. Interpolate all non-attacker hurtboxes to `serverTick - rewindTicks`, call `Physics.SyncTransforms()`, run server swept arc + `WORLD_STATIC` LOS + `effectiveRange + tolerance` validation, restore live hurtboxes, and call `Physics.SyncTransforms()` again [35][36].
3. Queue incoming `MeleeSwingIntent`s per server tick (or within a `50 ms` clash window) so equal-priority hits emit a `Clash` result and `ParryCounter > FocusStrike > LightAttack` precedence resolves deterministically [20].

### 5. Boss State & Telegraph Replication (`BossStateSnapshot`)
Keep `DragonBossController` authoritative on the server and replicate `BossStateSnapshot` (`bossNetId`, `phaseIndex`, `moveState`, `speed`, `pitchDeg`, `angleToTargetDeg`, `activeSkillId`, `targetPos`):
- Add a compact `uint8 skillPhase` (`0=Idle, 1=Telegraphing, 2=Active, 3=Recovery`) or server tick timestamp alongside `activeSkillId` so remote clients trigger URP HDR socket glows (`telegraphHdrColor`) and bone swing animations in tight sync with server hitbox activation.

### 6. Pure Simulation Split (`CombatMath.cs` & `WeaponDefinitionSO.cs`)
Keep pure deterministic helpers—swept arc angle interpolation, RPS priority resolution (`ResolveMeleeInteraction(kindA, kindB)`), Sekiro-style diminishing parry window computation (`ComputeEffectiveParryWindow`), and boss stance decay—inside `Assets/_Project/Scripts/Combat/Pure/` (`ZendaUnity.CombatMath.asmdef`) so NUnit EditMode tests (`CombatMathTests.cs`) validate all frame/clash math headlessly in milliseconds without `MonoBehaviour` or `NetworkBehaviour` dependencies.

---

## Applying This to ZendaUnity

| Priority | Recommendation | Affected system/file | Effort |
|---|---|---|---|
| **P0** | Replace single-frame `Physics.SphereCast` on `attackUp` with a deterministic Startup -> Active Arc Sweep -> Recovery state machine using pre-allocated `SphereCastNonAlloc` and per-swing target deduplication. | `Assets/_Project/Scripts/Combat/MeleeCombatSystem.cs`, `Assets/_Project/Scripts/Data/WeaponDefinitionSO.cs` | **M** |
| **P0** | Add a `120 ms` fixed-tick input buffer + Focus-charge Dodge/Parry cancel + late-recovery Dodge/Parry cancel windows so melee chaining and defense feel responsive. | `Assets/_Project/Scripts/Combat/MeleeCombatSystem.cs`, `Assets/_Project/Scripts/Player/FirstPersonMMOController.cs` | **M** |
| **P0** | Decouple `CombatFeelController` hitstop from global `Time.timeScale` into per-rig local animation/viewmodel/trail freezes (`LocalHitStop`) before enabling NGO multiplayer (`T7`). | `Assets/_Project/Scripts/Combat/CombatFeelController.cs`, `Assets/_Project/Scripts/Combat/FirstPersonViewmodelAnimator.cs`, `Assets/_Project/Scripts/Combat/MeleeSlashTrailVFX.cs` | **S** |
| **P1** | Add *Sekiro*-style anti-spam diminishing returns on `parryWindowSeconds` (`0.35 s` shrinking on rapid mashing, resetting on `0.5 s` rest or `ParryCounter`) plus `30%` Blue Focus Super Armor / damage reduction. | `Assets/_Project/Scripts/Combat/MeleeCombatSystem.cs`, `Assets/_Project/Scripts/Combat/HealthComponent.cs` | **S** |
| **P1** | Replace instant hard-stagger on `DamageKind.MeleeFocus` for World Bosses with a **Stance / Posture Meter** (`BossPhaseConfigSO` / `HealthComponent`) and per-skill variable telegraph durations (`Bite` vs `TailWhip` vs `AirDive`). | `Assets/_Project/Scripts/Combat/HealthComponent.cs`, `Assets/_Project/Scripts/AI/DragonBossController.cs`, `Assets/_Project/Scripts/Data/BossPhaseConfigSO.cs` | **M** |
| **P1** | Implement custom server-side `HurtboxHistoryBuffer` (`<= 250 ms` clamped rewind + `Physics.SyncTransforms()`) and `Clash` / RPS priority resolution for `MeleeSwingIntent` in NGO `2.14.0` (`T7`). | `PROTOCOL.md`, `Assets/_Project/Scripts/Combat/Pure/CombatMath.cs`, `Assets/_Project/Scripts/Networking/` *(T7)* | **L** |
| **P2** | Add fast melee-to-firearm transition rules (`150–200 ms` swap cancel out of gun recovery, ADS/reload flinch on melee hit, and forward-cone projectile deflect during Parry) plus `WeaponSwapIntent` in `PROTOCOL.md`. | `Assets/_Project/Scripts/Combat/WeaponLoadoutController.cs`, `Assets/_Project/Scripts/Combat/FirearmCombatSystem.cs`, `PROTOCOL.md` | **M** |
| **P2** | Add an AI attacker token cap (`1–2` simultaneous melee attackers) on `MonsterBrain` and peripheral off-screen telegraph arrows in `FPSCombatHUD` to solve first-person flank readability. | `Assets/_Project/Scripts/AI/MonsterBrain.cs`, `Assets/_Project/Scripts/UI/FPSCombatHUD.cs` | **M** |
| **P3** | Add subtle forward melee lunge magnetism (`<= 1.2 m` within `±25°` cone) and viewmodel hitstop micro-vibration during local freeze frames for extra first-person crunch. | `Assets/_Project/Scripts/Player/FirstPersonMMOController.cs`, `Assets/_Project/Scripts/Combat/FirstPersonViewmodelAnimator.cs` | **S** |

---

## Glossary

- **Active Frames (Release):** The portion of an attack animation during which weapon hitboxes/sweeps are live and capable of dealing damage [12][18].
- **Accel / Drag (Swing Manipulation):** Rotating the camera *with* a swing to land earlier (accel) or *against* a swing to delay impact and bait premature parries (drag) [17].
- **Cancel Window:** A designated subset of animation frames during which an action can be interrupted by another input (e.g., dodge-cancel or block-cancel) [15][31].
- **Clash:** A simultaneous collision between two equal-priority melee attacks resulting in sparks, knockback, and a neutral reset instead of one-sided damage [20].
- **Focus Strike (Blue Armor):** A charged melee attack granting temporary stagger immunity and damage reduction against light attacks, countered specifically by Parries [20].
- **Hitstop (Hitlag / Hit-Freeze):** A brief freeze (`~45–150 ms`) of combat poses upon weapon contact to convey physical weight and impact resistance [10][11].
- **Hyper-Armor:** Active frames during an attack where the actor resists interruption/stagger from incoming hits, often paired with poise thresholds [26].
- **Input Buffer:** A short-lived queue (`~100–150 ms`) holding a player's early button press until the active state machine enters a valid execution or cancel frame [31].
- **Invincibility Frames (i-Frames):** Specific frames within a dodge or finisher animation during which incoming hitboxes pass harmlessly through the actor [28][32].
- **Lag Compensation (Server Rewind):** Rewinding server-tracked `CHARACTER_HURTBOX` transforms to the attacker's past tick timestamp (`<= 250–300 ms`) to validate hits fairly over network latency [33][34].
- **Posture / Stance Meter:** A secondary stability pool depleted by attacks and deflections that triggers a vulnerable Riposte/Stagger state upon breaking [24][27].
- **Startup Frames (Anticipation / Windup):** Pre-active animation frames telegraphing an attack before its hitbox activates [3][12].

---

## Sources

[1] https://www.gdcvault.com/play/1026423/Evolving-Combat-in-God-of — GDC 2019 talk *"Evolving Combat in 'God of War' for a New Perspective"* by Mihir Sheth covering over-the-shoulder camera combat, hitstop, and off-screen awareness.
[2] https://www.gamedeveloper.com/design/see-how-i-god-of-war-i-s-combat-evolved-to-match-its-new-camera-system-at-gdc- — Game Developer summary of Sony Santa Monica's GDC 2019 *God of War* combat evolution session.
[3] https://www.youtube.com/watch?v=SN8RjXYjJe4 — GDC 2017 talk *"Forging Honor: Providing a Coherent Vision for a New IP"* by Jason VandenBerghe on *For Honor*'s directional Art of Battle philosophy.
[4] https://www.gdcvault.com/play/1024050/Modify-Everything-Data-Driven-Dynamic — GDC talk *"Modify Everything: Data-Driven Dynamic Gameplay Effects in 'For Honor'"* detailing data-driven melee modifiers.
[5] https://forhonorinfohub.com/generalinfo — *For Honor* Info Hub frame-data reference documenting `500 ms` lights, `700–1000 ms` heavies, `200 ms` parry windows, and feint cutoffs.
[6] https://www.gdcvault.com/play/1025764/-Devil-May-Cry-5 — GDC 2019 talk *"Devil May Cry 5: Creating a Standout Action Game"* by Hideaki Itsuno, Matt Walker, and Michiteru Okabe.
[7] https://www.gamedeveloper.com/design/video-creating-the-visceral-and-compelling-action-of-i-devil-may-cry-5-i- — Game Developer breakdown of *Devil May Cry 5*'s input buffering, jump-cancels, hitstop contrast, and audiovisual feedback.
[8] https://www.gamedeveloper.com/design/how-capcom-designed-i-monster-hunter-world-i-to-feel-approachable-and-alive — Game Developer coverage of Capcom's GDC 2018 *Monster Hunter: World* postmortem on monster anatomy telegraphing and encounter pacing.
[9] https://gdcvault.com/play/mediaProxy.php?sid=557 — GDC Vault presentation on first-person melee combat design (Two-Body rig separation, swept arcs, AI attacker tokens, and anticipation frames).
[10] https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/ — English translation of Masahiro Sakurai's Famitsu column Vol. 490 detailing hitstop scaling and hit vibration.
[11] https://www.youtube.com/watch?v=tycbMSjDDLg — Masahiro Sakurai on *Creating Games*: *"Stop for Big Moments!"* analyzing hitstop framing and perceived impact.
[12] https://automaton-media.com/en/news/20231030-22645/ — Coverage of Masahiro Sakurai's *Creating Games* breakdown on startup, active, and recovery frames and hitbox authoring.
[13] https://www.gameffine.com/warhammer-vermintide-perfecting-first-person-melee-combat/ — Technical design analysis of *Vermintide*'s swept first-person melee arcs, weapon mass/cleave profiles, and audio-visual hit feedback.
[14] https://www.playdarktide.com/news/dev-blog-hybrid-combat — Fatshark developer blog on designing *Warhammer 40,000: Darktide*'s hybrid ranged-and-melee combat loop.
[15] https://www.youtube.com/watch?v=nSglTyG_lXw — Breakdown of *Darktide* / *Vermintide* first-person melee block-canceling and combo rhythm.
[16] https://www.reddit.com/r/godot/comments/1f8z78y/chivalrymordhau_inspired_melee_combat_with_weapon/ — Technical breakdown of *Chivalry*/*Mordhau*-style multi-point blade socket raycasts, world-hit bounces, and swing phases.
[17] https://www.youtube.com/watch?v=VXY12WFVI4g — Analysis of *Chivalry 2* / *Mordhau* swing manipulation (drags, accels, and stab curving) driven by real-time camera rotation.
[18] https://polehammer.net/ — *Chivalry 2* millisecond frame-data reference covering Windup, Release, Recovery, Riposte windup bypass, and Combo phase transitions.
[19] https://mordhau.fandom.com/wiki/Parrying — *Mordhau* wiki documenting Frame-1 Extended Parry Box durations (`325 ms` weapons, `375 ms` round shields, `425 ms` kite shields).
[20] https://old.naraka.wiki/Focus — *Naraka: Bladepoint* wiki documenting Blue/Purple/Gold Focus charges, `30%` damage reduction Super Armor, Clash triggers, and parry counters.
[21] https://primagames.com/gaming/naraka-bladepoint-gameplay-and-combat-guide — *Naraka: Bladepoint* combat guide covering 3rd-hit Focus transitions, Counterstrike disarms, and weapon-swap mix-ups.
[22] https://steamcommunity.com/sharedfiles/filedetails/?l=polish&id=2855559230 — *Naraka: Bladepoint* combat guide detailing melee interruptions on ranged aiming and Longsword wave deflections.
[23] https://www.youtube.com/watch?v=T-yvOFDBZ7o — *Naraka: Bladepoint* combat triangle breakdown covering Light/Focus/Parry, grapple gap-closers, and ranged-to-melee interactions.
[24] https://sekiroshadowsdietwice.wiki.fextralife.com/Deflection — *Sekiro* wiki detailing the `12-frame` (`200 ms`) deflect window, anti-spam frame reduction (`4f`/`0f`), and vitality-linked posture regeneration.
[25] https://www.youtube.com/watch?v=GRdHVXfVbfI — Frame-by-frame *Sekiro* deflect/guard timing analysis at `60 FPS` (`16.67 ms`/frame) including the `30-frame` (`0.5 s`) penalty reset.
[26] https://eldenring.wiki.fextralife.com/Poise — *Elden Ring* wiki documenting Poise HP, active Hyper-Armor scaling, and PvE breakpoints (`51` / `101`).
[27] https://eldenring.wiki.fextralife.com/Stance — *Elden Ring* wiki detailing enemy Stance Health pools, stance decay, and critical Riposte windows.
[28] https://www.reddit.com/r/Eldenring/comments/1m4tpoj/are_the_extra_iframes_of_light_load_worth_it/ — Frame-data breakdown of *Elden Ring* dodge roll i-frames (`26 frames` at `60 FPS` / `13 frames` at `30 FPS` logic out of `53` total frames).
[29] https://parryeverything.com/2022/03/11/the-evolving-boss-design-of-elden-ring-godrick-the-grafted/ — Boss design analysis of *Elden Ring* reactive AI trees, positional attacks, delayed telegraphs, and multi-phase spatial shifts.
[30] https://www.reddit.com/r/Eldenring/comments/wrpx9v/the_bosses_arent_badly_designed_players_are_just/ — Analysis of *Elden Ring* & *Monster Hunter* positional dodging, proximity-triggered strings, and mid-animation punishes.
[31] https://github.com/raduacg/game-mechanics-optimizations/blob/main/72_input_buffering.md — Engineering guide on bounded input buffering queues and cancel-window integration in real-time action games.
[32] https://www.youtube.com/watch?v=py0U3Bq8azI — *Game Maker's Toolkit*: *"What Makes a Good Combat System?"* examining player toolkits, animation commitment, and enemy variety.
[33] https://docs.unity3d.com/Packages/com.unity.netcode@1.7/manual/server-rewind.html — Official Unity Netcode documentation on server-side rewind and lag compensation concepts.
[34] https://danieljimenezmorales.github.io/2023-10-29-the-art-of-hit-registration/ — Engineering article on circular state buffers, `200–300 ms` max rewind clamping, and behind-cover tradeoffs.
[35] https://simplified.media/guides/roblox-combat-systems — Architectural guide to networked melee validation (ring buffers, range/LOS/cooldown sanity checks, and state restoration).
[36] https://discussions.unity.com/t/lag-compensation-is-a-necessary-feature-is-it-planned/918402 — Unity Discussions thread confirming `Netcode for GameObjects` requires custom lag-compensation buffers and `Physics.SyncTransforms()`.

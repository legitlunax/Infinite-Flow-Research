# 31. The 14-Day Finishable Game Plan (Zero-Obstacle Solo v1.0)

> **WARNING — REQUIRED BUILD ORDER:** Always build in this exact sequence:
> **`1. Environment (World)` → `2. Buildings` → `3. Monsters / Bosses`**
>
> Never place enemies, bosses, or bake your `NavMesh` before your terrain, trees, and buildings/structures are locked in. Reshaping hills or moving buildings after placing monsters causes floating foundations, broken `NavMesh` islands, clipped spawns, and wasted rework.
>
> **Companion Documents:** Distills [30_The_Crux_of_All_Research_Distilled_Bible.md](30_The_Crux_of_All_Research_Distilled_Bible.md), [27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md](27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md), [26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md](26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md), and [29_Solo_Dev_Timeline_Todo_Tracker_and_Necessity_Audit.md](29_Solo_Dev_Timeline_Todo_Tracker_and_Necessity_Audit.md).

---

## 1. Why Build Order Matters (`Environment → Buildings → Monsters/Bosses`)

1. **Environment (World) First (`Days 1–4`):** Finalize your `256×256 m` terrain heights, flattened building pads, permanent moonlit night lighting, Exponential Fog, 3-layer existing trees & plants, and 4 translucent blue boundary walls.
2. **Buildings Second (`Days 5–7`):** Seat your trail ruins, shelter, and rocky Boss Alcove flush onto those finished terrain pads, add your First-Person Controller + Axe to confirm clean doorway/room clearance, and **bake your static `NavMeshSurface` last** once all static world geometry is final.
3. **Monsters / Bosses Third (`Days 8–10`):** Only now place your 6 Forest Stalkers, glowing eye-shine spheres, and the Alcove Boss directly onto valid baked `NavMesh` surfaces inside your finished world and structures.

---

## 2. The 5-Step, 14-Day Schedule

| Step | Days | Goal | Hard Exit Gate |
| --- | --- | --- | --- |
| **1. Environment (World)** | Days 1–4 | `256×256 m` terrain, permanent moonlit night, 3-layer existing trees & plants, 4 blue boundary walls | Smooth 60+ FPS forest with `25–35 m` sightlines & flat building pads |
| **2. Buildings & NavMesh** | Days 5–7 | Trail ruins, Boss Alcove + dark Local Volume, player walk + axe clearance test, static `NavMesh` bake | Zero floating plinths; blue NavMesh flows cleanly through doorways & alcove |
| **3. Monsters & Bosses** | Days 8–10 | 6 Forest Stalkers, glowing eye-shine (`6–40 m`), 1 Alcove Boss inside the finished alcove | Eyes shine through shrubs; both enemies chase, bite & die with zero wall clips |
| **4. Win, Lose & Sound** | Days 11–12 | Player HP, Boss HP, Title/Win/Lose UI, 6 free CC0 sounds, hit balance | Full loop playable start → finish with crisp audio & melee weight |
| **5. Playtest & Export** | Days 13–14 | 3 full runs, fix only blockers, build `.exe` / `.app` | Zip sent to 2 friends or uploaded to itch.io |

---

## 3. Upgrading Your Existing Trees & Plants (Step 1 · 3-Layer Forest)

Already owning detailed trees and plants is a huge shortcut—layer and optimize them cleanly in **Step 1 (Environment)** before placing any buildings or AI:

| Layer | Height Band | Gameplay & Visual Role | Unity 6 URP Performance Rule |
| --- | --- | --- | --- |
| **1. Canopy Trees** | `6–16 m` (clear below `2.5 m`) | Casts crisp silver moonlit shadows overhead without blocking head-height walking | **Cast Shadows: ON**, GPU Instancing ON, LODGroup billboard at `65–80 m`, **1 thin CapsuleCollider on the trunk only** |
| **2. Mid-Story Shrubs** | `1.1–2.6 m` | Clustered around tree trunks to naturally cap sightlines at `25–35 m` while leaving building pads & `3 m` trails clear | **Cast Shadows: OFF** (saves ~35% GPU), **zero colliders** so players & AI never snag |
| **3. Ground Plants & Glow Flora** | `0.15–0.8 m` | Ferns/grass grounding trunks into soil + 10 subtle emissive plants/mushrooms guiding players to the alcove | **Cast Shadows: OFF**, placed on a `Foliage` layer excluded from Step 2 NavMesh baking, gentle breeze sway |

---

## 4. Antigravity Guardrails & Copy-Paste Scripts

Open **Roadmap → 14-Day Finish Plan** in this workbench to:
- Follow the ordered checklist (**Environment → Buildings → Monsters/Bosses**) with live out-of-order warnings.
- 1-click copy **`SimpleFoliageUpgrade.cs`**, `SimpleEyeShine.cs`, `SimpleEnemyAI.cs`, and `SimpleMeleeAndHealth.cs`.
- 1-click export **`AGENTS.md`** for **Google Antigravity** so your AI coding agent strictly enforces **`Environment (World) → Buildings → Monsters / Bosses`** on every prompt.

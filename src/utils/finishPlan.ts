export type BuildStageId = 'environment' | 'buildings' | 'monsters' | 'polish';

export interface FinishPlanPhase {
  id: string;
  stage: BuildStageId;
  stageOrder: number;
  dayRange: string;
  title: string;
  goal: string;
}

export interface FinishPlanTask {
  id: string;
  phaseId: string;
  dayLabel: string;
  title: string;
  howTo: string;
  doneCheck: string;
  estimatedHours: number;
  linkedDocId?: string;
}

export interface BuildOrderStep {
  order: number;
  stage: BuildStageId;
  label: string;
  detail: string;
}

export interface BuildOrderWarning {
  stage: BuildStageId;
  message: string;
  missingPrerequisite: string;
}

export interface FinishPlanAssetItem {
  id: string;
  name: string;
  quantity: string;
  sourceTip: string;
  unityUsage: string;
  ownedByDefault?: boolean;
}

export interface ObstacleCutItem {
  id: string;
  skippedFeature: string;
  whyItStalls: string;
  fiveMinReplacement: string;
}

export interface FoliageLayerSpec {
  id: string;
  layerLabel: string;
  heightBand: string;
  role: string;
  unitySetup: string;
  perfRule: string;
}

export interface FoliageUpgradeRule {
  id: string;
  title: string;
  whyItMatters: string;
  exactAction: string;
}

export interface StarterScriptSpec {
  id: string;
  filename: string;
  attachTo: string;
  summary: string;
  code: string;
}

export interface FinishPlanProgress {
  tasksDone: number;
  tasksTotal: number;
  taskPercent: number;
  assetsDone: number;
  assetsTotal: number;
  assetPercent: number;
  totalHours: number;
  remainingHours: number;
  estimatedDaysLeft: number;
  activePhase: FinishPlanPhase | null;
  isComplete: boolean;
}

export const FINISH_PLAN_STORAGE_KEY = 'infinite-flow-14day-finish-plan-v1';

export const REQUIRED_BUILD_ORDER: BuildOrderStep[] = [
  {
    order: 1,
    stage: 'environment',
    label: 'Environment (World)',
    detail: 'Terrain, hills, moonlit lighting, fog, 3-layer trees & plants, and blue world walls first.',
  },
  {
    order: 2,
    stage: 'buildings',
    label: 'Buildings',
    detail: 'Place ruins, shelters, landmarks, boss alcove walls, player walk test, and bake static NavMesh second.',
  },
  {
    order: 3,
    stage: 'monsters',
    label: 'Monsters / Bosses',
    detail: 'Place Stalkers, eye-shine, and the Alcove Boss ONLY after terrain and buildings are locked.',
  },
];

export const FINISH_PLAN_PHASES: FinishPlanPhase[] = [
  {
    id: 'phase-1',
    stage: 'environment',
    stageOrder: 1,
    dayRange: 'Days 1–4',
    title: 'Step 1 · Environment (World)',
    goal: 'Lock the 256×256 m terrain, permanent moonlit night, your 3-layer existing trees & plants, and 4 blue boundary walls FIRST.',
  },
  {
    id: 'phase-2',
    stage: 'buildings',
    stageOrder: 2,
    dayRange: 'Days 5–7',
    title: 'Step 2 · Buildings & Structures (Then Bake NavMesh)',
    goal: 'Seat buildings, ruins, and the rocky Boss Alcove onto the finished ground, test player movement/axe clearance, then bake static NavMesh.',
  },
  {
    id: 'phase-3',
    stage: 'monsters',
    stageOrder: 3,
    dayRange: 'Days 8–10',
    title: 'Step 3 · Monsters & Bosses + Eye-Shine',
    goal: 'Only after Environment and Buildings are locked: spawn 6 Forest Stalkers, glowing eyes, and 1 Alcove Boss.',
  },
  {
    id: 'phase-4',
    stage: 'polish',
    stageOrder: 4,
    dayRange: 'Days 11–12',
    title: 'Step 4 · Win, Lose & Sound',
    goal: 'Player/Boss HP bars, title screen, restart loop, and 6 free sound effects.',
  },
  {
    id: 'phase-5',
    stage: 'polish',
    stageOrder: 5,
    dayRange: 'Days 13–14',
    title: 'Step 5 · Playtest & Ship v1.0',
    goal: 'Fix only game-breaking bugs, build a standalone executable, and share it.',
  },
];

export const FINISH_PLAN_TASKS: FinishPlanTask[] = [
  // STAGE 1: ENVIRONMENT (WORLD)
  {
    id: 'fp-01',
    phaseId: 'phase-1',
    dayLabel: 'Day 1',
    title: 'Create 1 Unity 6 URP project + sculpt 256×256 m Terrain',
    howTo:
      'Open Unity Hub → New Project (Universal 3D). Create a single 256×256 m Unity Terrain, brush soft rolling hills, 1 winding 3 m forest path from south to north, and flatten 2 dry clearings (1 Goblin/Demon monster camp clearing + 1 rocky north boss clearing). Skip all cities and sunken underwater zones.',
    doneCheck: 'Terrain heights, hills, trail, and flat building pads are finalized before any structures or AI are placed.',
    estimatedHours: 2.5,
    linkedDocId: '24-exploration-hunt-design',
  },
  {
    id: 'fp-02',
    phaseId: 'phase-1',
    dayLabel: 'Day 2',
    title: 'Lock permanent readable moonlit night & Exponential Fog',
    howTo:
      'Set 1 Directional Light to pale blue (#9BB8E8), intensity 0.50, rotation X=48°. In Window → Rendering → Lighting: Environment Source = Color (#1D2F4D), Fog = Exponential, Color #0B1220, Density 0.022.',
    doneCheck: 'Your detailed tree bark and leaves read crisply 30 m ahead; distant canopy fades into cool blue mist.',
    estimatedHours: 1.5,
    linkedDocId: '25-nocturnal-gameplay-loop',
  },
  {
    id: 'fp-03',
    phaseId: 'phase-1',
    dayLabel: 'Day 3',
    title: 'Upgrade & layer your existing trees & plants (3-Layer Forest)',
    howTo:
      'Import your existing tree & plant pack. Run SimpleFoliageUpgrade.cs (Context Menu) to enable GPU Instancing, disable Cast Shadows on small plants, and strip leaf MeshColliders (keep trunk CapsuleColliders only). Paint Layer 1 (Canopy Trees), Layer 2 (Mid-story shrubs around trunks for 25–35 m sightlines), and Layer 3 (Ferns + 10 glowing trail accents).',
    doneCheck: 'Lush moonlit forest runs at smooth 60+ FPS with zero leaf-snagging and clear pads reserved for buildings.',
    estimatedHours: 3,
    linkedDocId: '26-biome-lighting-sightlines',
  },
  {
    id: 'fp-04',
    phaseId: 'phase-1',
    dayLabel: 'Day 4',
    title: 'Seal perimeter with 4 translucent blue World Barrier walls',
    howTo:
      'Place 4 scaled Quads with URP Unlit Transparent blue material (#38BDF8, alpha 0.22) and BoxColliders around the 256 m terrain edges so the world bounds are locked before placing structures.',
    doneCheck: 'The entire world boundary is visually clear and physically sealed on all 4 sides.',
    estimatedHours: 1.5,
    linkedDocId: '24-exploration-hunt-design',
  },

  // STAGE 2: BUILDINGS & STRUCTURES (THEN NAVMESH)
  {
    id: 'fp-05',
    phaseId: 'phase-2',
    dayLabel: 'Day 5',
    title: 'Place prehistoric crooked huts, stone firepit & Boss Alcove + dark Local Volume',
    howTo:
      'Skip cities and all modern/medieval technology. Seat 4–6 small crooked prehistoric shelters (bent branches, mud-daub, animal hides, bone ribs, thatch — zero metal, glass, or sawn planks) around your flattened Goblin/Demon camp clearing with a stone-ring firepit & 4–6 m patrol gaps, plus your rocky Boss Alcove on the north clearing with 1 URP Local Volume (Post Exposure = -1.5).',
    doneCheck: 'Every structure sits flush on the finalized terrain with no floating plinths or tree trunks clipping inside walls.',
    estimatedHours: 3,
    linkedDocId: '24-exploration-hunt-design',
  },
  {
    id: 'fp-06',
    phaseId: 'phase-2',
    dayLabel: 'Day 6',
    title: 'Drop in First-Person Controller + parent 1 Axe + verify building clearances',
    howTo:
      'Import Starter Assets First Person Controller, child your axe mesh to the Main Camera with SimpleMeleeAndHealth.cs, and walk from south spawn through your ruins and into the Boss Alcove. Verify doorways, ceilings, and a 3-hit test dummy cube.',
    doneCheck: 'You can jog smoothly through all buildings/alcoves without snagging, and 3 axe swings destroy a test dummy.',
    estimatedHours: 3.5,
    linkedDocId: '28-first-person-god-of-war',
  },
  {
    id: 'fp-07',
    phaseId: 'phase-2',
    dayLabel: 'Day 7',
    title: 'Bake 1 static NavMeshSurface (ONLY after World + Buildings are locked)',
    howTo:
      'Install AI Navigation package, add NavMeshSurface to the Terrain, include Ground + Buildings + Tree Trunks + Rocks (exclude Plants/Ferns Foliage layer), and click Bake once.',
    doneCheck: 'Blue walkable NavMesh flows cleanly around tree trunks, through building doorways, and into the Boss Alcove.',
    estimatedHours: 1.5,
    linkedDocId: '27-solo-dev-playbook',
  },

  // STAGE 3: MONSTERS & BOSSES
  {
    id: 'fp-08',
    phaseId: 'phase-3',
    dayLabel: 'Day 8',
    title: 'Spawn Camp Monsters onto the baked NavMesh (start 6–8, scale to 20–30)',
    howTo:
      'Add NavMeshAgent, CapsuleCollider, SimpleHealth (75 HP), and SimpleEnemyAI.cs to your monster prefab. Place your first 6–8 camp monsters around the crooked shacks and shrubs to lock combat feel — then easily scale each Goblin/Demon camp to 20–30 monsters + 1 Camp Boss once v1.0 combat feels great.',
    doneCheck: 'Stalkers notice you within 18 m, route cleanly around trees and building walls, bite when close, and die in 3 hits.',
    estimatedHours: 3,
    linkedDocId: '27-solo-dev-playbook',
  },
  {
    id: 'fp-09',
    phaseId: 'phase-3',
    dayLabel: 'Day 9',
    title: 'Attach 2 glowing eye spheres + SimpleEyeShine.cs to every monster',
    howTo:
      'Add two tiny 0.06 m Spheres on each creature head using an Unlit HDR Amber material (#FFBF3C, intensity 3). Attach SimpleEyeShine.cs so eyes only shine between 6 m and 40 m.',
    doneCheck: 'Peering through your bushes and ruin doorways reveals eerie amber eyes before the monster steps out.',
    estimatedHours: 1.5,
    linkedDocId: '25-nocturnal-gameplay-loop',
  },
  {
    id: 'fp-10',
    phaseId: 'phase-3',
    dayLabel: 'Day 10',
    title: 'Place Enemy #2 (Alcove Boss) inside the finished Boss Alcove',
    howTo:
      'Duplicate your Stalker prefab, swap the mesh (or scale 1.8×), set HP to 250, Attack Damage to 28, eye color to HDR Red (#FF3B30), and place it inside the finished dark northern rocky alcove.',
    doneCheck: 'Entering the alcove reveals glowing red eyes and triggers a tense 30–60 second melee duel with zero wall clipping.',
    estimatedHours: 2.5,
    linkedDocId: '27-solo-dev-playbook',
  },

  // STAGE 4: WIN, LOSE & SOUND
  {
    id: 'fp-11',
    phaseId: 'phase-4',
    dayLabel: 'Day 11',
    title: 'Wire minimal HUD (Player HP, Boss HP, Win & Lose screens)',
    howTo:
      'Create 1 Canvas with a bottom-left Player HP Slider, a top-center Boss HP Slider (active when boss is within 30 m), and two simple panels: "You Died — Restart" and "Hunt Complete — Play Again" calling SceneManager.LoadScene(0).',
    doneCheck: 'Dying lets you restart in 1 click; killing the Alcove Boss displays the Victory screen.',
    estimatedHours: 3,
    linkedDocId: '29-timeline-ai-todo',
  },
  {
    id: 'fp-12',
    phaseId: 'phase-4',
    dayLabel: 'Day 12',
    title: 'Drop in 6 free audio clips + 1 Title Screen panel',
    howTo:
      'Add 1 looping Night Forest ambience AudioSource on the player, plus 1-shot clips for footsteps, axe swing, hit impact, stalker aggro growl, and boss roar. Add a simple Play / Quit overlay at start.',
    doneCheck: 'The forest feels alive in headphones and every swing/hit has crisp audio weight.',
    estimatedHours: 2.5,
    linkedDocId: '29-timeline-ai-todo',
  },
  {
    id: 'fp-13',
    phaseId: 'phase-4',
    dayLabel: 'Day 12',
    title: 'Tune hit feedback, camera micro-shake & damage balance',
    howTo:
      'Confirm the Stalker dies in 3 swings, the Boss dies in ~10 swings, and enemies flash white for 0.08 s on impact so melee hits feel weighty.',
    doneCheck: 'Combat feels fair, readable, and crunchy without needing extra weapons or combo systems.',
    estimatedHours: 2,
    linkedDocId: '28-first-person-god-of-war',
  },

  // STAGE 5: PLAYTEST & SHIP
  {
    id: 'fp-14',
    phaseId: 'phase-5',
    dayLabel: 'Day 13',
    title: 'Run 3 full start-to-finish playtests & fix only blockers',
    howTo:
      'Play from Title Screen to Boss Kill 3 times. Fix ONLY blockers: stuck enemies, foliage FPS dips, cursor lock bugs, invisible darkness, or unbeatable damage numbers. Do NOT add new features.',
    doneCheck: 'A complete run takes 5–10 minutes at steady 60+ FPS with zero soft-locks or console errors.',
    estimatedHours: 2.5,
    linkedDocId: '30-research-crux',
  },
  {
    id: 'fp-15',
    phaseId: 'phase-5',
    dayLabel: 'Day 14',
    title: 'Export standalone build (.exe / .app) & share v1.0',
    howTo:
      'Open File → Build Profiles, add your scene, build to a clean folder, zip it, and send it to 2 friends or upload to itch.io as v1.0.',
    doneCheck: 'Someone else launches your zip, hunts through your moonlit forest, and defeats the Alcove Boss.',
    estimatedHours: 1.5,
    linkedDocId: '30-research-crux',
  },
];

export const FINISH_PLAN_ASSETS: FinishPlanAssetItem[] = [
  {
    id: 'asset-tree',
    name: 'Your Canopy Trees (Hero + Variants)',
    quantity: 'Already owned (2–4 prefabs)',
    sourceTip: 'Your existing tree library — run SimpleFoliageUpgrade.cs for GPU Instancing & trunk-only colliders',
    unityUsage: 'Step 1 Environment · Layer 1 canopy (random scale 0.85–1.25×, rotation, ±3° tilt); Cast Shadows ON',
    ownedByDefault: true,
  },
  {
    id: 'asset-bush',
    name: 'Your Shrubs, Ferns & Forest Plants',
    quantity: 'Already owned (3–5 prefabs)',
    sourceTip: 'Your existing plant library — turn Cast Shadows OFF & remove colliders so movement/NavMesh stay silky',
    unityUsage: 'Step 1 Environment · Layer 2 mid-story sightline caps + Layer 3 ground ferns along the trail',
    ownedByDefault: true,
  },
  {
    id: 'asset-rock',
    name: 'Prehistoric Crooked Huts & Alcove Rocks (Zero Tech / No Cities)',
    quantity: '2–3 prefabs',
    sourceTip: 'Poly Pizza or 2 TRELLIS.2 .glb exports (crooked mud-branch hut + stretched hide lean-to + bone totem + mossy boulders)',
    unityUsage: 'Step 2 Buildings · Zero-tech tribal shelters clustered around dry Goblin/Demon camps BEFORE baking NavMesh',
  },
  {
    id: 'asset-mushroom',
    name: 'Glowing Trail Mushroom / Flora Accent',
    quantity: '1 prefab',
    sourceTip: 'Add URP Lit Emission (#22D3EE) to a small plant/mushroom from your pack',
    unityUsage: 'Step 1 Environment · Place 10 subtle glowing accents guiding the player toward the alcove',
  },
  {
    id: 'asset-stalker',
    name: 'Forest Stalker (Wolf / Beast)',
    quantity: '1 rigged model',
    sourceTip: 'Tripo3D Auto-Rig (.fbx) or Unity Asset Store free animal',
    unityUsage: 'Step 3 Monsters · 6 patrolling stalkers placed AFTER World & Buildings NavMesh bake',
  },
  {
    id: 'asset-boss',
    name: 'Alcove Boss Monster',
    quantity: '1 rigged model',
    sourceTip: 'Tripo3D Auto-Rig (.fbx) or 1.8× scaled dark Stalker variant',
    unityUsage: 'Step 3 Monsters · Final boss inside the finished dark north rocky alcove with red eyes',
  },
  {
    id: 'asset-axe',
    name: 'First-Person Heavy Axe',
    quantity: '1 model',
    sourceTip: 'Poly Pizza or TRELLIS.2 .glb (add optional Bow only after v1.0)',
    unityUsage: 'Step 2 Buildings · Parented to Main Camera for immediate melee combat',
  },
  {
    id: 'asset-audio',
    name: '6 Core Sound Effects (CC0)',
    quantity: '6 clips',
    sourceTip: 'Freesound.org: night wind loop, step, whoosh, hit thud, growl, boss roar',
    unityUsage: 'Step 4 Polish · Attached directly to Player & Enemy AudioSources',
  },
];

export const FOLIAGE_UPGRADE_LAYERS: FoliageLayerSpec[] = [
  {
    id: 'layer-canopy',
    layerLabel: 'Layer 1 · High Canopy Trees',
    heightBand: '6 m – 16 m (clear below 2.5 m)',
    role: 'Frames moonlight shafts overhead and breaks the sky silhouette without blocking first-person walking.',
    unitySetup: 'Paint 2–4 of your best tree prefabs with 0.85–1.25× random scale, 360° Y-rotation, and ±3° tilt. Keep 1 thin CapsuleCollider on the trunk only.',
    perfRule: 'Cast Shadows: ON · LODGroup billboard at 65–80 m · GPU Instancing ON',
  },
  {
    id: 'layer-midstory',
    layerLabel: 'Layer 2 · Mid-Story Shrubs & Saplings',
    heightBand: '1.1 m – 2.6 m (eye-level cover)',
    role: 'Clusters tightly around tree bases to naturally cap sightlines to 25–35 m so predator eye-shine pops out of the foliage.',
    unitySetup: 'Cluster shrubs in groups of 2–3 around trunks, leaving a clear 3 m winding trail and clear pads for Step 2 Buildings.',
    perfRule: 'Cast Shadows: OFF (keeps crisp moonlight while saving ~35% GPU) · Zero Colliders',
  },
  {
    id: 'layer-ground',
    layerLabel: 'Layer 3 · Ground Plants, Ferns & Glow Accents',
    heightBand: '0.15 m – 0.8 m (forest floor)',
    role: 'Grounds trunks into the terrain, softens bare soil, and uses 10 emissive flora/mushrooms as diegetic breadcrumbs.',
    unitySetup: 'Paint ferns/plants in patches along trail edges and clearings. Assign them to a "Foliage" layer excluded from Step 2 NavMesh baking.',
    perfRule: 'Cast Shadows: OFF · Cull distance 45–55 m · Optional gentle wind sway',
  },
];

export const FOLIAGE_UPGRADE_RULES: FoliageUpgradeRule[] = [
  {
    id: 'upgrade-instancing',
    title: '1-Click GPU Instancing + URP Resident Drawer',
    whyItMatters: 'Beautiful high-detail plants tank FPS if every fern issues its own draw call.',
    exactAction: 'Run SimpleFoliageUpgrade.cs (or enable GPU Instancing on every bark/leaf material + turn on GPU Resident Drawer in URP Asset).',
  },
  {
    id: 'upgrade-shadows',
    title: 'Hero Tree Shadows ON, Small Plant Shadows OFF',
    whyItMatters: 'Alpha-clipped fern & grass shadows are the #1 shadow-pass bottleneck in Unity 6 forests.',
    exactAction: 'Keep Cast Shadows ON only for tall canopy trees (> 3.2 m). Set ShadowCastingMode.Off on bushes, ferns, and ground plants.',
  },
  {
    id: 'upgrade-colliders',
    title: 'Trunk-Only CapsuleColliders (Zero Leaf Snagging)',
    whyItMatters: 'MeshColliders on dense plants catch the player capsule and shred NavMesh paths into tiny dead-end islands.',
    exactAction: 'Remove all colliders from plants/bushes; keep only 1 simple CapsuleCollider on each tree trunk and exclude the Foliage layer from NavMesh.',
  },
  {
    id: 'upgrade-moonlight',
    title: 'Nocturnal Readability & Subtle Leaf Sway',
    whyItMatters: 'Dark green leaves and brown bark crush into pure black mud at night unless calibrated for moonlight.',
    exactAction: 'Set URP Lit Smoothness low (0.12–0.22), lift base tint slightly cool-silver, and add a tiny subtle wind-tilt component to hero plants.',
  },
];

export const OBSTACLE_CUT_LIST: ObstacleCutItem[] = [
  {
    id: 'cut-cities',
    skippedFeature: 'Dry City Lots, Sunken Cities & High-Tech Architecture',
    whyItStalls: 'Multi-story cities, flooded architecture, and forged metal/glass buildings bloat asset work and clash with primitive woodland/barbaric tribes.',
    fiveMinReplacement: 'Zero-tech Goblin, Elven & Demon tribal camps scaling from Small·Simple (4 huts, ~12 monsters) up to Big·Complex strongholds (12 crooked huts, ~30 monsters + Boss).',
  },
  {
    id: 'cut-infinite',
    skippedFeature: 'Infinite Procedural World & Chunk Streaming',
    whyItStalls: 'Adds weeks of floating-origin, async NavMesh, and seam bugs before you even have a playable loop.',
    fiveMinReplacement: '1 hand-brushed 256×256 m Unity Terrain dressed with your existing trees & plants + 4 blue boundary quads.',
  },
  {
    id: 'cut-multiplayer',
    skippedFeature: 'Multiplayer, Dedicated Servers & Netcode',
    whyItStalls: 'Multiplies every combat, AI, and health bug by 5×.',
    fiveMinReplacement: 'Pure single-player offline build. Ship v1.0 solo first.',
  },
  {
    id: 'cut-daynight',
    skippedFeature: 'Dynamic Day/Night Cycle & Weather State Machine',
    whyItStalls: 'Breaks lighting balance and forces tuning 4+ different sky/fog moods.',
    fiveMinReplacement: 'Permanent readable moonlit night (EV -1.2 feel) + 1 darker Local Volume in the boss alcove.',
  },
  {
    id: 'cut-shaders',
    skippedFeature: 'Custom Render Graph Shaders, Voxel Caves & Custom Water',
    whyItStalls: 'URP shader debugging easily burns 10+ days with zero gameplay progress.',
    fiveMinReplacement: 'Use your existing tree/plant URP materials + built-in Exponential Fog + 1 Local Volume in the rocky alcove.',
  },
  {
    id: 'cut-systems',
    skippedFeature: 'Inventory, Crafting, Save/Load, Skill Trees & Quests',
    whyItStalls: 'Turns a tight 10-minute hunt into a bloated UI database project.',
    fiveMinReplacement: 'No inventory or saves — 10-minute complete hunt from Spawn → Boss Kill → Victory screen.',
  },
  {
    id: 'cut-weapons',
    skippedFeature: '15+ Weapons, Bloodlines & Complex Boss Phase Trees',
    whyItStalls: 'Endless animation and balancing rabbit hole.',
    fiveMinReplacement: '1 heavy melee axe + 2 enemies sharing the exact same 40-line NavMeshAgent script.',
  },
];

export const STARTER_CS_SCRIPTS: StarterScriptSpec[] = [
  {
    id: 'script-foliage-upgrade',
    filename: 'SimpleFoliageUpgrade.cs',
    attachTo: 'Parent GameObject holding your existing Trees & Plants (right-click component → Apply Nocturnal Foliage Upgrade)',
    summary: 'Step 1 (Environment) helper: enables GPU Instancing, disables laggy shadows on small plants, strips snagging leaf MeshColliders, and adds natural variation + subtle night breeze.',
    code: `using UnityEngine;
using UnityEngine.Rendering;

public class SimpleFoliageUpgrade : MonoBehaviour
{
    [Header("Optimization Thresholds")]
    [Tooltip("Objects shorter than this lose shadow casting and colliders for smooth 60+ FPS.")]
    public float smallPlantMaxHeight = 3.2f;
    public bool removeMeshCollidersOnPlants = true;
    public bool applyOrganicVariation = true;

    [Header("Subtle Night Breeze (Optional)")]
    public bool enableGentleSway = true;
    public float swaySpeed = 1.15f;
    public float swayDegrees = 1.6f;

    private Quaternion[] baseRotations;
    private Transform[] swayTargets;

    [ContextMenu("Apply Nocturnal Foliage Upgrade")]
    public void ApplyUpgrade()
    {
        int instancedMats = 0;
        int shadowOptimized = 0;
        int collidersCleaned = 0;

        foreach (Transform child in transform)
        {
            Renderer[] renderers = child.GetComponentsInChildren<Renderer>(true);
            float height = CalculateHeight(renderers);
            bool isSmallPlant = height <= smallPlantMaxHeight;

            foreach (Renderer r in renderers)
            {
                if (isSmallPlant)
                {
                    r.shadowCastingMode = ShadowCastingMode.Off;
                    shadowOptimized++;
                }
                else
                {
                    r.shadowCastingMode = ShadowCastingMode.On;
                }

                foreach (Material mat in r.sharedMaterials)
                {
                    if (mat != null && !mat.enableInstancing)
                    {
                        mat.enableInstancing = true;
                        instancedMats++;
                    }
                }
            }

            if (isSmallPlant && removeMeshCollidersOnPlants)
            {
                foreach (Collider col in child.GetComponentsInChildren<Collider>(true))
                {
                    DestroyImmediate(col);
                    collidersCleaned++;
                }
            }

            if (applyOrganicVariation)
            {
                float s = isSmallPlant ? Random.Range(0.8f, 1.3f) : Random.Range(0.88f, 1.22f);
                child.localScale = Vector3.one * s;
                child.localRotation = Quaternion.Euler(
                    Random.Range(-3f, 3f),
                    Random.Range(0f, 360f),
                    Random.Range(-3f, 3f)
                );
            }
        }

        Debug.Log($"[FoliageUpgrade] GPU Instanced: {instancedMats} mats | Plant shadows disabled: {shadowOptimized} | Snag colliders removed: {collidersCleaned}");
    }

    void Start()
    {
        if (!enableGentleSway) return;
        int count = transform.childCount;
        swayTargets = new Transform[count];
        baseRotations = new Quaternion[count];
        for (int i = 0; i < count; i++)
        {
            swayTargets[i] = transform.GetChild(i);
            baseRotations[i] = swayTargets[i].localRotation;
        }
    }

    void Update()
    {
        if (!enableGentleSway || swayTargets == null) return;
        float t = Time.time * swaySpeed;
        for (int i = 0; i < swayTargets.Length; i++)
        {
            if (swayTargets[i] == null) continue;
            float phase = i * 0.73f;
            float angle = Mathf.Sin(t + phase) * swayDegrees;
            swayTargets[i].localRotation = baseRotations[i] * Quaternion.Euler(angle, 0f, angle * 0.6f);
        }
    }

    private float CalculateHeight(Renderer[] renderers)
    {
        if (renderers.Length == 0) return 0f;
        Bounds b = renderers[0].bounds;
        for (int i = 1; i < renderers.Length; i++) b.Encapsulate(renderers[i].bounds);
        return b.size.y;
    }
}`,
  },
  {
    id: 'script-eyeshine',
    filename: 'SimpleEyeShine.cs',
    attachTo: 'Parent of the 2 tiny HDR Unlit Eye Spheres on each monster (Step 3)',
    summary: 'Shows glowing nocturnal predator eyes between 6 m and 40 m without any custom shaders.',
    code: `using UnityEngine;

public class SimpleEyeShine : MonoBehaviour
{
    public float minVisibleDistance = 6f;
    public float maxVisibleDistance = 40f;

    private Renderer[] eyeRenderers;
    private Transform playerCamera;

    void Awake()
    {
        eyeRenderers = GetComponentsInChildren<Renderer>();
    }

    void Update()
    {
        if (playerCamera == null && Camera.main != null)
            playerCamera = Camera.main.transform;
        if (playerCamera == null) return;

        float dist = Vector3.Distance(transform.position, playerCamera.position);
        bool visible = dist >= minVisibleDistance && dist <= maxVisibleDistance;

        for (int i = 0; i < eyeRenderers.Length; i++)
            eyeRenderers[i].enabled = visible;
    }
}`,
  },
  {
    id: 'script-enemy-ai',
    filename: 'SimpleEnemyAI.cs',
    attachTo: 'Forest Stalker & Alcove Boss (Step 3 — place ONLY after Environment + Buildings NavMesh bake)',
    summary: 'Zero-dependency 3-state chase & bite AI. Reuse for both the Stalker and the Boss by tuning Inspector numbers.',
    code: `using UnityEngine;
using UnityEngine.AI;

[RequireComponent(typeof(NavMeshAgent))]
public class SimpleEnemyAI : MonoBehaviour
{
    public float detectRange = 18f;
    public float attackRange = 2.3f;
    public float attackDamage = 14f;
    public float attackCooldown = 1.4f;
    public AudioSource audioSource;
    public AudioClip aggroClip;

    private NavMeshAgent agent;
    private Transform player;
    private SimpleHealth playerHealth;
    private float nextAttackTime;
    private bool alerted;

    void Awake()
    {
        agent = GetComponent<NavMeshAgent>();
    }

    void Start()
    {
        GameObject p = GameObject.FindGameObjectWithTag("Player");
        if (p != null)
        {
            player = p.transform;
            playerHealth = p.GetComponent<SimpleHealth>();
        }
    }

    void Update()
    {
        if (player == null) return;
        float dist = Vector3.Distance(transform.position, player.position);

        if (dist <= detectRange)
        {
            if (!alerted && audioSource != null && aggroClip != null)
                audioSource.PlayOneShot(aggroClip);
            alerted = true;
            agent.SetDestination(player.position);

            if (dist <= attackRange && Time.time >= nextAttackTime)
            {
                nextAttackTime = Time.time + attackCooldown;
                if (playerHealth != null) playerHealth.TakeDamage(attackDamage);
            }
        }
    }
}`,
  },
  {
    id: 'script-melee-health',
    filename: 'SimpleMeleeAndHealth.cs',
    attachTo: 'SimpleHealth on Player/Monsters; SimpleAxeAttack on Main Camera (Step 2)',
    summary: 'Two tiny classes in one drop-in file: universal HP + death event, and raycast first-person axe swing.',
    code: `using UnityEngine;
using UnityEngine.Events;

public class SimpleHealth : MonoBehaviour
{
    public float maxHp = 100f;
    public float currentHp;
    public UnityEvent onDamaged;
    public UnityEvent onDied;

    void Awake() => currentHp = maxHp;

    public void TakeDamage(float amount)
    {
        if (currentHp <= 0f) return;
        currentHp = Mathf.Max(0f, currentHp - amount);
        onDamaged?.Invoke();

        if (currentHp <= 0f)
        {
            onDied?.Invoke();
            if (!CompareTag("Player")) Destroy(gameObject, 0.1f);
        }
    }
}

public class SimpleAxeAttack : MonoBehaviour
{
    public float reach = 3.2f;
    public float damage = 25f;
    public float cooldown = 0.55f;
    public Transform weaponPivot;
    public AudioSource audioSource;
    public AudioClip swingClip;
    public AudioClip hitClip;

    private float nextSwing;
    private float swingVisualTimer;

    void Update()
    {
        if (Input.GetMouseButtonDown(0) && Time.time >= nextSwing)
        {
            nextSwing = Time.time + cooldown;
            swingVisualTimer = 0.18f;
            if (audioSource && swingClip) audioSource.PlayOneShot(swingClip);

            if (Physics.Raycast(transform.position, transform.forward, out RaycastHit hit, reach))
            {
                SimpleHealth target = hit.collider.GetComponentInParent<SimpleHealth>();
                if (target != null && !target.CompareTag("Player"))
                {
                    target.TakeDamage(damage);
                    if (audioSource && hitClip) audioSource.PlayOneShot(hitClip);
                }
            }
        }

        if (weaponPivot != null)
        {
            swingVisualTimer = Mathf.Max(0f, swingVisualTimer - Time.deltaTime);
            float angle = swingVisualTimer > 0f ? 42f : 0f;
            weaponPivot.localRotation = Quaternion.Lerp(
                weaponPivot.localRotation,
                Quaternion.Euler(angle, 0f, 0f),
                Time.deltaTime * 18f
            );
        }
    }
}`,
  },
];

export function getDefaultOwnedAssetIds(): string[] {
  return FINISH_PLAN_ASSETS.filter((a) => a.ownedByDefault).map((a) => a.id);
}

/**
 * Checks whether the user checked off tasks out of the strict build dependency order:
 * Environment (World) -> Buildings -> Monsters / Bosses.
 */
export function getBuildOrderWarnings(doneTaskIds: Iterable<string>): BuildOrderWarning[] {
  const doneSet = new Set(doneTaskIds);
  const warnings: BuildOrderWarning[] = [];

  const envTasks = FINISH_PLAN_TASKS.filter((t) => t.phaseId === 'phase-1');
  const bldgTasks = FINISH_PLAN_TASKS.filter((t) => t.phaseId === 'phase-2');
  const monsterTasks = FINISH_PLAN_TASKS.filter((t) => t.phaseId === 'phase-3');

  const envOpenCount = envTasks.filter((t) => !doneSet.has(t.id)).length;
  const bldgDoneCount = bldgTasks.filter((t) => doneSet.has(t.id)).length;
  const bldgOpenCount = bldgTasks.length - bldgDoneCount;
  const monsterDoneCount = monsterTasks.filter((t) => doneSet.has(t.id)).length;

  if (bldgDoneCount > 0 && envOpenCount > 0) {
    warnings.push({
      stage: 'buildings',
      missingPrerequisite: 'Environment (World)',
      message: `You started Step 2 (Buildings) while ${envOpenCount} Environment (World) ${envOpenCount === 1 ? 'step is' : 'steps are'} still open. Finish terrain, lighting, and trees first so foundations do not float or clip.`,
    });
  }

  if (monsterDoneCount > 0 && (envOpenCount > 0 || bldgOpenCount > 0)) {
    const missing: string[] = [];
    if (envOpenCount > 0) missing.push(`Environment (${envOpenCount} open)`);
    if (bldgOpenCount > 0) missing.push(`Buildings & NavMesh (${bldgOpenCount} open)`);
    warnings.push({
      stage: 'monsters',
      missingPrerequisite: missing.join(' & '),
      message: `You started Step 3 (Monsters / Bosses) before locking ${missing.join(' and ')}. Moving terrain or buildings afterward will break your NavMesh and trap enemies inside geometry.`,
    });
  }

  return warnings;
}

export function calculateFinishPlanProgress(
  doneTaskIds: Iterable<string>,
  doneAssetIds: Iterable<string>,
): FinishPlanProgress {
  const doneTaskSet = new Set(doneTaskIds);
  const doneAssetSet = new Set(doneAssetIds);

  let tasksDone = 0;
  let totalHours = 0;
  let remainingHours = 0;

  for (const task of FINISH_PLAN_TASKS) {
    totalHours += task.estimatedHours;
    if (doneTaskSet.has(task.id)) {
      tasksDone++;
    } else {
      remainingHours += task.estimatedHours;
    }
  }

  let assetsDone = 0;
  for (const asset of FINISH_PLAN_ASSETS) {
    if (doneAssetSet.has(asset.id)) {
      assetsDone++;
    }
  }

  const tasksTotal = FINISH_PLAN_TASKS.length;
  const assetsTotal = FINISH_PLAN_ASSETS.length;
  const taskPercent = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
  const assetPercent = assetsTotal > 0 ? Math.round((assetsDone / assetsTotal) * 100) : 0;

  // 35.0 total hours / 2.5 focused solo-dev hours per day = exactly 14 days
  const estimatedDaysLeft = remainingHours <= 0 ? 0 : Math.max(1, Math.ceil(remainingHours / 2.5));

  const firstOpenTask = FINISH_PLAN_TASKS.find((task) => !doneTaskSet.has(task.id));
  const activePhase = firstOpenTask
    ? FINISH_PLAN_PHASES.find((phase) => phase.id === firstOpenTask.phaseId) ?? null
    : null;

  return {
    tasksDone,
    tasksTotal,
    taskPercent,
    assetsDone,
    assetsTotal,
    assetPercent,
    totalHours: Math.round(totalHours * 10) / 10,
    remainingHours: Math.round(remainingHours * 10) / 10,
    estimatedDaysLeft,
    activePhase,
    isComplete: tasksDone === tasksTotal,
  };
}

export function generateFinishPlanMarkdown(
  doneTaskIds: Iterable<string>,
  doneAssetIds: Iterable<string>,
): string {
  const doneTaskSet = new Set(doneTaskIds);
  const doneAssetSet = new Set(doneAssetIds);
  const progress = calculateFinishPlanProgress(doneTaskSet, doneAssetSet);

  const lines: string[] = [
    '# 14-Day Obstacle-Free Solo Finish Plan (v1.0)',
    '',
    `> Progress: **${progress.tasksDone}/${progress.tasksTotal} tasks (${progress.taskPercent}%)** · **${progress.assetsDone}/${progress.assetsTotal} assets ready** · **~${progress.estimatedDaysLeft} days remaining**`,
    '',
    '> **WARNING — STRICT BUILD ORDER:** Always build in this exact sequence: **1. Environment (World) → 2. Buildings → 3. Monsters / Bosses**. Never place enemies, bosses, or bake NavMesh before terrain, trees, and buildings are finalized—moving geometry later causes floating plinths, broken NavMesh islands, and trapped AI.',
    '',
    '## Core Rule (Do Not Break)',
    '- **1 small forest (`256×256 m`)** dressed with **your existing trees & plants** in 3 upgraded layers, permanent readable moonlit night, **4 translucent blue boundary walls**, **buildings & rocky boss alcove seated on finalized terrain**, **2 enemies + glowing eye-shine placed after NavMesh bake**, **1 axe**, **0 crafting/saves/multiplayer/custom shaders**.',
    '',
    '## Existing Trees & Plants Upgrade Architecture',
    '',
  ];

  for (const layer of FOLIAGE_UPGRADE_LAYERS) {
    lines.push(`- **${layer.layerLabel}** (${layer.heightBand}): ${layer.role} _(${layer.perfRule})_`);
  }
  lines.push('');

  lines.push('## 14-Day Execution Checklist (Ordered: Environment → Buildings → Monsters/Bosses)');
  lines.push('');

  for (const phase of FINISH_PLAN_PHASES) {
    lines.push(`### ${phase.dayRange}: ${phase.title}`);
    lines.push(`_${phase.goal}_`);
    lines.push('');
    const phaseTasks = FINISH_PLAN_TASKS.filter((t) => t.phaseId === phase.id);
    for (const task of phaseTasks) {
      const box = doneTaskSet.has(task.id) ? 'x' : ' ';
      lines.push(`- [${box}] **${task.dayLabel} — ${task.title}** (~${task.estimatedHours}h)`);
      lines.push(`  - Action: ${task.howTo}`);
      lines.push(`  - Done when: ${task.doneCheck}`);
    }
    lines.push('');
  }

  lines.push('## 8-Item Asset Shopping List');
  lines.push('');
  for (const asset of FINISH_PLAN_ASSETS) {
    const box = doneAssetSet.has(asset.id) ? 'x' : ' ';
    lines.push(`- [${box}] **${asset.name}** (${asset.quantity}) — ${asset.sourceTip}`);
  }
  lines.push('');

  lines.push('## Intentionally Cut for v1.0 (Zero-Obstacle Discipline)');
  lines.push('');
  lines.push('| Skipped for v1.0 | 5-Minute Replacement |');
  lines.push('| --- | --- |');
  for (const cut of OBSTACLE_CUT_LIST) {
    lines.push(`| ${cut.skippedFeature} | ${cut.fiveMinReplacement} |`);
  }
  lines.push('');

  return lines.join('\n');
}

export function generateAntigravityRulesMarkdown(
  doneTaskIds: Iterable<string>,
  doneAssetIds: Iterable<string>,
): string {
  const doneTaskSet = new Set(doneTaskIds);
  const doneAssetSet = new Set(doneAssetIds);
  const progress = calculateFinishPlanProgress(doneTaskSet, doneAssetSet);
  const nextTask = FINISH_PLAN_TASKS.find((t) => !doneTaskSet.has(t.id));

  const lines: string[] = [
    '# AGENTS.md — Unity 6 Solo v1.0 Guardrails (14-Day Finish Plan)',
    '',
    'Place this file in your Unity project root (or `.agents/rules/v1-finish-plan.md` with `trigger: always_on`) so Google Antigravity enforces the zero-obstacle v1.0 scope and strict build order on every prompt.',
    '',
    '## 1. MANDATORY BUILD ORDER (DO NOT VIOLATE)',
    '**Environment (World) → Buildings → Monsters / Bosses**',
    '1. **Environment (World) FIRST:** Finalize the `256×256 m` Unity Terrain, flattened building pads, permanent moonlit night lighting, Exponential Fog, 3-layer trees & plants, and 4 blue boundary walls.',
    '2. **Buildings SECOND (then bake NavMesh):** Seat zero-technology tribal shelters for **Goblin Tribe** (mud-branch & hide huts), **Elven Tribe** (woven living-root & moss-bark bowers), or **Demon Tribe** (bone-rib & pelt hovels) — scaling from **Small · Simple** (4 huts) to **Big · Complex** (12 huts) — NEVER dry cities, sunken underwater cities, sawn planks, glass, or metal lanterns. Verify clearance and bake `NavMeshSurface` ONLY once World + Buildings are locked.',
    '3. **Monsters / Bosses THIRD:** Spawn tribal camp enemies (Small·Simple ~12 monsters + Leader, Medium ~24 + Boss, Big·Complex ~30 + Warlord & Lieutenants; start with 1 Small/Medium camp in v1.0), eye-shine, and the Boss ONLY after Environment and Buildings are complete. **Warn the user and refuse to skip ahead** if they ask to place enemies or bake NavMesh before the world and buildings are done.',
    '',
    '## 2. Mission & Hard v1.0 Scope',
    '- Build a complete, shippable single-player **Unity 6 (URP)** nocturnal forest hunt in **14 days**.',
    '- World: **1 finite `256×256 m` Unity Terrain**, permanent readable moonlit night (1 blue directional light `0.50`, Exponential Fog `#0B1220`, density `0.022`), 4 translucent blue boundary walls, **zero-tech Goblin, Elven & Demon tribal camps (Small·Simple to Big·Complex)** with crooked natural shelters (NO dry cities, NO sunken cities, NO metal/glass architecture), and 1 dark rocky Boss Alcove (`URP Local Volume`, Post Exposure `-1.5`).',
    '- Gameplay: First-person movement + **1 melee axe**, **camp monsters + 1 Camp Boss** (20–30 monster camp layout sharing 1 `NavMeshAgent` script + glowing eye-shine spheres), minimal Player/Boss HP HUD, Title/Win/Lose loop.',
    '',
    '## 3. Upgraded Trees & Plants Rules (Developer Already Owns Assets)',
    '- The developer **already owns high-quality trees and plants**. Do NOT replace them with greybox primitives or ask to model new trees.',
    '- Structure foliage in **3 clean layers**:',
    '  1. **Layer 1 (Canopy Trees, 6–16 m)**: Cast Shadows ON, LODGroup billboards at 65–80 m, GPU Instancing ON, **1 thin CapsuleCollider on the trunk only**.',
    '  2. **Layer 2 (Mid-Story Shrubs, 1.1–2.6 m)**: Cluster around trunks to cap sightlines to `25–35 m`, leave a `3 m` hunting trail and clear building pads, **Cast Shadows OFF**, **zero colliders**.',
    '  3. **Layer 3 (Ground Ferns/Plants + 10 Glowing Trail Accents, 0.15–0.8 m)**: **Cast Shadows OFF**, excluded from NavMesh baking (`Foliage` layer), gentle breeze sway only.',
    '- Keep night bark/leaf materials readable (URP Lit, Smoothness `0.12–0.22`, avoid crushed black albedo).',
    '',
    '## 4. Strictly Forbidden for v1.0 (Push Back If Requested)',
    ...OBSTACLE_CUT_LIST.map((c) => `- **NO ${c.skippedFeature}** → Use: ${c.fiveMinReplacement}`),
    '',
    '## 5. Unity 6 C# Coding Standards',
    '- Zero external packages beyond Unity Starter Assets (First Person) and AI Navigation.',
    '- Keep every MonoBehaviour short, self-contained (`< 100 lines`), and tunable via public Inspector fields.',
    '- Never introduce DOTS/Burst, custom URP Render Graph passes, ScriptableObject databases, async streaming, or networking in v1.0.',
    '',
    '## 6. Current Live Progress',
    `- Steps completed: **${progress.tasksDone}/${progress.tasksTotal} (${progress.taskPercent}%)**`,
    `- Assets ready: **${progress.assetsDone}/${progress.assetsTotal}**`,
    nextTask
      ? `- **Next active step (${nextTask.dayLabel}):** ${nextTask.title} — _Done when: ${nextTask.doneCheck}_`
      : '- **All 15 steps complete — focus only on final standalone build & release!**',
    '',
  ];

  return lines.join('\n');
}

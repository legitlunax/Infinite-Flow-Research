export type ReferenceStageFilter = 'all' | 'environment' | 'buildings' | 'monsters' | 'biomes';

export type ReferenceImageKey =
  | 'moonlit-forest'
  | 'ruins-buildings'
  | 'eyeshine-trails'
  | 'boss-alcove-barrier'
  | 'fpv-axe-combat'
  | 'mud-poison-swamp';

export interface BenchmarkGameLink {
  title: string;
  whatToStudy: string;
  steamUrl: string;
}

export interface GameReferenceBoard {
  id: string;
  imageKey: ReferenceImageKey;
  stage: Exclude<ReferenceStageFilter, 'all'>;
  stageBadge: string;
  title: string;
  subtitle: string;
  unityRecipe: string;
  keyTakeaways: string[];
  benchmarkGames: BenchmarkGameLink[];
  linkedDocId: string;
}

export const GAME_REFERENCE_BOARDS: GameReferenceBoard[] = [
  {
    id: 'ref-moonlit-forest',
    imageKey: 'moonlit-forest',
    stage: 'environment',
    stageBadge: 'Step 1 · Environment (World)',
    title: 'Readable Moonlit Night & 3-Layer Canopy',
    subtitle: 'How to make night forests atmospheric and readable at 25–35 m without pitch-black frustration.',
    unityRecipe:
      'Directional Light #9BB8E8 (intensity 0.50, X=48°) + Environment Color #1D2F4D + Exponential Fog #0B1220 (density 0.022).',
    keyTakeaways: [
      'High tree canopy lets silver moonlight shafts hit the curved trail while blocking wide vistas.',
      'Mid-story ferns and shrubs cluster tightly around trunks to frame 25–35 m sightlines.',
      'Keep bark/foliage smoothness low (0.12–0.22) so leaves read cleanly under cool blue light.',
    ],
    benchmarkGames: [
      {
        title: 'Valheim',
        whatToStudy: 'Readable blue-silver moonlight fog and crisp pine trunk silhouettes.',
        steamUrl: 'https://store.steampowered.com/app/892970/Valheim/',
      },
      {
        title: 'Hunt: Showdown 1896',
        whatToStudy: 'Dense foliage sightline breaks and grounded nocturnal forest contrast.',
        steamUrl: 'https://store.steampowered.com/app/594650/Hunt_Showdown_1896/',
      },
      {
        title: 'The Long Dark',
        whatToStudy: 'Playable low-light night visibility without relying on harsh flashlights.',
        steamUrl: 'https://store.steampowered.com/app/305620/The_Long_Dark/',
      },
    ],
    linkedDocId: '25-nocturnal-gameplay-loop',
  },
  {
    id: 'ref-ruins-buildings',
    imageKey: 'ruins-buildings',
    stage: 'buildings',
    stageBadge: 'Step 2 · Prehistoric Tribal Camps (Zero Tech)',
    title: 'Prehistoric Barbaric Camps: Crooked Hide, Mud & Bone Huts',
    subtitle:
      'Abandon dry cities, sunken cities, and forged tech — primitive monsters build crooked branch-and-mud hovels, bone-rib shelters, and hide tents around a stone firepit (20–30 monsters + 1 Boss).',
    unityRecipe:
      'Flatten camp clearing in Step 1 · Seat 5–9 crooked zero-tech huts (bent branches, mud-daub, hides, bone ribs, ±4° lean — zero metal/glass/sawn planks) facing a stone firepit (#F59E0B) · Bake NavMesh.',
    keyTakeaways: [
      'Zero technology means bent limbs, stretched hides, bone ribs, mud-daub, and sharpened stakes — zero nails, iron lanterns, glass, or city masonry.',
      'Warm firepit & skull-antler totem light draws the player through dark moonlit pine trees from 40 m away.',
      'Space crooked shelters 4–6 m apart around the muddy camp yard so 20–30 tribal monsters + 1 Camp Boss route cleanly without NavMesh bottlenecks.',
    ],
    benchmarkGames: [
      {
        title: 'Far Cry Primal',
        whatToStudy: 'Gold-standard prehistoric zero-tech tribal camps: crooked hide tents, bone-rib huts, woven branch fences, and raw stone firepits.',
        steamUrl: 'https://store.steampowered.com/app/371660/Far_Cry_Primal/',
      },
      {
        title: 'Valheim',
        whatToStudy: 'Fuling Goblin camps: small crooked hide-and-timber huts clustered around a central totem fire with 20+ patrolling enemies.',
        steamUrl: 'https://store.steampowered.com/app/892970/Valheim/',
      },
      {
        title: 'Sons Of The Forest',
        whatToStudy: 'Crude barbaric camps nested inside dark pine clearings with bone effigies, skull totems, and warm campfire contrast.',
        steamUrl: 'https://store.steampowered.com/app/1326470/Sons_Of_The_Forest/',
      },
    ],
    linkedDocId: '26-biome-lighting-sightlines',
  },
  {
    id: 'ref-eyeshine-trails',
    imageKey: 'eyeshine-trails',
    stage: 'monsters',
    stageBadge: 'Step 3 · Monsters / Bosses',
    title: 'Predator Eye-Shine & Bioluminescent Trail Markers',
    subtitle: 'Instant nocturnal tension and diegetic navigation using zero custom shaders.',
    unityRecipe:
      '10 emissive cyan trail mushrooms (#22D3EE) + 2 tiny 0.06 m HDR Amber spheres (#FFBF3C, intensity 3) controlled by SimpleEyeShine.cs (6–40 m).',
    keyTakeaways: [
      'Glowing trail flora subtly leads the player north toward the Boss Alcove with zero HUD compass.',
      'Amber predator eyes appear inside the mid-story shrubs seconds before the creature silhouette steps out.',
      'Hiding eyes closer than 6 m prevents awkward floating dots during close-quarters axe swings.',
    ],
    benchmarkGames: [
      {
        title: 'Subnautica',
        whatToStudy: 'Restrained bioluminescent flora guiding players smoothly through low-visibility biomes.',
        steamUrl: 'https://store.steampowered.com/app/264710/Subnautica/',
      },
      {
        title: 'GTFO',
        whatToStudy: 'Reading monster silhouettes and faint bio-glow cues inside dense volumetric fog.',
        steamUrl: 'https://store.steampowered.com/app/493520/GTFO/',
      },
      {
        title: 'Darkwood',
        whatToStudy: 'Minimalist nocturnal audio-visual threat signaling inside tight wooded sightlines.',
        steamUrl: 'https://store.steampowered.com/app/274520/Darkwood/',
      },
    ],
    linkedDocId: '25-nocturnal-gameplay-loop',
  },
  {
    id: 'ref-boss-alcove-barrier',
    imageKey: 'boss-alcove-barrier',
    stage: 'monsters',
    stageBadge: 'Step 3 · Monsters / Bosses',
    title: 'Dark Rocky Boss Alcove & Blue World Barrier',
    subtitle: 'Framing the final boss duel with a darker Local Volume and crisp translucent edge wall.',
    unityRecipe:
      'Ring clearing with 12–15 scaled boulders + URP Local Volume (Post Exposure -1.5, Blend 8 m) + 4 perimeter Quads (#38BDF8, alpha 0.22).',
    keyTakeaways: [
      'A single built-in URP Local Volume darkens the alcove automatically as the player crosses the threshold.',
      'Crimson HDR eyes (#FF3B30) telegraph the Alcove Boss immediately inside the shadowed rock ring.',
      'The soft translucent sky-blue edge barrier keeps the 256×256 m map honest without invisible-wall frustration.',
    ],
    benchmarkGames: [
      {
        title: 'ELDEN RING',
        whatToStudy: 'Natural rock-ringed arena framing that funnels the player into a readable boss silhouette.',
        steamUrl: 'https://store.steampowered.com/app/1245620/ELDEN_RING/',
      },
      {
        title: 'Valheim',
        whatToStudy: 'Clean boss-altar landmark framing and crisp atmospheric contrast against pine ridges.',
        steamUrl: 'https://store.steampowered.com/app/892970/Valheim/',
      },
    ],
    linkedDocId: '24-exploration-hunt-design',
  },
  {
    id: 'ref-fpv-axe-combat',
    imageKey: 'fpv-axe-combat',
    stage: 'buildings',
    stageBadge: 'Step 2 · Player & Melee Feel',
    title: 'Heavy First-Person Axe Framing & Stalker Readability',
    subtitle: 'Translating God of War melee weight into clean first-person view without wall clipping.',
    unityRecipe:
      'Parent axe to Main Camera lower-right + SimpleMeleeAndHealth.cs (3.2 m raycast, 0.55 s cooldown, 42° swing lerp, 0.08 s enemy hit-flash).',
    keyTakeaways: [
      'Keep the axe silhouette anchored cleanly in the lower-right third so center screen stays unobstructed.',
      'Cool moonlight specular rim along the iron bevel separates the foreground weapon from dark ferns.',
      'Clear 3-swing kill pacing on Forest Stalkers makes every hit feel decisive and chunky.',
    ],
    benchmarkGames: [
      {
        title: 'Warhammer: Vermintide 2',
        whatToStudy: 'Gold-standard first-person heavy melee windup, arc readability, and impact hitstop.',
        steamUrl: 'https://store.steampowered.com/app/552500/Warhammer_Vermintide_2/',
      },
      {
        title: 'Skyrim Special Edition',
        whatToStudy: 'Clean, uncluttered first-person weapon positioning across dark forest clearings.',
        steamUrl: 'https://store.steampowered.com/app/489830/The_Elder_Scrolls_V_Skyrim_Special_Edition/',
      },
    ],
    linkedDocId: '28-first-person-god-of-war',
  },
  {
    id: 'ref-mud-poison-swamp',
    imageKey: 'mud-poison-swamp',
    stage: 'biomes',
    stageBadge: 'v2.0 · Hazard Biomes',
    title: 'Mud Lakes & Poison Swamps (Hazard Basin Look-Dev)',
    subtitle: 'Visual language for slow-movement mud flats and toxic swamp pockets once v1.0 ships.',
    unityRecipe:
      'Matrix Lab Biomes preset · Slick dark mud smoothness (0.78) + shoreline marsh reeds + low teal spore particles + Local Volume fog shift.',
    keyTakeaways: [
      'Wet specular sheen on mud banks signals heavy movement slow before the player even steps in.',
      'Dense marsh reeds clearly trace safe dry edges vs. submerged hazard water.',
      'Subtle rising spore bubbles give unmistakable warning of toxic DoT buildup without loud UI banners.',
    ],
    benchmarkGames: [
      {
        title: 'Hunt: Showdown 1896',
        whatToStudy: 'Cypress trees, knee-deep mud water, shoreline reeds, and sound-trap swamp tension.',
        steamUrl: 'https://store.steampowered.com/app/594650/Hunt_Showdown_1896/',
      },
      {
        title: 'ELDEN RING',
        whatToStudy: 'Instant color-coded hazard readability separating safe footing from toxic pools.',
        steamUrl: 'https://store.steampowered.com/app/1245620/ELDEN_RING/',
      },
    ],
    linkedDocId: '24-exploration-hunt-design',
  },
];

export function filterGameReferences(
  stage: ReferenceStageFilter,
): GameReferenceBoard[] {
  if (stage === 'all') return GAME_REFERENCE_BOARDS;
  return GAME_REFERENCE_BOARDS.filter((board) => board.stage === stage);
}

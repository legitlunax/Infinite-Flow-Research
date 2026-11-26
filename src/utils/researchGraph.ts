import type { LoadedDocument } from '../types/research';
import {
  filterLibraryDocs,
  resolveRelativeDocTarget,
  resolveSourceRefToDoc,
  type LibraryScope,
} from './githubCompat';

export type GraphEdgeMode = 'all' | 'citations' | 'themes';

export interface ThemeDefinition {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  patterns: RegExp[];
}

export interface ThemeSummary {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  docIds: string[];
  docCount: number;
  totalMentions: number;
  topDocs: { docId: string; shortTitle: string; mentions: number }[];
}

export interface GraphNode {
  id: string;
  shortTitle: string;
  title: string;
  githubFilename: string;
  category: string;
  essential: boolean;
  lineCount: number;
  sourceCount: number;
  citationDegree: number;
  totalDegree: number;
  themeIds: string[];
  themeHits: Record<string, number>;
  totalThemeMentions: number;
}

export interface GraphLink {
  id: string;
  source: string;
  target: string;
  type: 'citation' | 'theme' | 'both';
  weight: number;
  citationCount: number;
  sharedThemes: string[];
}

export interface ResearchGraphStats {
  nodeCount: number;
  edgeCount: number;
  citationLinks: number;
  sharedThemeLinks: number;
  recurringThemeCount: number;
  mostConnectedDocId: string | null;
}

export interface ResearchGraphData {
  nodes: GraphNode[];
  links: GraphLink[];
  themes: ThemeSummary[];
  stats: ResearchGraphStats;
}

export const RESEARCH_THEMES: ThemeDefinition[] = [
  {
    id: 'anti-vista-fog',
    label: 'Anti-Vista Sightlines & Fog',
    shortLabel: 'Anti-Vista & Fog',
    description: 'Three-layer forest canopy occlusion, exponential height fog cutoffs, and valley-tucked POIs.',
    color: '#059669',
    patterns: [/anti-vista/gi, /exponential(?:\s+squared|\s+height)?\s+fog/gi, /interlocking\s+canop/gi, /sightline/gi, /pocketed\s+poi/gi],
  },
  {
    id: 'nocturnal-lighting',
    label: 'Moonlit Night & Cave Darkness',
    shortLabel: 'Night & Caves',
    description: 'Readable mesopic outdoor nights (EV -1.2), trilight ambient, directional moonlight, and pitch-dark cave volumes.',
    color: '#2563EB',
    patterns: [/mesopic/gi, /moonlit\s+night/gi, /trilight/gi, /purkinje/gi, /ev(?:100)?\s*[≈~]?\s*-?(?:1\.2|4\.0|5\.0)/gi, /local(?:\s+urp)?\s+volume/gi],
  },
  {
    id: 'eyes-biolum',
    label: 'Eye-Shine & Bioluminescence',
    shortLabel: 'Eye-Shine & Glow',
    description: 'Directional Tapetum Lucidum predator eye-shine, glowing fungi, firefly alarms, and spore tagging.',
    color: '#0D9488',
    patterns: [/eye-shine/gi, /tapetum/gi, /bioluminescen/gi, /firefl(?:y|ies)/gi, /luminous\s+(?:fungi|mushroom)/gi, /glow(?:ing)?\s+(?:trail\/cave\s+)?mushroom/gi],
  },
  {
    id: 'hazard-lakes',
    label: 'Hazard Lakes & Swamps',
    shortLabel: 'Hazard Basins',
    description: 'Signature biome basins: Water, Lava, Ice, Slime, Mud Lakes, and Poison Swamps shaping traversal.',
    color: '#0284C7',
    patterns: [/hazard\s+(?:lake|basin)/gi, /water\s+lake/gi, /lava\s+lake/gi, /ice\s+lake/gi, /slime\s+lake/gi, /mud\s+lake/gi, /poison\s+swamp/gi],
  },
  {
    id: 'stealth-tracking',
    label: 'Stealth, Tracking & Alarm Wildlife',
    shortLabel: 'Stealth & Tracking',
    description: 'Visibility scoring, fading ground footprints, flushing birds, silencing insects, and downwind scent.',
    color: '#4F46E5',
    patterns: [/visibilityscore/gi, /footprint/gi, /flushing\s+(?:canopy\s+)?bird/gi, /adsr\s+suspicion/gi, /downwind\s+scent/gi, /ground\s+tracking/gi, /playerstealth/gi],
  },
  {
    id: 'fpv-combat',
    label: 'First-Person Combat & Feel',
    shortLabel: 'FPV Melee & Feel',
    description: 'Dual-FOV URP viewmodel stacking, local animator hitstop, Cinemachine impulses, Radial Threat Ring, and Quick-180°.',
    color: '#D97706',
    patterns: [/hitstop/gi, /viewmodel/gi, /cinemachine/gi, /threat\s+ring/gi, /quick-180/gi, /bezier\s+(?:arc\s+)?recall/gi, /swept\s+(?:arc|capsule)/gi],
  },
  {
    id: 'world-boundary',
    label: 'Finite Map & Blue Cube Edge',
    shortLabel: 'Blue Cube & Solo Map',
    description: 'Proximity-fade Transparent Blue Cube boundary, 50 m POI inset, and 512×512 m finite solo maps.',
    color: '#0369A1',
    patterns: [/blue\s+cube/gi, /transparent\s+(?:blue\s+)?cube/gi, /512\s*[×x]\s*512/gi, /boundaryinset/gi, /proximity-fade/gi],
  },
  {
    id: 'ai-encounters',
    label: 'AI Director & Pack Encounters',
    shortLabel: 'AI & Encounters',
    description: 'NavMeshAgent states, 1–2 Attacker Token caps, Utility AI, and boss encounter choreography.',
    color: '#DC2626',
    patterns: [/attacker\s+token/gi, /ai\s+director/gi, /navmesh/gi, /utility\s+ai/gi, /bossstatesnapshot/gi, /onspotlighted/gi],
  },
  {
    id: 'pcg-worldgen',
    label: 'Procedural World & Cave PCG',
    shortLabel: 'Procedural PCG',
    description: 'Deterministic xxHash32 seeds, Marching Cubes voxel caves, Poisson disk placement, WFC, CGA buildings, and erosion.',
    color: '#65A30D',
    patterns: [/marching\s+cubes/gi, /poisson\s+disk/gi, /xxhash32/gi, /\bwfc\b/gi, /hydraulic\s+erosion/gi, /cga\s+(?:shape\s+)?grammar/gi, /surfacecell/gi],
  },
  {
    id: 'unity6-perf',
    label: 'Unity 6 URP & Performance',
    shortLabel: 'Unity 6 & Perf',
    description: 'URP 17 Render Graph, Forward+, GPU Resident Drawer, Hi-Z occlusion, mipmap streaming, and zero-GC pooling.',
    color: '#475569',
    patterns: [/urp\s*17/gi, /gpu\s+resident\s+drawer/gi, /forward\+/gi, /render\s*graph/gi, /mipmap\s+streaming/gi, /rendermeshindirect/gi, /gpu\s+occlusion/gi],
  },
  {
    id: 'assets-pipeline',
    label: '3D Assets (TRELLIS.2 & Tripo3D)',
    shortLabel: '3D Asset Pipeline',
    description: 'Routing static camps/props to TRELLIS.2, rigged creatures to Tripo3D, trim sheets, and 28-prefab solo discipline.',
    color: '#9333EA',
    patterns: [/trellis\.?2/gi, /tripo3d/gi, /trim\s+sheet/gi, /28\s+(?:core\s+)?prefab/gi, /226-model/gi, /auto-rig/gi],
  },
  {
    id: 'multiplayer-meta',
    label: 'Multiplayer, Extraction & Meta',
    shortLabel: 'Netcode & Meta',
    description: 'Server authority, NGO 2.14.0 replication, Main God Space extraction loops, bloodlines, and Xianxia realms.',
    color: '#B45309',
    patterns: [/netcode\.gameobjects|\bngo\s*2\./gi, /server\s+authorit/gi, /main\s+god/gi, /extraction/gi, /bloodline/gi, /xianxia/gi, /mmorpg/gi],
  },
];

export const CATEGORY_COLORS: Record<string, string> = {
  Overview: '#2563EB',
  'World Systems': '#059669',
  'Combat Systems': '#D97706',
  'Engine & Production': '#475569',
  'Infinite Flow Meta': '#7C3AED',
  'Networking & Economy': '#DC2626',
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? '#64748B';
}

function countRegexMatches(content: string, patterns: RegExp[]): number {
  let total = 0;
  for (const pattern of patterns) {
    const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
    const clone = new RegExp(pattern.source, flags);
    const matches = content.match(clone);
    if (matches) total += matches.length;
  }
  return total;
}

function extractCitationTargets(
  doc: LoadedDocument,
  allDocs: { id: string; githubFilename: string }[],
): Map<string, number> {
  const counts = new Map<string, number>();

  const bump = (targetId: string) => {
    if (targetId === doc.id) return;
    counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
  };

  // 1. Markdown links to relative .md files: [text](24_...md#anchor)
  const mdLinkRegex = /\[[^\]]+\]\(([^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = mdLinkRegex.exec(doc.content)) !== null) {
    const resolved = resolveRelativeDocTarget(match[1], allDocs);
    if (resolved) bump(resolved.docId);
  }

  // 2. Inline section citations like `24 §2`, `09 §3`, or `Doc 28`
  const refRegex = /\b(\d{2})\s*§\s*\d+|\bDoc\s+(\d{2})\b/g;
  while ((match = refRegex.exec(doc.content)) !== null) {
    const num = match[1] ?? match[2];
    const resolved = resolveSourceRefToDoc(`${num} §1`, allDocs);
    if (resolved) bump(resolved.docId);
  }

  return counts;
}

export interface BuildResearchGraphOptions {
  scope?: LibraryScope;
  edgeMode?: GraphEdgeMode;
  activeThemeId?: string | null;
  minSharedThemes?: number;
}

export function buildResearchGraph(
  docs: LoadedDocument[],
  options: BuildResearchGraphOptions = {},
): ResearchGraphData {
  const scope = options.scope ?? 'all';
  const edgeMode = options.edgeMode ?? 'all';
  const activeThemeId = options.activeThemeId ?? null;
  const scopedDocs = filterLibraryDocs(docs, scope);
  const scopedIds = new Set(scopedDocs.map((d) => d.id));
  const minSharedThemes = options.minSharedThemes ?? (scope === 'essential' ? 2 : 3);

  // Step 1: Score each theme across every scoped document
  const docThemeHits = new Map<string, Record<string, number>>();
  const docThemeIds = new Map<string, string[]>();

  const themeBuckets = new Map<
    string,
    { docIds: string[]; totalMentions: number; topDocs: { docId: string; shortTitle: string; mentions: number }[] }
  >();
  for (const theme of RESEARCH_THEMES) {
    themeBuckets.set(theme.id, { docIds: [], totalMentions: 0, topDocs: [] });
  }

  for (const doc of scopedDocs) {
    const hits: Record<string, number> = {};
    const matchedIds: string[] = [];
    for (const theme of RESEARCH_THEMES) {
      const count = countRegexMatches(doc.content, theme.patterns);
      if (count > 0) {
        hits[theme.id] = count;
        matchedIds.push(theme.id);
        const bucket = themeBuckets.get(theme.id)!;
        bucket.docIds.push(doc.id);
        bucket.totalMentions += count;
        bucket.topDocs.push({ docId: doc.id, shortTitle: doc.shortTitle, mentions: count });
      }
    }
    docThemeHits.set(doc.id, hits);
    docThemeIds.set(doc.id, matchedIds);
  }

  const themes: ThemeSummary[] = RESEARCH_THEMES.map((theme) => {
    const bucket = themeBuckets.get(theme.id)!;
    bucket.topDocs.sort((a, b) => b.mentions - a.mentions);
    return {
      id: theme.id,
      label: theme.label,
      shortLabel: theme.shortLabel,
      description: theme.description,
      color: theme.color,
      docIds: bucket.docIds,
      docCount: bucket.docIds.length,
      totalMentions: bucket.totalMentions,
      topDocs: bucket.topDocs,
    };
  })
    .filter((t) => t.docCount > 0)
    .sort((a, b) => b.docCount - a.docCount || b.totalMentions - a.totalMentions);

  // Step 2: Build pair-level citation + shared-theme links
  const pairMap = new Map<
    string,
    { source: string; target: string; citationCount: number; sharedThemes: string[]; themeStrength: number }
  >();

  const getPairKey = (a: string, b: string) => (a < b ? `${a}::${b}` : `${b}::${a}`);

  // Direct citations: link README only to the primary overview hub guides (preventing a 32-edge
  // starburst hairball while keeping Library Index gracefully anchored to the Overview cluster).
  const readmeHubTargets = ['30-research-crux', '27-solo-dev-playbook', '00-master-synthesis'];
  for (const doc of scopedDocs) {
    if (doc.id === 'readme') {
      for (const hubId of readmeHubTargets) {
        if (!scopedIds.has(hubId)) continue;
        const key = getPairKey(doc.id, hubId);
        if (!pairMap.has(key)) {
          const [source, target] = doc.id < hubId ? [doc.id, hubId] : [hubId, doc.id];
          pairMap.set(key, { source, target, citationCount: 1, sharedThemes: [], themeStrength: 0 });
        }
      }
      continue;
    }
    const citations = extractCitationTargets(doc, scopedDocs);
    for (const [targetId, count] of citations.entries()) {
      if (!scopedIds.has(targetId) || targetId === 'readme') continue;
      const key = getPairKey(doc.id, targetId);
      const existing = pairMap.get(key);
      if (existing) {
        existing.citationCount += count;
      } else {
        const [source, target] = doc.id < targetId ? [doc.id, targetId] : [targetId, doc.id];
        pairMap.set(key, { source, target, citationCount: count, sharedThemes: [], themeStrength: 0 });
      }
    }
  }

  // Shared recurring themes between pairs of documents
  for (let i = 0; i < scopedDocs.length; i++) {
    const docA = scopedDocs[i];
    if (docA.id === 'readme') continue;
    const themesA = docThemeIds.get(docA.id) ?? [];
    if (themesA.length === 0) continue;
    const hitsA = docThemeHits.get(docA.id) ?? {};
    const setA = new Set(themesA);

    for (let j = i + 1; j < scopedDocs.length; j++) {
      const docB = scopedDocs[j];
      if (docB.id === 'readme') continue;
      const themesB = docThemeIds.get(docB.id) ?? [];
      const shared = themesB.filter((t) => setA.has(t));
      if (shared.length === 0) continue;

      const hitsB = docThemeHits.get(docB.id) ?? {};
      const key = getPairKey(docA.id, docB.id);
      const existing = pairMap.get(key);

      // Compute thematic overlap strength (prioritizing activeThemeId when selected)
      let strength = 0;
      for (const themeId of shared) {
        const pairMin = Math.min(hitsA[themeId] ?? 0, hitsB[themeId] ?? 0);
        strength += themeId === activeThemeId ? pairMin * 5 + 10 : pairMin;
      }

      if (existing) {
        existing.sharedThemes = shared;
        existing.themeStrength = strength;
        continue;
      }

      const passesThemeFilter = activeThemeId
        ? shared.includes(activeThemeId)
        : shared.length >= minSharedThemes;
      if (!passesThemeFilter) continue;

      const [source, target] = docA.id < docB.id ? [docA.id, docB.id] : [docB.id, docA.id];
      pairMap.set(key, {
        source,
        target,
        citationCount: 0,
        sharedThemes: shared,
        themeStrength: strength,
      });
    }
  }

  // Filter candidate links by edgeMode & activeThemeId
  const candidates: Array<{
    key: string;
    source: string;
    target: string;
    citationCount: number;
    sharedThemes: string[];
    themeStrength: number;
  }> = [];

  for (const [key, entry] of pairMap.entries()) {
    const hasCitation = entry.citationCount > 0;
    const hasThemes = entry.sharedThemes.length > 0;

    if (edgeMode === 'citations' && !hasCitation) continue;
    if (edgeMode === 'themes' && !hasThemes) continue;
    if (activeThemeId) {
      const aHas = (docThemeHits.get(entry.source)?.[activeThemeId] ?? 0) > 0;
      const bHas = (docThemeHits.get(entry.target)?.[activeThemeId] ?? 0) > 0;
      if (!aHas || !bHas) continue;
    }

    candidates.push({ key, ...entry });
  }

  // In Full Archive mode, keep ALL direct citation links and prune pure theme-only links
  // to each node's strongest thematic neighbors so the force graph forms crisp clusters instead of a hairball.
  let keptCandidates = candidates;
  if (scope === 'all') {
    const pureThemeOnly = candidates.filter((c) => c.citationCount === 0);
    const maxPerNode = edgeMode === 'themes' ? 4 : activeThemeId ? 3 : 2;
    const perNode = new Map<string, typeof pureThemeOnly>();

    for (const edge of pureThemeOnly) {
      const listA = perNode.get(edge.source) ?? [];
      listA.push(edge);
      perNode.set(edge.source, listA);

      const listB = perNode.get(edge.target) ?? [];
      listB.push(edge);
      perNode.set(edge.target, listB);
    }

    const keptThemeKeys = new Set<string>();
    for (const edges of perNode.values()) {
      edges.sort(
        (a, b) =>
          b.sharedThemes.length - a.sharedThemes.length ||
          b.themeStrength - a.themeStrength ||
          a.key.localeCompare(b.key),
      );
      for (const topEdge of edges.slice(0, maxPerNode)) {
        keptThemeKeys.add(topEdge.key);
      }
    }

    keptCandidates = candidates.filter((c) => c.citationCount > 0 || keptThemeKeys.has(c.key));
  }

  const links: GraphLink[] = [];
  const citationDegreeMap = new Map<string, number>();
  const totalDegreeMap = new Map<string, number>();

  for (const entry of keptCandidates) {
    const hasCitation = entry.citationCount > 0;
    const hasThemes = entry.sharedThemes.length > 0;
    const type: GraphLink['type'] =
      hasCitation && hasThemes ? 'both' : hasCitation ? 'citation' : 'theme';
    const weight = entry.citationCount * 2 + entry.sharedThemes.length;

    links.push({
      id: entry.key,
      source: entry.source,
      target: entry.target,
      type,
      weight,
      citationCount: entry.citationCount,
      sharedThemes: entry.sharedThemes,
    });

    totalDegreeMap.set(entry.source, (totalDegreeMap.get(entry.source) ?? 0) + 1);
    totalDegreeMap.set(entry.target, (totalDegreeMap.get(entry.target) ?? 0) + 1);
    if (hasCitation) {
      citationDegreeMap.set(entry.source, (citationDegreeMap.get(entry.source) ?? 0) + 1);
      citationDegreeMap.set(entry.target, (citationDegreeMap.get(entry.target) ?? 0) + 1);
    }
  }

  const nodes: GraphNode[] = scopedDocs.map((doc) => {
    const hits = docThemeHits.get(doc.id) ?? {};
    const themeIds = docThemeIds.get(doc.id) ?? [];
    const totalThemeMentions = Object.values(hits).reduce((sum, n) => sum + n, 0);
    return {
      id: doc.id,
      shortTitle: doc.shortTitle,
      title: doc.title,
      githubFilename: doc.githubFilename,
      category: doc.category,
      essential: Boolean(doc.essential),
      lineCount: doc.lineCount,
      sourceCount: doc.sourceCount,
      citationDegree: citationDegreeMap.get(doc.id) ?? 0,
      totalDegree: totalDegreeMap.get(doc.id) ?? 0,
      themeIds,
      themeHits: hits,
      totalThemeMentions,
    };
  });

  let mostConnected: GraphNode | null = null;
  for (const node of nodes) {
    if (!mostConnected || node.totalDegree > mostConnected.totalDegree) {
      mostConnected = node;
    }
  }

  const citationLinks = links.filter((l) => l.type === 'citation' || l.type === 'both').length;
  const sharedThemeLinks = links.filter((l) => l.type === 'theme' || l.type === 'both').length;

  return {
    nodes,
    links,
    themes,
    stats: {
      nodeCount: nodes.length,
      edgeCount: links.length,
      citationLinks,
      sharedThemeLinks,
      recurringThemeCount: themes.filter((t) => t.docCount >= 2).length,
      mostConnectedDocId: mostConnected?.id ?? null,
    },
  };
}

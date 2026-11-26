export type NavSection = 'library' | 'insights' | 'roadmap' | 'matrix' | 'realms';

export type DocOrigin = 'bundled' | 'github' | 'local';

export interface ResearchDocMeta {
  id: string;
  /** Canonical GitHub filename (e.g. 01_OpenWorld_Design.md) */
  githubFilename: string;
  /** Workspace/public path or GitHub download URL */
  sourceUrl: string;
  title: string;
  shortTitle: string;
  category: string;
  summary: string;
  origin: DocOrigin;
  githubHtmlUrl?: string;
  /** Marks high-signal core documents shown by default in Essential solo-dev view */
  essential?: boolean;
}

export interface HeadingItem {
  id: string;
  level: number;
  text: string;
  line: number;
}

export interface LoadedDocument extends ResearchDocMeta {
  content: string;
  headings: HeadingItem[];
  lineCount: number;
  wordCount: number;
  sourceCount: number;
}

export interface SearchHit {
  docId: string;
  docTitle: string;
  githubFilename: string;
  line: number;
  sectionTitle: string;
  sectionId: string;
  snippet: string;
  matchCount: number;
}

export type RoadmapPriority = 'P0' | 'P1' | 'P2' | 'P3';
export type RoadmapStatus = 'open' | 'in_progress' | 'done';

export interface RoadmapItem {
  id: string;
  priority: RoadmapPriority;
  domain: string;
  recommendation: string;
  affectedFiles: string[];
  effort: string;
  sourceRef: string;
}

export interface ProjectRisk {
  rank: number;
  risk: string;
  sourceRef: string;
  impact: string;
  mitigation: string;
}

export interface GitHubRepoConfig {
  owner: string;
  repo: string;
  branch: string;
  path: string;
}

export interface RealmProfile {
  id: string;
  name: string;
  baseEra: string;
  signatureProps: string[];
  shaderOverride: string;
  gravityScale: number;
  hazardRule: string;
  resourcePool: string[];
  recommendedSeed: number;
}

export interface EraKit {
  id: string;
  eraNumber: number;
  name: string;
  useCases: string;
  totalModels: number;
  milestone: number;
  categories: {
    label: string;
    count: number;
    items: string[];
  }[];
}

export type AssetGenTool = 'TRELLIS.2' | 'Tripo3D' | 'Procedural + Trim';

export interface AssetGenerationPack {
  id: string;
  name: string;
  bucket: string;
  tool: AssetGenTool;
  milestone: 1 | 2 | 3;
  exportFormat: '.glb' | '.fbx' | '.glb / .fbx';
  lod0Budget: string;
  modelCount: number;
  rationale: string;
  models: string[];
}


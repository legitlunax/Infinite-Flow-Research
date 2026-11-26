import type {
  GitHubRepoConfig,
  LoadedDocument,
  ResearchDocMeta,
  RoadmapItem,
  RoadmapStatus,
} from '../types/research';

export interface ParsedGitHubInput {
  ok: true;
  config: GitHubRepoConfig;
}

export interface InvalidGitHubInput {
  ok: false;
  error: string;
}

export function parseGitHubRepoInput(
  rawRepo: string,
  branchInput = 'main',
  pathInput = '',
): ParsedGitHubInput | InvalidGitHubInput {
  const trimmed = rawRepo.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a GitHub repository in owner/repo format or paste a GitHub URL.' };
  }

  let owner = '';
  let repo = '';
  let branch = branchInput.trim() || 'main';
  let folderPath = pathInput.trim().replace(/^\/+|\/+$/g, '');

  const urlMatch =
    /^https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/tree\/([^/]+)(?:\/(.*))?)?\/?$/i.exec(
      trimmed,
    );

  if (urlMatch) {
    owner = urlMatch[1];
    repo = urlMatch[2].replace(/\.git$/i, '');
    if (urlMatch[3]) branch = urlMatch[3];
    if (urlMatch[4] && !folderPath) folderPath = urlMatch[4].replace(/^\/+|\/+$/g, '');
  } else {
    const slugMatch = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(trimmed);
    if (!slugMatch) {
      return {
        ok: false,
        error: 'Invalid format. Use owner/repo (for example, studio/infinite-flow-research) or a full github.com URL.',
      };
    }
    owner = slugMatch[1];
    repo = slugMatch[2].replace(/\.git$/i, '');
  }

  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    return { ok: false, error: 'Repository owner and name may only contain letters, numbers, hyphens, dots, and underscores.' };
  }

  return {
    ok: true,
    config: { owner, repo, branch, path: folderPath },
  };
}

export function resolveRelativeDocTarget(
  href: string,
  docs: { id: string; githubFilename: string }[],
): { docId: string; anchor?: string } | null {
  if (!href || /^(https?:|mailto:|file:)/i.test(href)) return null;

  const [rawPath, anchor] = href.split('#');
  const cleanFile = rawPath.split('/').pop()?.trim().toLowerCase() ?? '';
  if (!cleanFile) return null;

  const direct = docs.find((d) => d.githubFilename.toLowerCase() === cleanFile);
  if (direct) return { docId: direct.id, anchor };

  // Also match stripped hash suffix (e.g., 01_OpenWorld_Design.md vs 01_OpenWorld_Design_2cbc0c24.md)
  const baseName = cleanFile.replace(/\.md$/i, '');
  const fuzzy = docs.find((d) => {
    const candidate = d.githubFilename.toLowerCase().replace(/\.md$/i, '');
    return candidate === baseName || candidate.startsWith(baseName) || baseName.startsWith(candidate);
  });

  return fuzzy ? { docId: fuzzy.id, anchor } : null;
}

export function resolveSourceRefToDoc(
  sourceRef: string,
  docs: { id: string; githubFilename: string }[],
): { docId: string; sectionHint?: string } | null {
  const match = /\b(\d{2})\b(?:\s*§\s*(\d+))?/.exec(sourceRef);
  if (!match) return null;
  const prefix = match[1];
  const sectionNum = match[2];
  const doc = docs.find((d) => d.githubFilename.startsWith(`${prefix}_`));
  if (!doc) return null;
  return { docId: doc.id, sectionHint: sectionNum };
}

export type LibraryScope = 'essential' | 'all';

export function filterLibraryDocs<T extends Pick<ResearchDocMeta, 'essential' | 'origin'>>(
  docs: T[],
  scope: LibraryScope,
): T[] {
  if (scope === 'all') return docs;
  return docs.filter((doc) => Boolean(doc.essential) || doc.origin !== 'bundled');
}

export function generateAdrMarkdown(params: {
  number: number;
  title: string;
  context: string;
  decision: string;
  consequences: string;
  dateIso: string;
}): { filename: string; content: string } {
  const padded = String(Math.max(1, params.number)).padStart(4, '0');
  const slug = params.title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60) || 'untitled-decision';

  const filename = `Docs/ADRs/${padded}-${slug}.md`;
  const content = [
    `# ADR-${padded}: ${params.title.trim() || 'Untitled Architectural Decision'}`,
    '',
    `- **Status:** Proposed (${params.dateIso})`,
    '- **Scope:** Infinite Flow / ZendaUnity Research Center',
    '',
    '## Context',
    params.context.trim() || 'Describe the engineering constraint, gameplay requirement, or architectural bottleneck.',
    '',
    '## Decision',
    params.decision.trim() || 'State the concrete technical choice and data contract.',
    '',
    '## Consequences',
    params.consequences.trim() || 'List benefits, trade-offs, and follow-up validation tests.',
    '',
  ].join('\n');

  return { filename, content };
}

export function generateRoadmapGitHubMarkdown(
  items: RoadmapItem[],
  statuses: Record<string, RoadmapStatus>,
): string {
  const lines: string[] = [
    '# Infinite Flow Engineering Roadmap Checklist',
    '',
    'Exported from the Infinite Flow Research Center for GitHub Issues / Projects.',
    '',
  ];

  const grouped = new Map<string, RoadmapItem[]>();
  for (const item of items) {
    const list = grouped.get(item.domain) ?? [];
    list.push(item);
    grouped.set(item.domain, list);
  }

  for (const [domain, domainItems] of grouped.entries()) {
    lines.push(`## ${domain}`);
    for (const item of domainItems) {
      const status = statuses[item.id] ?? 'open';
      const box = status === 'done' ? 'x' : ' ';
      const stateTag = status === 'in_progress' ? ' _(In Progress)_' : '';
      const files = item.affectedFiles.length > 0 ? ` — Files: \`${item.affectedFiles.slice(0, 3).join('`, `')}\`` : '';
      lines.push(
        `- [${box}] **[${item.priority} · Effort ${item.effort}]** ${item.recommendation}${files}${stateTag}`,
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function buildGitHubNewFileUrl(
  config: GitHubRepoConfig,
  filename: string,
  content: string,
): string {
  const basePath = config.path ? `${config.path.replace(/\/+$/, '')}/${filename}` : filename;
  const truncated = content.length > 5500 ? `${content.slice(0, 5500)}\n\n<!-- Truncated for URL length; download .md for full file -->` : content;
  const params = new URLSearchParams({
    filename: basePath,
    value: truncated,
  });
  return `https://github.com/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/new/${encodeURIComponent(config.branch)}?${params.toString()}`;
}

export function generateGitHubPagesWorkflowYaml(): string {
  return [
    'name: Deploy Infinite Flow Research Center to GitHub Pages',
    '',
    'on:',
    '  push:',
    '    branches: [main]',
    '  workflow_dispatch:',
    '',
    'permissions:',
    '  contents: read',
    '  pages: write',
    '  id-token: write',
    '',
    'jobs:',
    '  build-and-deploy:',
    '    environment:',
    '      name: github-pages',
    '      url: ${{ steps.deployment.outputs.page_url }}',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - uses: actions/setup-node@v4',
    '        with:',
    '          node-version: 22',
    '      - run: npm ci',
    '      - run: npm run build',
    '      - uses: actions/upload-pages-artifact@v3',
    '        with:',
    '          path: dist',
    '      - id: deployment',
    '        uses: actions/deploy-pages@v4',
  ].join('\n');
}

export function generateLibraryReadmeMarkdown(docs: LoadedDocument[]): string {
  const totalLines = docs.reduce((sum, d) => sum + d.lineCount, 0);
  const totalSources = docs.reduce((sum, d) => sum + d.sourceCount, 0);
  const rows = docs.map(
    (d) =>
      `| [${d.githubFilename}](${d.githubFilename}) | ${d.category} | ${d.summary || d.title} | ${d.lineCount} | ${d.sourceCount} |`,
  );

  return [
    '# Infinite Flow Game — Research Library',
    '',
    'GitHub-compatible research archive, engineering roadmap, and architectural specifications.',
    '',
    '| Document | Category | Summary | Lines | Sources |',
    '|---|---|---|---:|---:|',
    ...rows,
    '',
    `**Total:** ${docs.length} documents · ${totalLines.toLocaleString()} lines · ${totalSources} cited sources.`,
    '',
  ].join('\n');
}

interface GitHubContentItem {
  name: string;
  path: string;
  type: 'file' | 'dir';
  download_url: string | null;
  html_url: string;
}

export async function fetchGitHubMarkdownDocs(
  config: GitHubRepoConfig,
): Promise<{ docs: ResearchDocMeta[]; contents: Record<string, string> }> {
  const pathPart = config.path ? `/${config.path.split('/').map(encodeURIComponent).join('/')}` : '';
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents${pathPart}?ref=${encodeURIComponent(config.branch)}`;

  const res = await fetch(apiUrl, {
    headers: { Accept: 'application/vnd.github+json' },
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`Repository or path not found: ${config.owner}/${config.repo}${pathPart} (branch "${config.branch}").`);
    }
    if (res.status === 403) {
      throw new Error('GitHub API rate limit reached for unauthenticated requests. Try again shortly or import local .md files.');
    }
    throw new Error(`GitHub API returned HTTP ${res.status}.`);
  }

  const data: unknown = await res.json();
  const entries = Array.isArray(data) ? (data as GitHubContentItem[]) : [data as GitHubContentItem];
  const mdFiles = entries
    .filter((item) => item.type === 'file' && /\.md$/i.test(item.name) && item.download_url)
    .slice(0, 24);

  if (mdFiles.length === 0) {
    throw new Error('No Markdown (.md) files found at that GitHub path.');
  }

  const docs: ResearchDocMeta[] = [];
  const contents: Record<string, string> = {};

  await Promise.all(
    mdFiles.map(async (file) => {
      const fileRes = await fetch(file.download_url!);
      if (!fileRes.ok) return;
      const text = await fileRes.text();
      const firstH1 = /^#\s+(.+)$/m.exec(text)?.[1]?.trim();
      const id = `gh-${file.path.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      contents[id] = text;
      docs.push({
        id,
        githubFilename: file.name,
        sourceUrl: file.download_url!,
        title: firstH1 || file.name.replace(/\.md$/i, ''),
        shortTitle: file.name.replace(/\.md$/i, '').replace(/_/g, ' '),
        category: `${config.owner}/${config.repo}`,
        summary: `Synced from GitHub (${config.branch}${config.path ? ` · /${config.path}` : ''})`,
        origin: 'github',
        githubHtmlUrl: file.html_url,
      });
    }),
  );

  docs.sort((a, b) => a.githubFilename.localeCompare(b.githubFilename));
  return { docs, contents };
}

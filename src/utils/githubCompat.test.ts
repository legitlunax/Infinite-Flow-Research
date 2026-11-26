import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGitHubNewFileUrl,
  filterLibraryDocs,
  generateAdrMarkdown,
  generateRoadmapGitHubMarkdown,
  parseGitHubRepoInput,
  resolveRelativeDocTarget,
  resolveSourceRefToDoc,
} from './githubCompat';
import { ASSET_PIPELINE_MANIFEST, BUNDLED_RESEARCH_DOCS } from '../data/researchCatalog';

test('parseGitHubRepoInput validates owner/repo and full GitHub tree URLs', () => {
  const validSlug = parseGitHubRepoInput('zenda-studio/infinite-flow-docs', 'main', 'docs');
  assert.equal(validSlug.ok, true);
  if (validSlug.ok) {
    assert.deepEqual(validSlug.config, {
      owner: 'zenda-studio',
      repo: 'infinite-flow-docs',
      branch: 'main',
      path: 'docs',
    });
  }

  const validUrl = parseGitHubRepoInput('https://github.com/octocat/hello-world/tree/dev/research/md');
  assert.equal(validUrl.ok, true);
  if (validUrl.ok) {
    assert.equal(validUrl.config.owner, 'octocat');
    assert.equal(validUrl.config.repo, 'hello-world');
    assert.equal(validUrl.config.branch, 'dev');
    assert.equal(validUrl.config.path, 'research/md');
  }

  const empty = parseGitHubRepoInput('   ');
  assert.equal(empty.ok, false);

  const malformed = parseGitHubRepoInput('just-one-word');
  assert.equal(malformed.ok, false);
});

test('resolveRelativeDocTarget matches GitHub-relative markdown links', () => {
  const match = resolveRelativeDocTarget('01_OpenWorld_Design.md#2-handcrafted', BUNDLED_RESEARCH_DOCS);
  assert.deepEqual(match, { docId: '01-open-world', anchor: '2-handcrafted' });

  const external = resolveRelativeDocTarget('https://github.com/org/repo', BUNDLED_RESEARCH_DOCS);
  assert.equal(external, null);
});

test('resolveSourceRefToDoc maps synthesis citations across 00-11 documents and manifest totals match', () => {
  assert.deepEqual(resolveSourceRefToDoc('04 §9', BUNDLED_RESEARCH_DOCS), {
    docId: '04-melee',
    sectionHint: '9',
  });
  assert.deepEqual(resolveSourceRefToDoc('07 §1–2, §6', BUNDLED_RESEARCH_DOCS), {
    docId: '07-infinite-flow',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('08 §4', BUNDLED_RESEARCH_DOCS), {
    docId: '08-pcg-kits',
    sectionHint: '4',
  });
  assert.deepEqual(resolveSourceRefToDoc('09 §1, §4', BUNDLED_RESEARCH_DOCS), {
    docId: '09-ai-director',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('10 §1–2', BUNDLED_RESEARCH_DOCS), {
    docId: '10-quest-worldgen',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('11 §1–2, §5', BUNDLED_RESEARCH_DOCS), {
    docId: '11-ai-3d-assets',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('12 §1–2', BUNDLED_RESEARCH_DOCS), {
    docId: '12-perf-budget',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('13 §1–3', BUNDLED_RESEARCH_DOCS), {
    docId: '13-infinite-worlds',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('14 §2', BUNDLED_RESEARCH_DOCS), {
    docId: '14-infinite-buildings',
    sectionHint: '2',
  });
  assert.deepEqual(resolveSourceRefToDoc('15 §1', BUNDLED_RESEARCH_DOCS), {
    docId: '15-infinite-caves',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('16 §3', BUNDLED_RESEARCH_DOCS), {
    docId: '16-camp-dungeon-placement',
    sectionHint: '3',
  });
  assert.deepEqual(resolveSourceRefToDoc('17 §2', BUNDLED_RESEARCH_DOCS), {
    docId: '17-performance-optimization',
    sectionHint: '2',
  });
  assert.deepEqual(resolveSourceRefToDoc('18 §2', BUNDLED_RESEARCH_DOCS), {
    docId: '18-biomes-weather-foliage',
    sectionHint: '2',
  });
  assert.deepEqual(resolveSourceRefToDoc('19 §2', BUNDLED_RESEARCH_DOCS), {
    docId: '19-loot-bloodlines-buildcraft',
    sectionHint: '2',
  });
  assert.deepEqual(resolveSourceRefToDoc('20 §1', BUNDLED_RESEARCH_DOCS), {
    docId: '20-erosion-rivers-tectonics',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('21 §1', BUNDLED_RESEARCH_DOCS), {
    docId: '21-advanced-building-generation',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('22 §2', BUNDLED_RESEARCH_DOCS), {
    docId: '22-engineering-best-practices',
    sectionHint: '2',
  });
  assert.deepEqual(resolveSourceRefToDoc('23 §3', BUNDLED_RESEARCH_DOCS), {
    docId: '23-xianxia-infinite-flow',
    sectionHint: '3',
  });
  assert.deepEqual(resolveSourceRefToDoc('24 §6', BUNDLED_RESEARCH_DOCS), {
    docId: '24-exploration-hunt-design',
    sectionHint: '6',
  });
  assert.deepEqual(resolveSourceRefToDoc('25 §2', BUNDLED_RESEARCH_DOCS), {
    docId: '25-nocturnal-gameplay-loop',
    sectionHint: '2',
  });
  assert.deepEqual(resolveSourceRefToDoc('26 §2', BUNDLED_RESEARCH_DOCS), {
    docId: '26-biome-lighting-sightlines',
    sectionHint: '2',
  });
  assert.deepEqual(resolveSourceRefToDoc('27 §1', BUNDLED_RESEARCH_DOCS), {
    docId: '27-solo-dev-playbook',
    sectionHint: '1',
  });
  assert.deepEqual(resolveSourceRefToDoc('28 §3', BUNDLED_RESEARCH_DOCS), {
    docId: '28-first-person-god-of-war',
    sectionHint: '3',
  });
  assert.deepEqual(resolveSourceRefToDoc('29 §2', BUNDLED_RESEARCH_DOCS), {
    docId: '29-timeline-ai-todo',
    sectionHint: '2',
  });
  assert.deepEqual(resolveSourceRefToDoc('30 §1', BUNDLED_RESEARCH_DOCS), {
    docId: '30-research-crux',
    sectionHint: '1',
  });

  const trellis = ASSET_PIPELINE_MANIFEST.filter((p) => p.tool === 'TRELLIS.2').reduce((s, p) => s + p.modelCount, 0);
  const tripo = ASSET_PIPELINE_MANIFEST.filter((p) => p.tool === 'Tripo3D').reduce((s, p) => s + p.modelCount, 0);
  const trim = ASSET_PIPELINE_MANIFEST.filter((p) => p.tool === 'Procedural + Trim').reduce((s, p) => s + p.modelCount, 0);
  assert.equal(trellis, 140);
  assert.equal(tripo, 30);
  assert.equal(trim, 56);
});

test('generateAdrMarkdown and generateRoadmapGitHubMarkdown output clean GitHub Markdown', () => {
  const adr = generateAdrMarkdown({
    number: 3,
    title: 'Client-Only Hitstop Under Netcode',
    context: 'Global Time.timeScale stalls NGO prediction.',
    decision: 'Freeze local viewmodels only.',
    consequences: 'Preserves server tick sync.',
    dateIso: '2026-11-25',
  });
  assert.equal(adr.filename, 'Docs/ADRs/0003-client-only-hitstop-under-netcode.md');
  assert.ok(adr.content.includes('# ADR-0003: Client-Only Hitstop Under Netcode'));

  const url = buildGitHubNewFileUrl(
    { owner: 'org', repo: 'game', branch: 'main', path: '' },
    adr.filename,
    adr.content,
  );
  assert.ok(url.startsWith('https://github.com/org/game/new/main?'));

  const checklist = generateRoadmapGitHubMarkdown(
    [
      {
        id: 'rm-01',
        priority: 'P0',
        domain: 'Networking',
        recommendation: 'Enforce server authority',
        affectedFiles: ['HealthComponent.cs'],
        effort: 'L',
        sourceRef: '02 §1',
      },
    ],
    { 'rm-01': 'done' },
  );
  assert.ok(checklist.includes('- [x] **[P0 · Effort L]** Enforce server authority'));
});

test('filterLibraryDocs scopes bundled docs to Essential core while keeping local/GitHub docs visible', () => {
  const sampleDocs = [
    ...BUNDLED_RESEARCH_DOCS,
    {
      id: 'local-adr-1',
      githubFilename: 'Docs/ADRs/0001-custom.md',
      sourceUrl: 'local://0001',
      title: 'Local ADR',
      shortTitle: 'Local ADR',
      category: 'Local ADRs',
      summary: 'User note',
      origin: 'local' as const,
    },
  ];

  const essentialOnly = filterLibraryDocs(sampleDocs, 'essential');
  const allDocs = filterLibraryDocs(sampleDocs, 'all');

  assert.equal(BUNDLED_RESEARCH_DOCS[0].id, '30-research-crux');
  assert.equal(essentialOnly.filter((d) => d.origin === 'bundled').length, 8);
  assert.equal(essentialOnly.some((d) => d.id === 'local-adr-1'), true);
  assert.equal(essentialOnly.some((d) => d.id === '02-mmorpg'), false);
  assert.equal(allDocs.length, sampleDocs.length);
});

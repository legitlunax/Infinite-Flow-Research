import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  analyzeDocumentStats,
  extractRoadmapFromMarkdown,
  parseInlineTokens,
  parseMarkdownBlocks,
  searchDocuments,
  slugifyHeading,
} from './markdownParser';
import type { LoadedDocument } from '../types/research';

test('slugifyHeading normalizes GitHub-style anchors', () => {
  assert.equal(slugifyHeading('1. World Structure & POI Density / Pacing'), '1-world-structure-poi-density-pacing');
  assert.equal(slugifyHeading('`Netcode.GameObjects` 2.14.0'), 'netcodegameobjects-2140');
});

test('parseMarkdownBlocks parses headings, tables, code blocks, lists, and task lists', () => {
  const sample = [
    '# Title',
    '',
    'Paragraph with **bold**, `code`, and [link](01_OpenWorld_Design.md).',
    '',
    '| Col A | Col B |',
    '|---|---:|',
    '| Alpha | 42 |',
    '',
    '- [x] Done task',
    '- [ ] Open task',
    '',
    '```csharp',
    'int x = 1;',
    '```',
  ].join('\n');

  const { blocks, headings } = parseMarkdownBlocks(sample);
  assert.equal(headings.length, 1);
  assert.equal(headings[0].id, 'title');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'table');
  if (blocks[2].type === 'table') {
    assert.deepEqual(blocks[2].alignments, ['left', 'right']);
    assert.deepEqual(blocks[2].rows[0], ['Alpha', '42']);
  }
  assert.equal(blocks[3].type, 'list');
  if (blocks[3].type === 'list') {
    assert.equal(blocks[3].items[0].checked, true);
    assert.equal(blocks[3].items[1].checked, false);
  }
  assert.equal(blocks[4].type, 'code');
  if (blocks[4].type === 'code') {
    assert.equal(blocks[4].lang, 'csharp');
    assert.equal(blocks[4].code, 'int x = 1;');
  }
});

test('parseInlineTokens parses links, bold, and code safely', () => {
  const tokens = parseInlineTokens('See **P0** in `CombatMath.cs` via [README](README.md)');
  assert.equal(tokens.some((t) => t.type === 'bold'), true);
  assert.equal(tokens.some((t) => t.type === 'code' && t.text === 'CombatMath.cs'), true);
  assert.equal(tokens.some((t) => t.type === 'link' && t.href === 'README.md'), true);
});

test('extractRoadmapFromMarkdown parses synthesis roadmap (P0-P3) and 29 project risks', () => {
  const synthesisPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/00_ZendaUnity_Synthesis_and_Roadmap_01f09137.md',
  );
  const content = fs.readFileSync(synthesisPath, 'utf8');
  const { items, risks } = extractRoadmapFromMarkdown(content);

  assert.ok(items.length >= 112, `Expected at least 112 roadmap items, got ${items.length}`);
  assert.equal(risks.length, 29, `Expected 29 project risks, got ${risks.length}`);
  assert.equal(items[0].priority, 'P0');
  assert.ok(items.some((item) => item.priority === 'P1'));
  assert.ok(items.some((item) => item.priority === 'P2'));
  assert.ok(items.some((item) => item.priority === 'P3'));
  assert.equal(risks[0].rank, 1);
  assert.ok(risks[0].risk.includes('NGO 2.14.0'));
  assert.equal(risks[28].rank, 29);

  // Verify new research guides 07-26 parse cleanly with expected source counts
  const expectedDocs: [string, number][] = [
    ['07_InfiniteFlow_Progression_and_Extraction_Design.md', 16],
    ['08_Procedural_WorldGen_PCG_and_Modular_Kits.md', 16],
    ['09_AI_Director_Boss_Encounters_and_Squad_Behavior.md', 16],
    ['10_Quest_Driven_WorldGen_Faction_Camps_and_MainGod_Missions.md', 14],
    ['11_AI_3D_Asset_Pipeline_TRELLIS2_vs_Tripo3D.md', 14],
    ['12_Zero_Sacrifice_Performance_Budget_and_Streaming.md', 14],
    ['13_Infinite_Worlds_Multiverse_Catalog_and_Rule_Mutators.md', 14],
    ['14_Infinite_Buildings_Procedural_Interiors_and_Grammar_PCG.md', 12],
    ['15_Infinite_Caves_3D_Noise_Voxels_and_Subterranean_Biomes.md', 12],
    ['16_Camp_and_Dungeon_Placement_Spatial_Solvers_and_Terrain_Fitting.md', 10],
    ['17_Performance_Optimization_Infinite_World_Generation.md', 12],
    ['18_Dynamic_Biomes_Weather_Lighting_and_Procedural_Foliage.md', 12],
    ['19_Procedural_Loot_Itemization_Bloodlines_and_Buildcrafting.md', 10],
    ['20_Advanced_WorldGen_Hydraulic_Erosion_Rivers_and_Tectonics.md', 10],
    ['21_Advanced_Building_Generation_Roofing_Facades_and_Destruction.md', 10],
    ['22_Engineering_Best_Practices_PCG_Architecture_Testing_and_LiveOps.md', 10],
    ['23_Xianxia_Infinite_Flow_Cultivation_Realms_Sects_and_Tribulations.md', 10],
    ['24_Exploration_Hunt_LowVisibility_Biomes_Night_and_Barrier_Design.md', 10],
    ['25_Nocturnal_Gameplay_Loop_Stealth_Lighting_and_EyeShine_Detection.md', 10],
    ['26_Biome_Lighting_and_Sightlines_AntiVista_Fog_and_Canopy_Design.md', 10],
    ['27_Solo_Dev_Simplification_Playbook_MVP_Architecture.md', 6],
    ['28_First_Person_View_God_of_War_Camera_and_Combat_Feel.md', 8],
    ['29_Solo_Dev_Timeline_Todo_Tracker_and_Necessity_Audit.md', 4],
    ['30_The_Crux_of_All_Research_Distilled_Bible.md', 6],
  ];
  for (const [filename, expectedSources] of expectedDocs) {
    const docContent = fs.readFileSync(
      path.resolve(process.cwd(), 'public/assets/aistudio', filename),
      'utf8',
    );
    const stats = analyzeDocumentStats(docContent);
    assert.equal(stats.sourceCount, expectedSources, `Expected ${expectedSources} sources in ${filename}, got ${stats.sourceCount}`);
    assert.ok(stats.headings.length >= 6, `Expected at least 6 headings in ${filename}`);
  }
});

test('searchDocuments finds matching snippets across documents with line numbers', () => {
  const openWorldPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/01_OpenWorld_Design_2cbc0c24.md',
  );
  const content = fs.readFileSync(openWorldPath, 'utf8');
  const stats = analyzeDocumentStats(content);
  const docs: LoadedDocument[] = [
    {
      id: '01-open-world',
      githubFilename: '01_OpenWorld_Design.md',
      sourceUrl: '/assets/aistudio/01_OpenWorld_Design_2cbc0c24.md',
      title: 'Open-World Design',
      shortTitle: '01. Open-World Design',
      category: 'World Systems',
      summary: '',
      origin: 'bundled',
      content,
      ...stats,
    },
  ];

  assert.equal(stats.sourceCount, 36);
  const hits = searchDocuments(docs, 'Gerstner');
  assert.ok(hits.length > 0);
  assert.equal(hits[0].docId, '01-open-world');
  assert.ok(hits[0].snippet.toLowerCase().includes('gerstner'));
});

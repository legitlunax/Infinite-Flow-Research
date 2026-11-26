import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BUNDLED_RESEARCH_DOCS } from '../data/researchCatalog';
import { analyzeDocumentStats } from './markdownParser';
import { buildResearchGraph } from './researchGraph';
import type { LoadedDocument } from '../types/research';

function loadRealBundledDocs(): LoadedDocument[] {
  return BUNDLED_RESEARCH_DOCS.map((meta) => {
    const filePath = path.resolve(
      process.cwd(),
      'public',
      meta.sourceUrl.replace(/^\/+/, ''),
    );
    const content = fs.readFileSync(filePath, 'utf8');
    const stats = analyzeDocumentStats(content);
    return {
      ...meta,
      content,
      ...stats,
    };
  });
}

test('buildResearchGraph extracts real citations and recurring themes across all 34 bundled docs', () => {
  const docs = loadRealBundledDocs();
  const fullGraph = buildResearchGraph(docs, { scope: 'all', edgeMode: 'all' });

  assert.equal(fullGraph.nodes.length, 34);
  assert.ok(fullGraph.links.length >= 40, `Expected rich cross-doc links, got ${fullGraph.links.length}`);
  assert.ok(fullGraph.links.length <= 240, `Expected pruned, readable link density (<= 240), got ${fullGraph.links.length}`);
  assert.ok(fullGraph.stats.citationLinks >= 25, `Expected direct citation links, got ${fullGraph.stats.citationLinks}`);
  assert.ok(fullGraph.stats.recurringThemeCount >= 10, `Expected >= 10 recurring themes, got ${fullGraph.stats.recurringThemeCount}`);

  // The Crux of All Research must connect directly to the core solo docs (24, 25, 26, 27, 28, 29)
  const cruxLinks = fullGraph.links.filter(
    (l) => l.source === '30-research-crux' || l.target === '30-research-crux',
  );
  const cruxNeighbors = new Set(
    cruxLinks.map((l) => (l.source === '30-research-crux' ? l.target : l.source)),
  );
  for (const coreId of [
    '24-exploration-hunt-design',
    '25-nocturnal-gameplay-loop',
    '26-biome-lighting-sightlines',
    '27-solo-dev-playbook',
    '28-first-person-god-of-war',
    '29-timeline-ai-todo',
  ]) {
    assert.equal(cruxNeighbors.has(coreId), true, `Expected 30-research-crux to connect to ${coreId}`);
  }

  // Verify Hazard Lakes & Swamps theme surfaces across docs 24, 26, 27, 29, 30
  const hazardTheme = fullGraph.themes.find((t) => t.id === 'hazard-lakes');
  assert.ok(hazardTheme, 'Expected hazard-lakes theme');
  assert.ok(hazardTheme.docCount >= 4, `Expected >= 4 docs matching hazard-lakes, got ${hazardTheme.docCount}`);
  assert.equal(hazardTheme.docIds.includes('30-research-crux'), true);
  assert.equal(hazardTheme.docIds.includes('24-exploration-hunt-design'), true);
});

test('buildResearchGraph supports Essential scope, edgeMode, and activeThemeId filtering', () => {
  const docs = loadRealBundledDocs();
  const essentialGraph = buildResearchGraph(docs, { scope: 'essential', edgeMode: 'all' });
  assert.equal(essentialGraph.nodes.length, 8);
  assert.ok(essentialGraph.links.length >= 10, 'Expected dense connections among the 8 core docs');

  const citationsOnly = buildResearchGraph(docs, { scope: 'essential', edgeMode: 'citations' });
  assert.ok(citationsOnly.links.length > 0);
  assert.equal(
    citationsOnly.links.every((l) => l.citationCount > 0),
    true,
  );

  const nightThemeGraph = buildResearchGraph(docs, {
    scope: 'all',
    edgeMode: 'all',
    activeThemeId: 'nocturnal-lighting',
  });
  assert.ok(nightThemeGraph.links.length > 0);
  for (const link of nightThemeGraph.links) {
    const src = nightThemeGraph.nodes.find((n) => n.id === link.source);
    const tgt = nightThemeGraph.nodes.find((n) => n.id === link.target);
    assert.ok(src && (src.themeHits['nocturnal-lighting'] ?? 0) > 0);
    assert.ok(tgt && (tgt.themeHits['nocturnal-lighting'] ?? 0) > 0);
  }
});

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BUNDLED_RESEARCH_DOCS } from './data/researchCatalog';
import type {
  GitHubRepoConfig,
  LoadedDocument,
  NavSection,
  ResearchDocMeta,
  RoadmapStatus,
} from './types/research';
import {
  analyzeDocumentStats,
  extractRoadmapFromMarkdown,
} from './utils/markdownParser';
import { MATRIX_REALM_PRESETS } from './utils/spatialMatrix';
import { TopBar } from './components/TopBar';
import { LibraryView } from './components/LibraryView';
import { ResearchInsightsView } from './components/ResearchInsightsView';
import { RoadmapView } from './components/RoadmapView';
import { MatrixLabView } from './components/MatrixLabView';
import { RealmsKitsView } from './components/RealmsKitsView';
import { GitHubSyncModal } from './components/GitHubSyncModal';

const STORAGE_KEYS = {
  theme: 'infinite-flow-theme',
  roadmapStatus: 'infinite-flow-roadmap-status',
  docOverrides: 'infinite-flow-doc-overrides',
  customDocs: 'infinite-flow-custom-docs',
};

interface StoredCustomDoc {
  id: string;
  githubFilename: string;
  title: string;
  shortTitle: string;
  category: string;
  content: string;
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function hydrateDocument(meta: ResearchDocMeta, content: string): LoadedDocument {
  const stats = analyzeDocumentStats(content);
  return {
    ...meta,
    content,
    headings: stats.headings,
    lineCount: stats.lineCount,
    wordCount: stats.wordCount,
    sourceCount: stats.sourceCount,
  };
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('library');
  const [activeDocId, setActiveDocId] = useState<string>(BUNDLED_RESEARCH_DOCS[0].id);
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);
  const [bundledDocs, setBundledDocs] = useState<LoadedDocument[]>([]);
  const [remoteDocs, setRemoteDocs] = useState<LoadedDocument[] | null>(null);
  const [connectedRepo, setConnectedRepo] = useState<GitHubRepoConfig | null>(null);
  const [isGitHubModalOpen, setIsGitHubModalOpen] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.theme) === 'dark';
    } catch {
      return false;
    }
  });

  const [docOverrides, setDocOverrides] = useState<Record<string, string>>(() =>
    readJsonStorage<Record<string, string>>(STORAGE_KEYS.docOverrides, {}),
  );

  const [customDocs, setCustomDocs] = useState<StoredCustomDoc[]>(() =>
    readJsonStorage<StoredCustomDoc[]>(STORAGE_KEYS.customDocs, []),
  );

  const [roadmapStatuses, setRoadmapStatuses] = useState<Record<string, RoadmapStatus>>(() =>
    readJsonStorage<Record<string, RoadmapStatus>>(STORAGE_KEYS.roadmapStatus, {}),
  );

  const [matrixPresetId, setMatrixPresetId] = useState<string>(MATRIX_REALM_PRESETS[0].id);
  const [matrixSeed, setMatrixSeed] = useState<number>(MATRIX_REALM_PRESETS[0].defaultSeed);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Persist user state
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.roadmapStatus, JSON.stringify(roadmapStatuses));
    } catch {
      // Ignore
    }
  }, [roadmapStatuses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.docOverrides, JSON.stringify(docOverrides));
    } catch {
      // Ignore
    }
  }, [docOverrides]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.customDocs, JSON.stringify(customDocs));
    } catch {
      // Ignore
    }
  }, [customDocs]);

  // Load all 9 bundled research markdown files on mount
  useEffect(() => {
    let cancelled = false;
    async function loadBundledArchive() {
      setIsLoadingDocs(true);
      const loaded = await Promise.all(
        BUNDLED_RESEARCH_DOCS.map(async (meta) => {
          try {
            const res = await fetch(meta.sourceUrl);
            const text = res.ok
              ? await res.text()
              : `# ${meta.title}\n\nUnable to load \`${meta.githubFilename}\`.`;
            return hydrateDocument(meta, text);
          } catch {
            return hydrateDocument(
              meta,
              `# ${meta.title}\n\nUnable to load \`${meta.githubFilename}\`.`,
            );
          }
        }),
      );
      if (!cancelled) {
        setBundledDocs(loaded);
        setIsLoadingDocs(false);
      }
    }
    loadBundledArchive();
    return () => {
      cancelled = true;
    };
  }, []);

  // Merge active docs (remote or bundled) with overrides + local/ADR docs
  const activeDocs = useMemo<LoadedDocument[]>(() => {
    const base = remoteDocs ?? bundledDocs;
    const withOverrides = base.map((doc) => {
      const override = docOverrides[doc.id];
      return override !== undefined ? hydrateDocument(doc, override) : doc;
    });

    const hydratedCustom: LoadedDocument[] = customDocs.map((c) =>
      hydrateDocument(
        {
          id: c.id,
          githubFilename: c.githubFilename,
          sourceUrl: '',
          title: c.title,
          shortTitle: c.shortTitle,
          category: c.category,
          summary: 'Local workspace document',
          origin: 'local',
        },
        docOverrides[c.id] ?? c.content,
      ),
    );

    return [...withOverrides, ...hydratedCustom];
  }, [remoteDocs, bundledDocs, docOverrides, customDocs]);

  // Parse roadmap and risks live from the synthesis document
  const { items: roadmapItems, risks: projectRisks } = useMemo(() => {
    const synthesisDoc =
      activeDocs.find((d) => d.id === '00-synthesis') ??
      activeDocs.find((d) => /synthesis|roadmap/i.test(d.githubFilename)) ??
      bundledDocs.find((d) => d.id === '00-synthesis');

    if (!synthesisDoc) {
      return { items: [], risks: [] };
    }
    return extractRoadmapFromMarkdown(synthesisDoc.content);
  }, [activeDocs, bundledDocs]);

  const handleSelectDoc = useCallback((docId: string, anchor?: string) => {
    setActiveDocId(docId);
    setActiveSection('library');
    window.requestAnimationFrame(() => {
      if (anchor) {
        const el = document.getElementById(anchor);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }, []);

  const handleSaveDocContent = useCallback((docId: string, newContent: string) => {
    setDocOverrides((prev) => ({ ...prev, [docId]: newContent }));
  }, []);

  const handleCreateAdrDoc = useCallback(
    (filename: string, title: string, content: string) => {
      const id = `adr-${Date.now()}`;
      const newDoc: StoredCustomDoc = {
        id,
        githubFilename: filename,
        title,
        shortTitle: title.length > 36 ? `${title.slice(0, 35)}…` : title,
        category: 'ADRs & Notes',
        content,
      };
      setCustomDocs((prev) => [...prev, newDoc]);
      setActiveDocId(id);
      setActiveSection('library');
    },
    [],
  );

  const handleCycleRoadmapStatus = useCallback((itemId: string) => {
    setRoadmapStatuses((prev) => {
      const current = prev[itemId] ?? 'open';
      const next: RoadmapStatus =
        current === 'open' ? 'in_progress' : current === 'in_progress' ? 'done' : 'open';
      return { ...prev, [itemId]: next };
    });
  }, []);

  const handleConnectGitHubRepo = useCallback(
    (
      config: GitHubRepoConfig,
      metas: ResearchDocMeta[],
      contents: Record<string, string>,
    ) => {
      const hydrated = metas.map((meta) => hydrateDocument(meta, contents[meta.id] ?? ''));
      setConnectedRepo(config);
      setRemoteDocs(hydrated);
      if (hydrated.length > 0) {
        setActiveDocId(hydrated[0].id);
      }
      setActiveSection('library');
    },
    [],
  );

  const handleRestoreBundled = useCallback(() => {
    setConnectedRepo(null);
    setRemoteDocs(null);
    setActiveDocId(BUNDLED_RESEARCH_DOCS[0].id);
  }, []);

  const handleImportLocalFiles = useCallback(
    (files: { filename: string; content: string }[]) => {
      const additions: StoredCustomDoc[] = files.map((file, idx) => {
        const firstH1 = /^#\s+(.+)$/m.exec(file.content)?.[1]?.trim();
        const baseName = file.filename.replace(/\.(md|markdown|txt)$/i, '');
        return {
          id: `local-${Date.now()}-${idx}`,
          githubFilename: file.filename,
          title: firstH1 || baseName,
          shortTitle: baseName.replace(/_/g, ' '),
          category: 'Imported Markdown',
          content: file.content,
        };
      });
      setCustomDocs((prev) => [...prev, ...additions]);
      if (additions.length > 0) {
        setActiveDocId(additions[0].id);
        setActiveSection('library');
      }
    },
    [],
  );

  const handleLoadRealmInMatrix = useCallback((presetId: string, seed: number) => {
    setMatrixPresetId(presetId);
    setMatrixSeed(seed);
    setActiveSection('matrix');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <div className="min-h-screen bg-[#fafafa] dark:bg-[#0b0f17] text-neutral-900 dark:text-neutral-100 antialiased">
      <TopBar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onOpenGitHubSync={() => setIsGitHubModalOpen(true)}
      />

      {activeSection === 'library' && (
        <LibraryView
          docs={activeDocs}
          activeDocId={activeDocId}
          isLoading={isLoadingDocs}
          connectedRepo={connectedRepo}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onSelectDoc={handleSelectDoc}
          onSaveDocContent={handleSaveDocContent}
          onCreateAdrDoc={handleCreateAdrDoc}
          onOpenGitHubSync={() => setIsGitHubModalOpen(true)}
        />
      )}

      {activeSection === 'insights' && (
        <ResearchInsightsView
          docs={activeDocs}
          darkMode={darkMode}
          onOpenDoc={(docId) => handleSelectDoc(docId)}
        />
      )}

      {activeSection === 'roadmap' && (
        <RoadmapView
          items={roadmapItems}
          risks={projectRisks}
          statuses={roadmapStatuses}
          docs={activeDocs}
          onCycleStatus={handleCycleRoadmapStatus}
          onJumpToDoc={(docId) => handleSelectDoc(docId)}
        />
      )}

      {activeSection === 'matrix' && (
        <MatrixLabView
          presetId={matrixPresetId}
          worldSeed={matrixSeed}
          onSelectPreset={setMatrixPresetId}
          onChangeSeed={setMatrixSeed}
        />
      )}

      {activeSection === 'realms' && (
        <RealmsKitsView onLoadRealmInMatrix={handleLoadRealmInMatrix} />
      )}

      <GitHubSyncModal
        isOpen={isGitHubModalOpen}
        onClose={() => setIsGitHubModalOpen(false)}
        connectedRepo={connectedRepo}
        docs={activeDocs}
        onConnectGitHubRepo={handleConnectGitHubRepo}
        onRestoreBundled={handleRestoreBundled}
        onImportLocalFiles={handleImportLocalFiles}
      />
    </div>
  );
}

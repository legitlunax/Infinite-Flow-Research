import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileEdit,
  FilePlus2,
  Menu,
  Moon,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { GitHubRepoConfig, LoadedDocument } from '../types/research';
import { searchDocuments } from '../utils/markdownParser';
import {
  buildGitHubNewFileUrl,
  filterLibraryDocs,
  generateAdrMarkdown,
  type LibraryScope,
} from '../utils/githubCompat';
import { MarkdownRenderer } from './MarkdownRenderer';

interface LibraryViewProps {
  docs: LoadedDocument[];
  activeDocId: string;
  isLoading: boolean;
  connectedRepo: GitHubRepoConfig | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSelectDoc: (docId: string, anchor?: string) => void;
  onSaveDocContent: (docId: string, newContent: string) => void;
  onCreateAdrDoc: (filename: string, title: string, content: string) => void;
  onOpenGitHubSync: () => void;
}

export function LibraryView({
  docs,
  activeDocId,
  isLoading,
  connectedRepo,
  darkMode,
  onToggleDarkMode,
  onSelectDoc,
  onSaveDocContent,
  onCreateAdrDoc,
  onOpenGitHubSync,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [libraryScope, setLibraryScope] = useState<LibraryScope>('essential');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [copiedDoc, setCopiedDoc] = useState(false);
  const [showAdrComposer, setShowAdrComposer] = useState(false);
  const [adrTitle, setAdrTitle] = useState('');
  const [adrContext, setAdrContext] = useState('');
  const [adrDecision, setAdrDecision] = useState('');
  const [adrConsequences, setAdrConsequences] = useState('');
  const [adrError, setAdrError] = useState('');

  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeDocId) ?? docs[0] ?? null,
    [docs, activeDocId],
  );

  const essentialCount = useMemo(
    () => filterLibraryDocs(docs, 'essential').length,
    [docs],
  );

  const visibleDocs = useMemo(
    () => filterLibraryDocs(docs, libraryScope),
    [docs, libraryScope],
  );

  const groupedDocs = useMemo(() => {
    const groups = new Map<string, LoadedDocument[]>();
    for (const doc of visibleDocs) {
      const list = groups.get(doc.category) ?? [];
      list.push(doc);
      groups.set(doc.category, list);
    }
    return Array.from(groups.entries());
  }, [visibleDocs]);

  const searchHits = useMemo(
    () => searchDocuments(docs, searchQuery),
    [docs, searchQuery],
  );

  const visibleStats = useMemo(() => {
    const lines = visibleDocs.reduce((acc, d) => acc + d.lineCount, 0);
    const sources = visibleDocs.reduce((acc, d) => acc + d.sourceCount, 0);
    return { count: visibleDocs.length, lines, sources };
  }, [visibleDocs]);

  const handleStartEdit = () => {
    if (!activeDoc) return;
    setDraftContent(activeDoc.content);
    setShowAdrComposer(false);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!activeDoc) return;
    onSaveDocContent(activeDoc.id, draftContent);
    setIsEditing(false);
  };

  const handleCopyMarkdown = async () => {
    if (!activeDoc) return;
    try {
      await navigator.clipboard.writeText(activeDoc.content);
      setCopiedDoc(true);
      window.setTimeout(() => setCopiedDoc(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadMarkdown = () => {
    if (!activeDoc) return;
    const blob = new Blob([activeDoc.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeDoc.githubFilename.split('/').pop() || `${activeDoc.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateAdrSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adrTitle.trim()) {
      setAdrError('Enter a clear decision title before creating an ADR.');
      return;
    }
    const existingAdrs = docs.filter((d) => d.githubFilename.includes('Docs/ADRs/')).length;
    const { filename, content } = generateAdrMarkdown({
      number: existingAdrs + 1,
      title: adrTitle,
      context: adrContext,
      decision: adrDecision,
      consequences: adrConsequences,
      dateIso: new Date().toISOString().slice(0, 10),
    });
    onCreateAdrDoc(filename, `ADR-${String(existingAdrs + 1).padStart(4, '0')}: ${adrTitle.trim()}`, content);
    setAdrTitle('');
    setAdrContext('');
    setAdrDecision('');
    setAdrConsequences('');
    setAdrError('');
    setShowAdrComposer(false);
  };

  const handleDocPick = (docId: string, anchor?: string) => {
    const picked = docs.find((d) => d.id === docId);
    if (picked && !picked.essential && picked.origin === 'bundled' && libraryScope === 'essential') {
      setLibraryScope('all');
    }
    setIsEditing(false);
    setShowAdrComposer(false);
    setMobileDrawerOpen(false);
    onSelectDoc(docId, anchor);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Search bar + Essential / Full Archive scope toggle */}
      <div className="p-4 border-b border-neutral-200 dark:border-neutral-800">
        <label htmlFor="library-search" className="sr-only">
          Search research library
        </label>
        <div className="relative">
          <Search
            className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="library-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search all documents..."
            className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div
          role="group"
          aria-label="Library view scope"
          className="mt-2.5 grid grid-cols-2 gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800"
        >
          <button
            type="button"
            onClick={() => setLibraryScope('essential')}
            aria-pressed={libraryScope === 'essential'}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors tabular-nums whitespace-nowrap ${
              libraryScope === 'essential'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            Essential ({essentialCount})
          </button>
          <button
            type="button"
            onClick={() => setLibraryScope('all')}
            aria-pressed={libraryScope === 'all'}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors tabular-nums whitespace-nowrap ${
              libraryScope === 'all'
                ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            Full Archive ({docs.length})
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
          <span>
            {visibleStats.count} {libraryScope === 'essential' ? 'core' : 'docs'} · {visibleStats.lines.toLocaleString()} lines
          </span>
          <span>{visibleStats.sources} sources</span>
        </div>
      </div>

      {/* Search results or categorized document tree */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3.5">
        {searchQuery.trim().length >= 2 ? (
          <div>
            <div className="px-2 mb-2 text-xs font-medium text-neutral-500 dark:text-neutral-400 tabular-nums">
              {searchHits.length} matching lines
            </div>
            {searchHits.length === 0 ? (
              <div className="px-2 py-6 text-sm text-neutral-500 dark:text-neutral-400">
                No matches found for &ldquo;{searchQuery.trim()}&rdquo;.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {searchHits.map((hit, i) => (
                  <li key={`${hit.docId}-${hit.line}-${i}`}>
                    <button
                      type="button"
                      onClick={() => handleDocPick(hit.docId, hit.sectionId || undefined)}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800/70 transition-colors"
                    >
                      <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                        {hit.docTitle}
                      </div>
                      <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums truncate">
                        Line {hit.line} · {hit.sectionTitle}
                      </div>
                      <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-300 line-clamp-2">
                        {hit.snippet}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          groupedDocs.map(([category, categoryDocs]) => (
            <div key={category}>
              <div className="px-2.5 mb-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                {category}
              </div>
              <ul className="space-y-0.5">
                {categoryDocs.map((doc) => {
                  const isCurrent = activeDoc?.id === doc.id && !showAdrComposer;
                  return (
                    <li key={doc.id}>
                      <button
                        type="button"
                        onClick={() => handleDocPick(doc.id)}
                        aria-current={isCurrent ? 'page' : undefined}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors ${
                          isCurrent
                            ? 'bg-blue-50 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300 font-medium'
                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                        }`}
                      >
                        <div className="text-[13px] leading-snug truncate">{doc.shortTitle}</div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums truncate">
                          {doc.lineCount.toLocaleString()} lines
                          {doc.sourceCount > 0 ? ` · ${doc.sourceCount} sources` : ''}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>

      {/* Sidebar workspace utilities */}
      <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
        <button
          type="button"
          onClick={() => {
            setIsEditing(false);
            setShowAdrComposer(true);
            setMobileDrawerOpen(false);
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
        >
          <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New ADR Note</span>
        </button>
        <div className="flex items-center justify-between px-1 pt-1 text-xs text-neutral-500 dark:text-neutral-400">
          <button
            type="button"
            onClick={onOpenGitHubSync}
            className="truncate hover:text-neutral-900 dark:hover:text-neutral-200 transition-colors"
            title="Configure GitHub repository source"
          >
            {connectedRepo ? `${connectedRepo.owner}/${connectedRepo.repo}` : 'Bundled Git Archive'}
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 transition-colors whitespace-nowrap shrink-0"
          >
            {darkMode ? (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1600px] mx-auto flex min-h-[calc(100vh-3.5rem)]">
      {/* Desktop left sidebar */}
      <aside
        aria-label="Research documents"
        className="hidden lg:block w-[272px] shrink-0 border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] sticky top-14 h-[calc(100vh-3.5rem)]"
      >
        {sidebarContent}
      </aside>

      {/* Mobile document drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[290px] max-w-[85vw] bg-white dark:bg-[#0f1520] h-full shadow-xl border-r border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
              <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Research Documents
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close documents menu"
                className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="h-[calc(100%-3rem)]">{sidebarContent}</div>
          </aside>
        </div>
      )}

      {/* Main content area */}
      <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-12 py-6 sm:py-8">
        {/* Mobile drawer trigger */}
        <div className="flex lg:hidden items-center justify-between gap-3 mb-5 pb-3 border-b border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
            <span>Documents ({visibleDocs.length})</span>
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>

        {showAdrComposer ? (
          <section className="max-w-3xl">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  Docs / ADRs / New Architecture Decision Record
                </div>
                <h1 className="mt-1 text-2xl font-bold text-neutral-950 dark:text-white">
                  Create GitHub ADR Document
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setShowAdrComposer(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleCreateAdrSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="adr-title"
                  className="block text-sm font-medium text-neutral-800 dark:text-neutral-200 mb-1.5"
                >
                  Decision Title
                </label>
                <input
                  id="adr-title"
                  type="text"
                  value={adrTitle}
                  onChange={(e) => {
                    setAdrTitle(e.target.value);
                    if (adrError) setAdrError('');
                  }}
                  placeholder="For example: Client-Only Hitstop Under Netcode Authority"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                />
                {adrError && (
                  <p role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                    {adrError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="adr-context"
                  className="block text-sm font-medium text-neutral-800 dark:text-neutral-200 mb-1.5"
                >
                  Context
                </label>
                <textarea
                  id="adr-context"
                  rows={3}
                  value={adrContext}
                  onChange={(e) => setAdrContext(e.target.value)}
                  placeholder="Describe the engineering constraint, performance budget, or Infinite Flow gameplay requirement."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="adr-decision"
                  className="block text-sm font-medium text-neutral-800 dark:text-neutral-200 mb-1.5"
                >
                  Decision
                </label>
                <textarea
                  id="adr-decision"
                  rows={3}
                  value={adrDecision}
                  onChange={(e) => setAdrDecision(e.target.value)}
                  placeholder="State the exact architecture contract, file ownership, or data schema."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="adr-consequences"
                  className="block text-sm font-medium text-neutral-800 dark:text-neutral-200 mb-1.5"
                >
                  Consequences & Verification
                </label>
                <textarea
                  id="adr-consequences"
                  rows={3}
                  value={adrConsequences}
                  onChange={(e) => setAdrConsequences(e.target.value)}
                  placeholder="List trade-offs, rollback criteria, and required EditMode / PlayMode tests."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                >
                  Save ADR to Library
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdrComposer(false)}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        ) : isLoading && !activeDoc ? (
          <div className="max-w-3xl space-y-4 animate-pulse" aria-busy="true">
            <div className="h-4 w-48 bg-neutral-200 dark:bg-neutral-800 rounded" />
            <div className="h-9 w-2/3 bg-neutral-200 dark:bg-neutral-800 rounded" />
            <div className="h-4 w-full bg-neutral-200 dark:bg-neutral-800 rounded" />
            <div className="h-4 w-5/6 bg-neutral-200 dark:bg-neutral-800 rounded" />
            <div className="h-44 w-full bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
          </div>
        ) : !activeDoc ? (
          <div className="max-w-xl py-16 text-center mx-auto">
            <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">
              No Research Document Loaded
            </h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
              Select a document from the sidebar, create a new ADR, or load a GitHub repository.
            </p>
            <button
              type="button"
              onClick={onOpenGitHubSync}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Open GitHub Sync
            </button>
          </div>
        ) : (
          <div className="flex items-start gap-10">
            {/* Article body or split editor */}
            <article className="flex-1 min-w-0 max-w-[820px]">
              {/* Breadcrumb + clean unboxed metadata + actions */}
              <div className="pb-5 mb-6 border-b border-neutral-200 dark:border-neutral-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 font-mono truncate">
                    {activeDoc.category} / {activeDoc.githubFilename}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={handleSaveEdit}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap"
                        >
                          Save Changes
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditing(false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cancel</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleStartEdit}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
                        >
                          <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyMarkdown}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
                        >
                          {copiedDoc ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy .md</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadMarkdown}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Download</span>
                        </button>
                        {connectedRepo && (
                          <a
                            href={
                              activeDoc.githubHtmlUrl ||
                              buildGitHubNewFileUrl(
                                connectedRepo,
                                activeDoc.githubFilename,
                                activeDoc.content,
                              )
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-md hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>GitHub</span>
                          </a>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                  <span>{activeDoc.lineCount.toLocaleString()} lines</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeDoc.wordCount.toLocaleString()} words</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeDoc.headings.length} sections</span>
                  {activeDoc.sourceCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeDoc.sourceCount} cited sources</span>
                    </>
                  )}
                  {activeDoc.origin === 'bundled' && !activeDoc.essential && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-neutral-600 dark:text-neutral-300">Archived deep-dive</span>
                    </>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="space-y-4">
                  <label htmlFor="markdown-editor" className="sr-only">
                    Edit Markdown content
                  </label>
                  <textarea
                    id="markdown-editor"
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    rows={24}
                    className="w-full p-4 font-mono text-xs leading-relaxed rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0d121c] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                  />
                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-3">
                      Live GitHub Markdown Preview
                    </h2>
                    <MarkdownRenderer
                      content={draftContent}
                      availableDocs={docs}
                      onNavigateDoc={handleDocPick}
                    />
                  </div>
                </div>
              ) : (
                <MarkdownRenderer
                  content={activeDoc.content}
                  availableDocs={docs}
                  onNavigateDoc={handleDocPick}
                />
              )}
            </article>

            {/* Right-hand Table of Contents rail */}
            {!isEditing && activeDoc.headings.length > 1 && (
              <aside
                aria-label="On this page"
                className="hidden xl:block w-[220px] shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto"
              >
                <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-3">
                  On This Page
                </div>
                <ul className="space-y-1.5 border-l border-neutral-200 dark:border-neutral-800 pl-3">
                  {activeDoc.headings
                    .filter((h) => h.level <= 3)
                    .map((h) => (
                      <li key={h.id}>
                        <a
                          href={`#${h.id}`}
                          className={`block text-xs leading-snug transition-colors hover:text-blue-700 dark:hover:text-blue-400 ${
                            h.level === 3
                              ? 'pl-2.5 text-neutral-500 dark:text-neutral-400'
                              : 'text-neutral-700 dark:text-neutral-300 font-medium'
                          }`}
                        >
                          {h.text}
                        </a>
                      </li>
                    ))}
                </ul>
              </aside>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FolderGit2,
  GitBranch,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { GitHubRepoConfig, LoadedDocument, ResearchDocMeta } from '../types/research';
import {
  fetchGitHubMarkdownDocs,
  generateGitHubPagesWorkflowYaml,
  generateLibraryReadmeMarkdown,
  parseGitHubRepoInput,
} from '../utils/githubCompat';

interface GitHubSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  connectedRepo: GitHubRepoConfig | null;
  docs: LoadedDocument[];
  onConnectGitHubRepo: (
    config: GitHubRepoConfig,
    docs: ResearchDocMeta[],
    contents: Record<string, string>,
  ) => void;
  onRestoreBundled: () => void;
  onImportLocalFiles: (files: { filename: string; content: string }[]) => void;
}

type ModalTab = 'repo' | 'import' | 'pages';

export function GitHubSyncModal({
  isOpen,
  onClose,
  connectedRepo,
  docs,
  onConnectGitHubRepo,
  onRestoreBundled,
  onImportLocalFiles,
}: GitHubSyncModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('repo');
  const [repoInput, setRepoInput] = useState(
    connectedRepo ? `${connectedRepo.owner}/${connectedRepo.repo}` : '',
  );
  const [branchInput, setBranchInput] = useState(connectedRepo?.branch ?? 'main');
  const [pathInput, setPathInput] = useState(connectedRepo?.path ?? '');
  const [isFetching, setIsFetching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedYaml, setCopiedYaml] = useState(false);

  const workflowYaml = generateGitHubPagesWorkflowYaml();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const parsed = parseGitHubRepoInput(repoInput, branchInput, pathInput);
    if (!parsed.ok) {
      setErrorMsg(parsed.error);
      return;
    }

    setIsFetching(true);
    try {
      const result = await fetchGitHubMarkdownDocs(parsed.config);
      onConnectGitHubRepo(parsed.config, result.docs, result.contents);
      setSuccessMsg(
        `Loaded ${result.docs.length} Markdown files from ${parsed.config.owner}/${parsed.config.repo} (${parsed.config.branch}).`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to fetch Markdown files from GitHub.',
      );
    } finally {
      setIsFetching(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setErrorMsg('');
    setSuccessMsg('');

    const imported: { filename: string; content: string }[] = [];
    for (const file of Array.from(fileList)) {
      if (!/\.(md|markdown|txt)$/i.test(file.name)) continue;
      const content = await file.text();
      imported.push({ filename: file.name, content });
    }

    if (imported.length === 0) {
      setErrorMsg('Select one or more Markdown (.md) files to import.');
      return;
    }

    onImportLocalFiles(imported);
    setSuccessMsg(`Imported ${imported.length} local Markdown file${imported.length > 1 ? 's' : ''} into the library.`);
    e.target.value = '';
  };

  const handleDownloadReadme = () => {
    const readme = generateLibraryReadmeMarkdown(docs);
    const blob = new Blob([readme], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyYaml = async () => {
    try {
      await navigator.clipboard.writeText(workflowYaml);
      setCopiedYaml(true);
      window.setTimeout(() => setCopiedYaml(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-sync-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <GitBranch className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h2
              id="github-sync-title"
              className="text-base font-semibold text-neutral-950 dark:text-white"
            >
              GitHub Sync &amp; Compatibility
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GitHub Sync modal"
            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="GitHub compatibility tools"
          className="flex items-center gap-1 px-6 pt-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40"
        >
          {(
            [
              { id: 'repo', label: 'Connect Public Repo' },
              { id: 'import', label: 'Import Local .md' },
              { id: 'pages', label: 'GitHub Pages & Export' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`px-3.5 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-700 dark:text-blue-400 dark:border-blue-400'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
          {activeTab === 'repo' && (
            <>
              <div className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Load Markdown research documents directly from any public GitHub repository using the GitHub Contents API, or return to the bundled 9-document Infinite Flow archive at any time.
              </div>

              {connectedRepo && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-950/30">
                  <div className="text-xs text-blue-950 dark:text-blue-200">
                    Active source:{' '}
                    <span className="font-mono font-semibold">
                      {connectedRepo.owner}/{connectedRepo.repo}
                    </span>{' '}
                    ({connectedRepo.branch}
                    {connectedRepo.path ? ` · /${connectedRepo.path}` : ''})
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreBundled();
                      setSuccessMsg('Restored the bundled 9-document Infinite Flow research archive.');
                      setErrorMsg('');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-blue-300 dark:border-blue-800 bg-white dark:bg-neutral-900 text-blue-800 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/60"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Restore Bundled Archive</span>
                  </button>
                </div>
              )}

              <form onSubmit={handleConnectSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="gh-repo-input"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1"
                  >
                    GitHub Repository (owner/repo or URL)
                  </label>
                  <input
                    id="gh-repo-input"
                    type="text"
                    value={repoInput}
                    onChange={(e) => {
                      setRepoInput(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="owner/repo or https://github.com/owner/repo"
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="gh-branch-input"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1"
                    >
                      Branch
                    </label>
                    <input
                      id="gh-branch-input"
                      type="text"
                      value={branchInput}
                      onChange={(e) => setBranchInput(e.target.value)}
                      placeholder="main"
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="gh-path-input"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1"
                    >
                      Folder Path (optional)
                    </label>
                    <input
                      id="gh-path-input"
                      type="text"
                      value={pathInput}
                      onChange={(e) => setPathInput(e.target.value)}
                      placeholder="Docs/Research"
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2"
                  >
                    {errorMsg}
                  </p>
                )}

                {successMsg && (
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 rounded-lg px-3 py-2">
                    {successMsg}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={isFetching}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors"
                  >
                    <FolderGit2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isFetching ? 'Syncing from GitHub...' : 'Load Repository Docs'}</span>
                  </button>
                </div>
              </form>
            </>
          )}

          {activeTab === 'import' && (
            <div className="space-y-4">
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Import additional local <code className="font-mono">.md</code> files from your cloned GitHub repository (such as custom ADRs, balance tables, or sprint notes) directly into this workspace.
              </p>

              <label
                htmlFor="local-md-upload"
                className="flex flex-col items-center justify-center gap-2 px-6 py-10 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-neutral-50/70 dark:bg-neutral-900/50 hover:border-blue-500 cursor-pointer transition-colors"
              >
                <Upload className="w-5 h-5 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                  Select Markdown (.md) files from disk
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  Files stay in browser storage and remain exportable for Git commits
                </span>
                <input
                  id="local-md-upload"
                  type="file"
                  accept=".md,.markdown,.txt"
                  multiple
                  onChange={handleFileImport}
                  className="sr-only"
                />
              </label>

              {errorMsg && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {errorMsg}
                </p>
              )}
              {successMsg && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">{successMsg}</p>
              )}
            </div>
          )}

          {activeTab === 'pages' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                    Generate Repository README.md Index
                  </h3>
                  <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                    Downloads a GitHub-ready table of contents covering all {docs.length} active research documents.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadReadme}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download README.md</span>
                </button>
              </div>

              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
                  <span className="text-xs font-mono text-neutral-600 dark:text-neutral-300">
                    .github/workflows/pages.yml
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyYaml}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white"
                  >
                    {copiedYaml ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Copied YAML</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy Workflow</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-4 overflow-x-auto text-xs font-mono leading-relaxed bg-white dark:bg-[#0d121c] text-neutral-800 dark:text-neutral-200">
                  <code>{workflowYaml}</code>
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

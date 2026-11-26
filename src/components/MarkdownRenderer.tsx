import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Link2 } from 'lucide-react';
import {
  parseInlineTokens,
  parseMarkdownBlocks,
  type InlineToken,
  type MarkdownBlock,
} from '../utils/markdownParser';
import { resolveRelativeDocTarget } from '../utils/githubCompat';

interface MarkdownRendererProps {
  content: string;
  availableDocs: { id: string; githubFilename: string }[];
  onNavigateDoc: (docId: string, anchor?: string) => void;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted environments
    }
  };

  return (
    <div className="my-5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0d121c] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-100/70 dark:bg-neutral-900/70">
        <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
          {lang || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          aria-label={`Copy ${lang || 'code'} snippet`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono text-neutral-800 dark:text-neutral-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(
  tokens: InlineToken[],
  availableDocs: { id: string; githubFilename: string }[],
  onNavigateDoc: (docId: string, anchor?: string) => void,
  keyPrefix: string,
) {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text':
        return <span key={key}>{token.text}</span>;
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-neutral-950 dark:text-white">
            {renderInline(token.children, availableDocs, onNavigateDoc, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {renderInline(token.children, availableDocs, onNavigateDoc, key)}
          </em>
        );
      case 'code':
        return (
          <code
            key={key}
            className="px-1.5 py-0.5 text-[13px] font-mono rounded bg-neutral-100 dark:bg-neutral-800/90 text-neutral-900 dark:text-neutral-100 border border-neutral-200/70 dark:border-neutral-700/60"
          >
            {token.text}
          </code>
        );
      case 'math':
        return (
          <code
            key={key}
            className="px-1.5 py-0.5 text-[13px] font-mono italic rounded bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200"
          >
            {token.text}
          </code>
        );
      case 'link': {
        const internal = resolveRelativeDocTarget(token.href, availableDocs);
        if (internal) {
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigateDoc(internal.docId, internal.anchor)}
              className="text-blue-700 dark:text-blue-400 underline decoration-blue-600/40 underline-offset-2 hover:decoration-blue-600 transition-colors font-medium text-left"
            >
              {token.text}
            </button>
          );
        }
        if (token.href.startsWith('file:///')) {
          return (
            <code
              key={key}
              className="px-1.5 py-0.5 text-[13px] font-mono rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200"
              title={token.href}
            >
              {token.text}
            </code>
          );
        }
        const isHttp = /^https?:\/\//i.test(token.href);
        const isHashAnchor = /^#[a-z0-9_-]+$/i.test(token.href);
        const safeHref = isHttp || isHashAnchor ? token.href : '#';
        return (
          <a
            key={key}
            href={safeHref}
            target={isHttp ? '_blank' : undefined}
            rel={isHttp ? 'noopener noreferrer' : undefined}
            className="inline-flex items-baseline gap-0.5 text-blue-700 dark:text-blue-400 underline decoration-blue-600/40 underline-offset-2 hover:decoration-blue-600 transition-colors break-words"
          >
            <span>{token.text}</span>
            {isHttp && (
              <ExternalLink className="w-3 h-3 inline self-center opacity-70 shrink-0" aria-hidden="true" />
            )}
          </a>
        );
      }
    }
  });
}

export function MarkdownRenderer({
  content,
  availableDocs,
  onNavigateDoc,
}: MarkdownRendererProps) {
  const { blocks } = useMemo(() => parseMarkdownBlocks(content), [content]);
  const [copiedAnchor, setCopiedAnchor] = useState<string | null>(null);

  const copyHeadingAnchor = async (id: string) => {
    try {
      const url = `${window.location.origin}${window.location.pathname}#${id}`;
      await navigator.clipboard.writeText(url);
      setCopiedAnchor(id);
      window.setTimeout(() => setCopiedAnchor(null), 1500);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const renderBlock = (block: MarkdownBlock, idx: number) => {
    const key = `blk-${block.line}-${idx}`;
    switch (block.type) {
      case 'heading': {
        const sizeMap: Record<number, string> = {
          1: 'text-2xl sm:text-[30px] font-bold tracking-tight text-neutral-950 dark:text-white mt-2 mb-5 pb-3 border-b border-neutral-200 dark:border-neutral-800',
          2: 'text-xl sm:text-[22px] font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 mt-10 mb-4 pb-2 border-b border-neutral-200/80 dark:border-neutral-800/80',
          3: 'text-base sm:text-lg font-semibold text-neutral-900 dark:text-neutral-100 mt-7 mb-3',
          4: 'text-sm sm:text-base font-semibold text-neutral-800 dark:text-neutral-200 mt-5 mb-2',
        };
        const HeadingTag = (`h${Math.min(4, Math.max(1, block.level))}` as 'h1' | 'h2' | 'h3' | 'h4');
        return (
          <HeadingTag
            key={key}
            id={block.id}
            className={`group scroll-mt-20 flex items-center gap-2 ${sizeMap[block.level] ?? sizeMap[3]}`}
          >
            <span>{block.text}</span>
            <button
              type="button"
              onClick={() => copyHeadingAnchor(block.id)}
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition-opacity p-1 rounded"
              aria-label={`Copy link to ${block.text}`}
              title="Copy section anchor link"
            >
              {copiedAnchor === block.id ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </HeadingTag>
        );
      }

      case 'paragraph':
        return (
          <p
            key={key}
            className="my-3.5 text-[15px] leading-[1.7] text-neutral-700 dark:text-neutral-300"
          >
            {renderInline(block.tokens, availableDocs, onNavigateDoc, key)}
          </p>
        );

      case 'hr':
        return (
          <hr
            key={key}
            className="my-8 border-neutral-200 dark:border-neutral-800"
          />
        );

      case 'code':
        return <CodeBlock key={key} lang={block.lang} code={block.code} />;

      case 'blockquote':
        return (
          <blockquote
            key={key}
            className="my-5 px-4 py-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300"
          >
            {block.lines.map((line, lIdx) => (
              <p key={`${key}-q-${lIdx}`} className={lIdx > 0 ? 'mt-2' : ''}>
                {renderInline(parseInlineTokens(line), availableDocs, onNavigateDoc, `${key}-q-${lIdx}`)}
              </p>
            ))}
          </blockquote>
        );

      case 'list': {
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag
            key={key}
            className={`my-4 space-y-2 text-[15px] leading-[1.65] text-neutral-700 dark:text-neutral-300 ${
              block.ordered ? 'list-decimal pl-6' : 'list-disc pl-6'
            }`}
          >
            {block.items.map((item, iIdx) => {
              const hasTask = typeof item.checked === 'boolean';
              return (
                <li
                  key={`${key}-li-${iIdx}`}
                  className={hasTask ? 'list-none -ml-6 flex items-start gap-2.5' : ''}
                  style={item.indent > 0 && !hasTask ? { marginLeft: `${item.indent * 1.25}rem` } : undefined}
                >
                  {hasTask && (
                    <input
                      type="checkbox"
                      checked={item.checked}
                      readOnly
                      aria-label={item.checked ? 'Completed item' : 'Pending item'}
                      className="mt-1.5 h-3.5 w-3.5 rounded border-neutral-300 dark:border-neutral-700 accent-blue-600 shrink-0"
                    />
                  )}
                  <span className="min-w-0">
                    {renderInline(parseInlineTokens(item.text), availableDocs, onNavigateDoc, `${key}-li-${iIdx}`)}
                  </span>
                </li>
              );
            })}
          </ListTag>
        );
      }

      case 'table':
        return (
          <div
            key={key}
            className="my-6 overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0f1520]"
          >
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/70">
                  {block.headers.map((header, hIdx) => {
                    const align = block.alignments[hIdx] ?? 'left';
                    const alignCls =
                      align === 'right'
                        ? 'text-right'
                        : align === 'center'
                          ? 'text-center'
                          : 'text-left';
                    return (
                      <th
                        key={`${key}-th-${hIdx}`}
                        className={`px-3.5 py-2.5 font-semibold text-xs text-neutral-700 dark:text-neutral-200 whitespace-nowrap ${alignCls}`}
                      >
                        {renderInline(parseInlineTokens(header), availableDocs, onNavigateDoc, `${key}-th-${hIdx}`)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800/80">
                {block.rows.map((row, rIdx) => (
                  <tr
                    key={`${key}-tr-${rIdx}`}
                    className="hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 transition-colors"
                  >
                    {block.headers.map((_, cIdx) => {
                      const align = block.alignments[cIdx] ?? 'left';
                      const alignCls =
                        align === 'right'
                          ? 'text-right tabular-nums font-mono text-xs'
                          : align === 'center'
                            ? 'text-center'
                            : 'text-left';
                      return (
                        <td
                          key={`${key}-td-${rIdx}-${cIdx}`}
                          className={`px-3.5 py-2.5 align-top text-neutral-700 dark:text-neutral-300 leading-relaxed ${alignCls}`}
                        >
                          {renderInline(
                            parseInlineTokens(row[cIdx] ?? ''),
                            availableDocs,
                            onNavigateDoc,
                            `${key}-td-${rIdx}-${cIdx}`,
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  };

  return <div className="min-w-0">{blocks.map((block, idx) => renderBlock(block, idx))}</div>;
}

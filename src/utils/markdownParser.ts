import type {
  HeadingItem,
  LoadedDocument,
  ProjectRisk,
  RoadmapItem,
  RoadmapPriority,
  SearchHit,
} from '../types/research';

export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: InlineToken[] }
  | { type: 'italic'; children: InlineToken[] }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; href: string }
  | { type: 'math'; text: string };

export type MarkdownBlock =
  | { type: 'heading'; level: number; text: string; id: string; line: number }
  | { type: 'paragraph'; tokens: InlineToken[]; line: number }
  | { type: 'code'; lang: string; code: string; line: number }
  | { type: 'hr'; line: number }
  | { type: 'blockquote'; lines: string[]; line: number }
  | {
      type: 'list';
      ordered: boolean;
      items: { text: string; checked?: boolean; indent: number }[];
      line: number;
    }
  | {
      type: 'table';
      headers: string[];
      alignments: ('left' | 'center' | 'right')[];
      rows: string[][];
      line: number;
    };

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function stripMarkdownInline(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\$([^\s$][^$]*?[^\s$])\$/g, '$1')
    .replace(/\\([*_`[\]$|])/g, '$1')
    .trim();
}

export function parseInlineTokens(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === 'text') {
      prev.text += chunk;
    } else {
      tokens.push({ type: 'text', text: chunk });
    }
  };

  while (i < input.length) {
    // CommonMark backslash escape for punctuation (e.g. A\*)
    if (input[i] === '\\' && i + 1 < input.length && /[*_`[\]$|]/.test(input[i + 1])) {
      pushText(input[i + 1]);
      i += 2;
      continue;
    }

    // Inline code
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end > i + 1) {
        tokens.push({ type: 'code', text: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Inline math ($...$) — avoid matching currency like "$50"
    if (input[i] === '$' && input[i + 1] !== '$' && input[i + 1] !== ' ') {
      const end = input.indexOf('$', i + 1);
      if (end > i + 1 && end - i < 140 && input[end - 1] !== ' ') {
        const expr = input.slice(i + 1, end);
        if (/[a-zA-Z\\_^=+\-*/<>()]/.test(expr)) {
          tokens.push({ type: 'math', text: expr });
          i = end + 1;
          continue;
        }
      }
    }

    // Markdown link [label](href)
    if (input[i] === '[') {
      const closeBracket = input.indexOf(']', i + 1);
      if (closeBracket > i + 1 && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen > closeBracket + 2) {
          const label = input.slice(i + 1, closeBracket);
          const href = input.slice(closeBracket + 2, closeParen).trim();
          tokens.push({ type: 'link', text: label, href });
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Bold **...**
    if (input[i] === '*' && input[i + 1] === '*') {
      const end = input.indexOf('**', i + 2);
      if (end > i + 2) {
        tokens.push({
          type: 'bold',
          children: parseInlineTokens(input.slice(i + 2, end)),
        });
        i = end + 2;
        continue;
      }
    }

    // Italic *...*
    if (input[i] === '*' && input[i + 1] !== '*' && input[i + 1] !== ' ') {
      const end = input.indexOf('*', i + 1);
      if (end > i + 1 && input[end - 1] !== ' ') {
        tokens.push({
          type: 'italic',
          children: parseInlineTokens(input.slice(i + 1, end)),
        });
        i = end + 1;
        continue;
      }
    }

    // Bare https:// URL
    if (input.startsWith('https://', i) || input.startsWith('http://', i)) {
      let end = i;
      while (end < input.length && !/[\s)\]>,"']/.test(input[end])) {
        end++;
      }
      let url = input.slice(i, end);
      while (url.endsWith('.') || url.endsWith(',') || url.endsWith(';')) {
        url = url.slice(0, -1);
        end--;
      }
      tokens.push({ type: 'link', text: url, href: url });
      i = end;
      continue;
    }

    pushText(input[i]);
    i++;
  }

  return tokens;
}

function splitTableRow(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  let escaped = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length >= 2 && cells.every((cell) => /^:?-{2,}:?$/.test(cell.replace(/\s+/g, '')));
}

function parseTableAlignments(line: string): ('left' | 'center' | 'right')[] {
  return splitTableRow(line).map((cell) => {
    const clean = cell.replace(/\s+/g, '');
    const starts = clean.startsWith(':');
    const ends = clean.endsWith(':');
    if (starts && ends) return 'center';
    if (ends) return 'right';
    return 'left';
  });
}

export function parseMarkdownBlocks(markdown: string): {
  blocks: MarkdownBlock[];
  headings: HeadingItem[];
} {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  const headings: HeadingItem[] = [];
  const slugCounts = new Map<string, number>();

  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const startLine = i + 1;
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```
      blocks.push({ type: 'code', lang, code: codeLines.join('\n'), line: startLine });
      continue;
    }

    // Display math $$...$$
    if (trimmed.startsWith('$$')) {
      const startLine = i + 1;
      const mathLines: string[] = [];
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        mathLines.push(trimmed.slice(2, -2).trim());
        i++;
      } else {
        const firstRest = trimmed.slice(2).trim();
        if (firstRest) mathLines.push(firstRest);
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          mathLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          const closing = lines[i].trim().slice(0, -2).trim();
          if (closing) mathLines.push(closing);
          i++;
        }
      }
      blocks.push({ type: 'code', lang: 'math', code: mathLines.join('\n'), line: startLine });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr', line: i + 1 });
      i++;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = stripMarkdownInline(headingMatch[2]);
      const baseSlug = slugifyHeading(text) || `section-${i + 1}`;
      const count = slugCounts.get(baseSlug) ?? 0;
      slugCounts.set(baseSlug, count + 1);
      const id = count === 0 ? baseSlug : `${baseSlug}-${count}`;
      headings.push({ id, level, text, line: i + 1 });
      blocks.push({ type: 'heading', level, text, id, line: i + 1 });
      i++;
      continue;
    }

    // GFM Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const startLine = i + 1;
      const headers = splitTableRow(raw);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, alignments, rows, line: startLine });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const startLine = i + 1;
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines, line: startLine });
      continue;
    }

    // Unordered or Ordered List
    const isUnordered = /^(\s*)[-*+]\s+(.+)$/.test(raw);
    const isOrdered = /^(\s*)\d+\.\s+(.+)$/.test(raw);
    if (isUnordered || isOrdered) {
      const startLine = i + 1;
      const ordered = isOrdered;
      const items: { text: string; checked?: boolean; indent: number }[] = [];
      while (i < lines.length) {
        const lineRaw = lines[i];
        const m = ordered
          ? /^(\s*)\d+\.\s+(.+)$/.exec(lineRaw)
          : /^(\s*)[-*+]\s+(.+)$/.exec(lineRaw);
        if (!m) break;
        const indent = Math.floor(m[1].length / 2);
        let itemText = m[2].trim();
        let checked: boolean | undefined;
        const taskMatch = /^\[([ xX])\]\s+(.+)$/.exec(itemText);
        if (taskMatch) {
          checked = taskMatch[1].toLowerCase() === 'x';
          itemText = taskMatch[2];
        }
        items.push({ text: itemText, checked, indent });
        i++;
      }
      blocks.push({ type: 'list', ordered, items, line: startLine });
      continue;
    }

    // Paragraph (coalesce contiguous plain lines)
    const startLine = i + 1;
    const paraLines: string[] = [];
    while (i < lines.length) {
      const l = lines[i];
      const t = l.trim();
      if (
        !t ||
        t.startsWith('```') ||
        t.startsWith('$$') ||
        /^(#{1,4})\s+/.test(t) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(t) ||
        t.startsWith('>') ||
        /^(\s*)[-*+]\s+/.test(l) ||
        /^(\s*)\d+\.\s+/.test(l) ||
        (t.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(t);
      i++;
    }
    blocks.push({
      type: 'paragraph',
      tokens: parseInlineTokens(paraLines.join(' ')),
      line: startLine,
    });
  }

  return { blocks, headings };
}

export function analyzeDocumentStats(content: string): {
  headings: HeadingItem[];
  lineCount: number;
  wordCount: number;
  sourceCount: number;
} {
  const { headings } = parseMarkdownBlocks(content);
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  // Count numbered citations in the "## Sources" section if present
  const sourcesIdx = lines.findIndex((l) => /^##\s+Sources\b/i.test(l.trim()));
  let sourceCount = 0;
  if (sourcesIdx !== -1) {
    for (let i = sourcesIdx + 1; i < lines.length; i++) {
      const t = lines[i].trim();
      if (/^##\s+/.test(t)) break;
      if (/^(\d+\.|\[?\d+\]?)\s+/.test(t)) {
        sourceCount++;
      }
    }
  }

  return {
    headings,
    lineCount: lines.length,
    wordCount: words,
    sourceCount,
  };
}

export function extractRoadmapFromMarkdown(markdown: string): {
  items: RoadmapItem[];
  risks: ProjectRisk[];
} {
  const { blocks } = parseMarkdownBlocks(markdown);
  const items: RoadmapItem[] = [];
  const risks: ProjectRisk[] = [];

  let currentSection = '';
  let currentDomain = 'General';
  let itemIndex = 0;

  for (const block of blocks) {
    if (block.type === 'heading') {
      if (block.level === 2) {
        currentSection = block.text.toLowerCase();
      } else if (block.level === 3) {
        currentDomain = block.text.replace(/^[A-Z]\.\s+/, '').trim();
      }
      continue;
    }

    if (block.type !== 'table') continue;

    const firstHeader = (block.headers[0] ?? '').toLowerCase();
    if (firstHeader === 'priority' && block.headers.length >= 4) {
      for (const row of block.rows) {
        const rawPriority = stripMarkdownInline(row[0] ?? '').toUpperCase();
        const priority: RoadmapPriority =
          rawPriority === 'P0' || rawPriority === 'P1' || rawPriority === 'P2' || rawPriority === 'P3'
            ? rawPriority
            : 'P2';
        const recommendation = stripMarkdownInline(row[1] ?? '');
        const filesRaw = row[2] ?? '';
        const affectedFiles = filesRaw
          .split(',')
          .map((f) => stripMarkdownInline(f))
          .filter(Boolean);
        const effort = stripMarkdownInline(row[3] ?? 'M');
        const sourceRef = stripMarkdownInline(row[4] ?? '');
        if (!recommendation) continue;
        itemIndex++;
        items.push({
          id: `rm-${String(itemIndex).padStart(2, '0')}`,
          priority,
          domain: currentDomain,
          recommendation,
          affectedFiles,
          effort,
          sourceRef,
        });
      }
    } else if (
      (firstHeader === '#' || currentSection.includes('risk')) &&
      block.headers.length >= 4
    ) {
      for (const row of block.rows) {
        const rankNum = parseInt(stripMarkdownInline(row[0] ?? '0'), 10);
        const rawRisk = stripMarkdownInline(row[1] ?? '');
        const sourceMatch = /\(([^)]+)\)\s*$/.exec(rawRisk);
        const risk = sourceMatch ? rawRisk.slice(0, sourceMatch.index).trim() : rawRisk;
        const sourceRef = sourceMatch ? sourceMatch[1] : '';
        const impact = stripMarkdownInline(row[2] ?? '');
        const mitigation = stripMarkdownInline(row[3] ?? '');
        if (!risk || Number.isNaN(rankNum)) continue;
        risks.push({
          rank: rankNum,
          risk,
          sourceRef,
          impact,
          mitigation,
        });
      }
    }
  }

  return { items, risks };
}

export function searchDocuments(docs: LoadedDocument[], rawQuery: string): SearchHit[] {
  const query = rawQuery.trim().toLowerCase();
  if (query.length < 2) return [];

  const hits: SearchHit[] = [];

  for (const doc of docs) {
    const lines = doc.content.replace(/\r\n/g, '\n').split('\n');
    let activeSection = doc.title;
    let activeSectionId = '';
    const docMatches: SearchHit[] = [];

    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line.trim());
      if (headingMatch) {
        activeSection = stripMarkdownInline(headingMatch[2]);
        activeSectionId = slugifyHeading(activeSection);
      }

      const lower = line.toLowerCase();
      const pos = lower.indexOf(query);
      if (pos !== -1) {
        const clean = stripMarkdownInline(line);
        const start = Math.max(0, clean.toLowerCase().indexOf(query) - 48);
        const snippet =
          (start > 0 ? '…' : '') +
          clean.slice(start, start + 150).trim() +
          (start + 150 < clean.length ? '…' : '');
        docMatches.push({
          docId: doc.id,
          docTitle: doc.shortTitle,
          githubFilename: doc.githubFilename,
          line: idx + 1,
          sectionTitle: activeSection,
          sectionId: activeSectionId,
          snippet,
          matchCount: 1,
        });
      }
    }

    if (docMatches.length > 0) {
      // Keep top 4 hits per document, tagged with total count in that doc
      const totalInDoc = docMatches.length;
      for (const hit of docMatches.slice(0, 4)) {
        hits.push({ ...hit, matchCount: totalInDoc });
      }
    }
  }

  return hits.sort((a, b) => b.matchCount - a.matchCount).slice(0, 40);
}

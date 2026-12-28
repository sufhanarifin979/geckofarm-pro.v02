import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Code,
  List,
  ListOrdered,
  Quote,
  Minus,
  Table2,
  RemoveFormatting,
  Undo2,
  Redo2,
  Maximize2,
  Minimize2
} from 'lucide-react';

interface RichTextGuideEditorProps {
  value: string;
  onChange: (nextMarkdown: string) => void;
  placeholder?: string;
}

type BlockStyleValue = 'p' | 'h2' | 'h3' | 'blockquote';

/**
 * Safely parses inline Markdown (**bold**, *italic*, ***bold+italic***, `code`, [label](url))
 * into real DOM nodes using document.createElement / createTextNode (never innerHTML).
 */
function appendInlineNodes(parent: HTMLElement, text: string): void {
  const pattern = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|(?<!\*)\*(?!\*)[^*\n]+(?<!\*)\*(?!\*)|`[^`\n]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const token = match[0];

    if (token.startsWith('***') && token.endsWith('***')) {
      const strong = document.createElement('strong');
      const em = document.createElement('em');
      em.textContent = token.slice(3, -3);
      strong.appendChild(em);
      parent.appendChild(strong);
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      const strong = document.createElement('strong');
      appendInlineNodes(strong, token.slice(2, -2));
      parent.appendChild(strong);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      const em = document.createElement('em');
      appendInlineNodes(em, token.slice(1, -1));
      parent.appendChild(em);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      parent.appendChild(code);
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)$/);
      if (linkMatch) {
        const a = document.createElement('a');
        a.href = linkMatch[2];
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = linkMatch[1];
        parent.appendChild(a);
      } else {
        parent.appendChild(document.createTextNode(token));
      }
    } else {
      parent.appendChild(document.createTextNode(token));
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map(cell => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

/**
 * Safely hydrates Markdown string into DOM nodes inside the contentEditable container.
 * Uses strictly createElement / createTextNode — zero innerHTML / zero XSS risk.
 */
export function buildDomFromMarkdown(markdown: string, container: HTMLElement): void {
  container.replaceChildren();
  const normalized = (markdown || '').replace(/\r\n/g, '\n');
  if (!normalized.trim()) {
    const p = document.createElement('p');
    p.appendChild(document.createElement('br'));
    container.appendChild(p);
    return;
  }

  const lines = normalized.split('\n');
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    // Blank line
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      container.appendChild(document.createElement('hr'));
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const tag = level <= 2 ? 'h2' : 'h3';
      const el = document.createElement(tag);
      appendInlineNodes(el, headingMatch[2].trim());
      container.appendChild(el);
      i += 1;
      continue;
    }

    // GFM Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(lines[i]);
      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const headerRow = document.createElement('tr');
      headers.forEach(h => {
        const th = document.createElement('th');
        appendInlineNodes(th, h);
        headerRow.appendChild(th);
      });
      thead.appendChild(headerRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|')) {
        const cells = splitTableRow(lines[i]);
        const tr = document.createElement('tr');
        const colCount = Math.max(headers.length, cells.length);
        for (let c = 0; c < colCount; c += 1) {
          const td = document.createElement('td');
          appendInlineNodes(td, cells[c] ?? '');
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
        i += 1;
      }
      table.appendChild(tbody);
      container.appendChild(table);
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const bq = document.createElement('blockquote');
      quoteLines.forEach((ql, idx) => {
        if (idx > 0) bq.appendChild(document.createElement('br'));
        appendInlineNodes(bq, ql);
      });
      container.appendChild(bq);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const ul = document.createElement('ul');
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        appendInlineNodes(li, lines[i].trim().replace(/^[-*+]\s+/, ''));
        ul.appendChild(li);
        i += 1;
      }
      container.appendChild(ul);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const ol = document.createElement('ol');
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        appendInlineNodes(li, lines[i].trim().replace(/^\d+\.\s+/, ''));
        ol.appendChild(li);
        i += 1;
      }
      container.appendChild(ol);
      continue;
    }

    // Paragraph (join consecutive plain lines with line break)
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^>\s?/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
    ) {
      pLines.push(lines[i].trimEnd());
      i += 1;
    }
    const p = document.createElement('p');
    pLines.forEach((pl, idx) => {
      if (idx > 0) p.appendChild(document.createElement('br'));
      appendInlineNodes(p, pl);
    });
    container.appendChild(p);
  }
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === 'br') return '\n';

  const inner = Array.from(el.childNodes).map(serializeInline).join('');
  if (!inner && tag !== 'img') return '';

  if (tag === 'strong' || tag === 'b') {
    const trimmed = inner.trim();
    if (!trimmed) return inner;
    const lead = inner.match(/^\s*/)?.[0] || '';
    const trail = inner.match(/\s*$/)?.[0] || '';
    return `${lead}**${trimmed}**${trail}`;
  }

  if (tag === 'em' || tag === 'i') {
    const trimmed = inner.trim();
    if (!trimmed) return inner;
    const lead = inner.match(/^\s*/)?.[0] || '';
    const trail = inner.match(/\s*$/)?.[0] || '';
    return `${lead}*${trimmed}*${trail}`;
  }

  if (tag === 'code') {
    const raw = (el.textContent || '').replace(/`/g, '');
    return raw ? `\`${raw}\`` : '';
  }

  if (tag === 'a') {
    const href = el.getAttribute('href') || '';
    const safeHref = /^(https?:\/\/|\/)/.test(href) ? href : '';
    return safeHref ? `[${inner.trim() || safeHref}](${safeHref})` : inner;
  }

  if (tag === 'span') {
    let result = inner;
    const style = el.style;
    const weight = style?.fontWeight || '';
    const isBold = weight === 'bold' || Number(weight) >= 600;
    const isItalic = style?.fontStyle === 'italic';
    const trimmed = result.trim();
    if (trimmed) {
      const lead = result.match(/^\s*/)?.[0] || '';
      const trail = result.match(/\s*$/)?.[0] || '';
      if (isBold && isItalic) result = `${lead}***${trimmed}***${trail}`;
      else if (isBold) result = `${lead}**${trimmed}**${trail}`;
      else if (isItalic) result = `${lead}*${trimmed}*${trail}`;
    }
    return result;
  }

  return inner;
}

function serializeTable(table: HTMLTableElement): string {
  const rows: string[][] = [];
  let hasHeaderRow = false;

  const thead = table.querySelector('thead');
  if (thead) {
    thead.querySelectorAll('tr').forEach(tr => {
      const cells = Array.from(tr.querySelectorAll('th, td')).map(cell =>
        serializeInline(cell).replace(/\n+/g, ' ').replace(/\|/g, '\\|').trim()
      );
      if (cells.length > 0) {
        rows.push(cells);
        hasHeaderRow = true;
      }
    });
  }

  const bodyRows = table.querySelectorAll('tbody tr');
  const targetRows = bodyRows.length > 0 ? Array.from(bodyRows) : Array.from(table.querySelectorAll('tr')).filter(tr => !tr.closest('thead'));
  targetRows.forEach(tr => {
    const cells = Array.from(tr.querySelectorAll('th, td')).map(cell =>
      serializeInline(cell).replace(/\n+/g, ' ').replace(/\|/g, '\\|').trim()
    );
    if (cells.length > 0) rows.push(cells);
  });

  if (rows.length === 0) return '';
  const colCount = Math.max(...rows.map(r => r.length));
  const pad = (r: string[]) => Array.from({ length: colCount }, (_, idx) => r[idx] || '');

  const header = pad(rows[0]);
  const sep = Array.from({ length: colCount }, () => '---');
  const data = (hasHeaderRow ? rows.slice(1) : rows.slice(1)).map(pad);

  const lines = [
    `| ${header.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...data.map(r => `| ${r.join(' | ')} |`)
  ];
  return lines.join('\n');
}

/**
 * Serializes the contentEditable DOM cleanly back to Markdown compatible with ReactMarkdown + remark-gfm.
 */
export function serializeDomToMarkdown(container: HTMLElement): string {
  const blocks: string[] = [];

  const handleBlock = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent || '').replace(/\u00a0/g, ' ').trim();
      if (text) blocks.push(text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'hr') {
      blocks.push('---');
      return;
    }

    if (tag === 'h1' || tag === 'h2') {
      const content = serializeInline(el).replace(/\n+/g, ' ').trim();
      if (content) blocks.push(`## ${content}`);
      return;
    }

    if (tag === 'h3' || tag === 'h4') {
      const content = serializeInline(el).replace(/\n+/g, ' ').trim();
      if (content) blocks.push(`### ${content}`);
      return;
    }

    if (tag === 'blockquote') {
      const content = serializeInline(el).trim();
      if (content) {
        blocks.push(
          content
            .split('\n')
            .map(l => `> ${l.trim()}`)
            .join('\n')
        );
      }
      return;
    }

    if (tag === 'ul') {
      const items = Array.from(el.children)
        .filter(c => c.tagName.toLowerCase() === 'li')
        .map(li => serializeInline(li).replace(/\n+/g, ' ').trim())
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push(items.map(item => `* ${item}`).join('\n'));
      }
      return;
    }

    if (tag === 'ol') {
      const items = Array.from(el.children)
        .filter(c => c.tagName.toLowerCase() === 'li')
        .map(li => serializeInline(li).replace(/\n+/g, ' ').trim())
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push(items.map((item, idx) => `${idx + 1}. ${item}`).join('\n'));
      }
      return;
    }

    if (tag === 'table') {
      const md = serializeTable(el as HTMLTableElement);
      if (md) blocks.push(md);
      return;
    }

    if (tag === 'div' || tag === 'p') {
      // Unwrap nested block elements produced by some browsers during paste
      const hasBlockChildren = Array.from(el.children).some(c =>
        ['p', 'div', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'blockquote', 'table', 'hr'].includes(
          c.tagName.toLowerCase()
        )
      );
      if (hasBlockChildren) {
        Array.from(el.childNodes).forEach(handleBlock);
        return;
      }
      const content = serializeInline(el).replace(/\n{3,}/g, '\n\n').trim();
      if (content) blocks.push(content);
      return;
    }

    const fallback = serializeInline(el).trim();
    if (fallback) blocks.push(fallback);
  };

  Array.from(container.childNodes).forEach(handleBlock);
  return blocks.join('\n\n').trim();
}

export default function RichTextGuideEditor({
  value,
  onChange,
  placeholder = 'Mulai tulis materi panduan di sini...'
}: RichTextGuideEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [blockStyle, setBlockStyle] = useState<BlockStyleValue>('p');
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    ul: false,
    ol: false
  });
  const [isEmpty, setIsEmpty] = useState(!value.trim());

  // Hydrate editor DOM when external value changes (e.g., opening a different guide)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (lastEmittedRef.current === value) return;
    buildDomFromMarkdown(value, el);
    lastEmittedRef.current = value;
    setIsEmpty(!value.trim());
  }, [value]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const md = serializeDomToMarkdown(el);
    lastEmittedRef.current = md;
    setIsEmpty(!md.trim());
    onChange(md);
  };

  const syncToolbarState = () => {
    const sel = window.getSelection();
    if (!sel || !editorRef.current || !editorRef.current.contains(sel.anchorNode)) return;

    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList')
      });

      const node = sel.anchorNode?.nodeType === Node.ELEMENT_NODE
        ? (sel.anchorNode as HTMLElement)
        : sel.anchorNode?.parentElement;
      const blockEl = node?.closest('h1, h2, h3, h4, blockquote, p, div');
      const tag = blockEl?.tagName.toLowerCase();
      if (tag === 'h1' || tag === 'h2') setBlockStyle('h2');
      else if (tag === 'h3' || tag === 'h4') setBlockStyle('h3');
      else if (tag === 'blockquote') setBlockStyle('blockquote');
      else setBlockStyle('p');
    } catch {
      // Ignore selection query errors in unsupported contexts
    }
  };

  const execCommand = (command: string, commandValue?: string) => {
    editorRef.current?.focus();
    try {
      document.execCommand(command, false, commandValue);
    } catch {
      // Fallback ignored
    }
    emitChange();
    syncToolbarState();
  };

  const handleStyleChange = (nextStyle: BlockStyleValue) => {
    editorRef.current?.focus();
    const tag = nextStyle === 'p' ? 'P' : nextStyle.toUpperCase();
    execCommand('formatBlock', tag);
    setBlockStyle(nextStyle);
  };

  const handleInlineCode = () => {
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!editorRef.current?.contains(range.commonAncestorContainer)) return;

    const selectedText = range.toString();
    if (!selectedText) return;
    const codeEl = document.createElement('code');
    codeEl.textContent = selectedText;
    range.deleteContents();
    range.insertNode(codeEl);
    range.setStartAfter(codeEl);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    emitChange();
  };

  const handleInsertTable = () => {
    editorRef.current?.focus();
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const hRow = document.createElement('tr');
    ['Istilah', 'Penjelasan'].forEach(label => {
      const th = document.createElement('th');
      th.textContent = label;
      hRow.appendChild(th);
    });
    thead.appendChild(hRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (let r = 0; r < 2; r += 1) {
      const tr = document.createElement('tr');
      for (let c = 0; c < 2; c += 1) {
        const td = document.createElement('td');
        td.textContent = r === 0 && c === 0 ? 'Contoh' : 'Isi di sini';
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      const anchorBlock =
        (range.startContainer.nodeType === Node.ELEMENT_NODE
          ? (range.startContainer as HTMLElement)
          : range.startContainer.parentElement
        )?.closest('p, h2, h3, blockquote, ul, ol, table');
      if (anchorBlock && anchorBlock.parentElement === editorRef.current) {
        anchorBlock.insertAdjacentElement('afterend', table);
      } else {
        editorRef.current?.appendChild(table);
      }
    } else {
      editorRef.current?.appendChild(table);
    }

    const afterP = document.createElement('p');
    afterP.appendChild(document.createElement('br'));
    table.insertAdjacentElement('afterend', afterP);
    emitChange();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain');

    let cleanMd = '';
    if (html) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      // Remove script/style noise from pasted Word/Web HTML
      doc.querySelectorAll('script, style, meta, link').forEach(n => n.remove());
      cleanMd = serializeDomToMarkdown(doc.body);
    } else {
      cleanMd = plain;
    }

    if (!cleanMd) return;

    // Insert plain text cleanly if it has no Markdown structure; otherwise rebuild safely into a fragment
    const temp = document.createElement('div');
    buildDomFromMarkdown(cleanMd, temp);

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    range.deleteContents();

    if (temp.childNodes.length === 1 && temp.firstChild?.nodeName === 'P') {
      const frag = document.createDocumentFragment();
      while (temp.firstChild.firstChild) {
        frag.appendChild(temp.firstChild.firstChild);
      }
      range.insertNode(frag);
      range.collapse(false);
    } else {
      const frag = document.createDocumentFragment();
      while (temp.firstChild) {
        frag.appendChild(temp.firstChild);
      }
      range.insertNode(frag);
      range.collapse(false);
    }
    emitChange();
  };

  const btnClass = (active = false) =>
    `min-w-[36px] min-h-[36px] px-2 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
      active
        ? 'bg-emerald-600 text-white'
        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
    }`;

  const editorBodyClass = [
    'w-full px-5 sm:px-7 py-5 outline-none text-[15px] leading-relaxed',
    'text-slate-800 dark:text-slate-100 overflow-y-auto',
    expanded ? 'flex-1 min-h-0' : 'min-h-[420px] sm:min-h-[520px] max-h-[65vh]',
    '[&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_h2]:dark:text-white [&_h2]:mt-5 [&_h2]:mb-2.5 [&_h2]:leading-snug',
    '[&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:dark:text-slate-100 [&_h3]:mt-4 [&_h3]:mb-2',
    '[&_p]:my-2.5',
    '[&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-3 [&_ul]:space-y-1.5',
    '[&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-3 [&_ol]:space-y-1.5',
    '[&_blockquote]:border-l-4 [&_blockquote]:border-emerald-500 [&_blockquote]:bg-emerald-50/60 [&_blockquote]:dark:bg-emerald-950/30 [&_blockquote]:px-4 [&_blockquote]:py-2.5 [&_blockquote]:my-3.5 [&_blockquote]:rounded-r-xl [&_blockquote]:text-slate-700 [&_blockquote]:dark:text-slate-200 [&_blockquote]:italic',
    '[&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:bg-slate-200/80 [&_code]:dark:bg-slate-700 [&_code]:text-[13px] [&_code]:font-mono',
    '[&_a]:text-emerald-700 [&_a]:dark:text-emerald-400 [&_a]:underline',
    '[&_hr]:my-5 [&_hr]:border-slate-300 [&_hr]:dark:border-slate-700',
    '[&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_table]:text-sm',
    '[&_th]:border [&_th]:border-slate-300 [&_th]:dark:border-slate-600 [&_th]:bg-slate-100 [&_th]:dark:bg-slate-700/80 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-bold',
    '[&_td]:border [&_td]:border-slate-200 [&_td]:dark:border-slate-700 [&_td]:px-3 [&_td]:py-2 [&_td]:align-top'
  ].join(' ');

  return (
    <div
      className={
        expanded
          ? 'fixed inset-3 sm:inset-6 z-[210] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-2xl overflow-hidden'
          : 'rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col'
      }
    >
      {/* Word-Style Formatting Toolbar */}
      <div
        className="flex flex-wrap items-center gap-1 p-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/90 shrink-0"
        onMouseDown={e => {
          // Keep text selection alive when clicking toolbar buttons (allow select dropdown normally)
          if ((e.target as HTMLElement).tagName !== 'SELECT' && (e.target as HTMLElement).tagName !== 'OPTION') {
            e.preventDefault();
          }
        }}
      >
        {/* Text Style Dropdown */}
        <select
          aria-label="Pilih gaya teks"
          value={blockStyle}
          onChange={e => handleStyleChange(e.target.value as BlockStyleValue)}
          className="h-[36px] px-2.5 pr-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 cursor-pointer"
        >
          <option value="p">Paragraf Normal</option>
          <option value="h2">Subjudul Besar (H2)</option>
          <option value="h3">Subjudul Kecil (H3)</option>
          <option value="blockquote">Kutipan / Catatan</option>
        </select>

        <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" aria-hidden="true" />

        <button
          type="button"
          title="Tebal (Ctrl+B)"
          aria-label="Tebal"
          onClick={() => execCommand('bold')}
          className={btnClass(activeFormats.bold)}
        >
          <Bold size={16} />
        </button>

        <button
          type="button"
          title="Miring (Ctrl+I)"
          aria-label="Miring"
          onClick={() => execCommand('italic')}
          className={btnClass(activeFormats.italic)}
        >
          <Italic size={16} />
        </button>

        <button
          type="button"
          title="Tandai Istilah / Kode"
          aria-label="Tandai istilah"
          onClick={handleInlineCode}
          className={btnClass(false)}
        >
          <Code size={16} />
        </button>

        <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" aria-hidden="true" />

        <button
          type="button"
          title="Daftar Poin"
          aria-label="Daftar poin"
          onClick={() => execCommand('insertUnorderedList')}
          className={btnClass(activeFormats.ul)}
        >
          <List size={16} />
        </button>

        <button
          type="button"
          title="Daftar Nomor"
          aria-label="Daftar nomor"
          onClick={() => execCommand('insertOrderedList')}
          className={btnClass(activeFormats.ol)}
        >
          <ListOrdered size={16} />
        </button>

        <button
          type="button"
          title="Blok Kutipan"
          aria-label="Blok kutipan"
          onClick={() => handleStyleChange(blockStyle === 'blockquote' ? 'p' : 'blockquote')}
          className={btnClass(blockStyle === 'blockquote')}
        >
          <Quote size={16} />
        </button>

        <button
          type="button"
          title="Garis Pemisah"
          aria-label="Sisipkan garis pemisah"
          onClick={() => execCommand('insertHorizontalRule')}
          className={btnClass(false)}
        >
          <Minus size={16} />
        </button>

        <button
          type="button"
          title="Sisipkan Tabel 2 Kolom"
          aria-label="Sisipkan tabel"
          onClick={handleInsertTable}
          className={btnClass(false)}
        >
          <Table2 size={16} />
        </button>

        <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" aria-hidden="true" />

        <button
          type="button"
          title="Hapus Format Teks"
          aria-label="Hapus format"
          onClick={() => execCommand('removeFormat')}
          className={btnClass(false)}
        >
          <RemoveFormatting size={16} />
        </button>

        <button
          type="button"
          title="Urungkan (Undo)"
          aria-label="Undo"
          onClick={() => execCommand('undo')}
          className={btnClass(false)}
        >
          <Undo2 size={16} />
        </button>

        <button
          type="button"
          title="Ulangi (Redo)"
          aria-label="Redo"
          onClick={() => execCommand('redo')}
          className={btnClass(false)}
        >
          <Redo2 size={16} />
        </button>

        <button
          type="button"
          title={expanded ? 'Kecilkan Editor' : 'Perbesar Editor (Fokus Menulis)'}
          aria-label={expanded ? 'Kecilkan editor' : 'Perbesar editor'}
          onClick={() => setExpanded(prev => !prev)}
          className={`ml-auto ${btnClass(expanded)} gap-1.5 px-2.5 text-xs font-semibold`}
        >
          {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          <span className="hidden sm:inline">{expanded ? 'Selesai' : 'Perbesar'}</span>
        </button>
      </div>

      {/* Visual Editable Canvas */}
      <div className="relative flex-1 flex flex-col min-h-0">
        {isEmpty && (
          <p className="pointer-events-none select-none absolute top-5 left-5 sm:left-7 text-[15px] text-slate-400">
            {placeholder}
          </p>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Isi Pembelajaran Utama"
          onInput={emitChange}
          onBlur={emitChange}
          onPaste={handlePaste}
          onKeyUp={syncToolbarState}
          onMouseUp={syncToolbarState}
          className={editorBodyClass}
        />
      </div>

      {/* Quiet Footer Tip */}
      <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
        <span>Pilih teks lalu klik gaya di toolbar (seperti Microsoft Word). Format otomatis tersimpan rapi.</span>
        <span className="tabular-nums">
          {value.trim() ? `${value.trim().split(/\s+/).length} kata` : '0 kata'}
        </span>
      </div>
    </div>
  );
}

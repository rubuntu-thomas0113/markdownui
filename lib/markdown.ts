import type { Root } from 'mdast';
import { toString } from 'mdast-util-to-string';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

export type NoteOutlineItem = { id: string; text: string; depth: number };

const parser = unified().use(remarkParse).use(remarkGfm);

/** Keep letters in any language, rather than erasing non-ASCII note titles. */
function headingSlug(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}_-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

function assignHeadingIds(tree: Root): NoteOutlineItem[] {
  const outline: NoteOutlineItem[] = [];
  const used = new Set<string>();

  visit(tree, 'heading', (heading) => {
    const text = toString(heading, { includeHtml: false }).replace(/\s+/g, ' ').trim();
    const base = headingSlug(text);
    let id = base;
    let suffix = 1;
    // Also handle a literal heading such as "Notes-1" colliding with a suffix.
    while (used.has(id)) id = `${base}-${suffix++}`;
    used.add(id);

    heading.data ??= {};
    heading.data.hProperties = { ...heading.data.hProperties, id };
    outline.push({ id, text, depth: heading.depth });
  });

  return outline;
}

/** A remark plugin: one fresh slug namespace for every rendered document. */
export function remarkHeadingIds() {
  return (tree: Root): void => {
    assignHeadingIds(tree);
  };
}

/** Parse actual Markdown headings; fenced code and HTML are never scanned as headings. */
export function getNoteOutline(content: string): NoteOutlineItem[] {
  return assignHeadingIds(parser.parse(content));
}

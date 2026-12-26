import type { Code, Root } from 'mdast';
import { visit } from 'unist-util-visit';

/** mdast omits the last code newline; restore it only when the source actually has one. */
function originalCodeValue(code: Code, source: string): string {
  const start = code.position?.start.offset;
  const end = code.position?.end.offset;
  if (start === undefined || end === undefined || !source) return code.value;
  const raw = source.slice(start, end);
  const opening = /^ {0,3}(`{3,}|~{3,})[^\r\n]*(?:\r\n|\n|\r)/.exec(raw);

  if (!opening) {
    // An indented code block's position ends before its final line ending.
    const ending = /^(\r\n|\n|\r)/.exec(source.slice(end))?.[1] || '';
    return code.value + ending;
  }

  const body = raw.slice(opening[0].length);
  if (!body) return code.value;
  const lastLine = /(?:^|(\r\n|\n|\r))([^\r\n]*)$/.exec(body);
  const fence = opening[1];
  // Containers (a list or quote) may indent/prefix the closing fence.
  const closing = new RegExp(`^[ \\t>]*${fence[0]}{${fence.length},}[ \\t]*$`);
  const ending = lastLine && closing.test(lastLine[2])
    ? lastLine[1] || ''
    : /(\r\n|\n|\r)$/.exec(body)?.[1] || '';
  return code.value + ending;
}

/** Save source before highlighting; never trim meaningful whitespace on copy. */
export function remarkCodeSource() {
  return (tree: Root, file?: { value: unknown }): void => {
    const source = typeof file?.value === 'string' ? file.value : '';
    visit(tree, 'code', (code) => {
      code.data ??= {};
      code.data.hProperties = {
        ...code.data.hProperties,
        'data-code-source': originalCodeValue(code, source),
      };
    });
  };
}

/** Only recognize note/warning markers at the start of a blockquote. */
export function remarkCallouts() {
  return (tree: Root): void => {
    visit(tree, 'blockquote', (quote) => {
      const paragraph = quote.children[0];
      if (paragraph?.type !== 'paragraph') return;
      const first = paragraph.children[0];
      if (first?.type !== 'text') return;
      const marker = /^\[!(NOTE|WARNING)\](?=\s|$)[ \t]*(?:\r?\n)?/i.exec(first.value);
      if (!marker) return;

      quote.data ??= {};
      quote.data.hProperties = {
        ...quote.data.hProperties,
        'data-callout': marker[1].toLowerCase(),
      };
      first.value = first.value.slice(marker[0].length);
      if (!first.value) paragraph.children.shift();
      if (!paragraph.children.length) quote.children.shift();
    });
  };
}

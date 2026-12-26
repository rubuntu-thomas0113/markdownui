import React from 'react';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import type { Root } from 'mdast';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { MarkdownRenderer } from '../components/markdown/MarkdownRenderer';
import { getCodeBlockSource, reactTextContent } from '../components/markdown/CodeBlock';
import { remarkCodeSource } from '../components/markdown/remarkPlugins';
import { getNoteOutline } from '../lib/markdown';

const fixture = readFileSync(new URL('../content/nvidia-stock-info.md', import.meta.url), 'utf8');
const vaultPath = '/home/vincent/Documents/Hermes-Knowledge/rubuntu-obsidian-vault/nvidia-stock-info.md';

function render(content: string) {
  return renderToStaticMarkup(<MarkdownRenderer content={content} />);
}

function text(html: string) {
  return html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
}

function renderedHeadings(html: string) {
  return [...html.matchAll(/<h([1-6])\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)]
    .map((match) => ({ depth: Number(match[1]), id: match[2], text: text(match[3]) }));
}

test('the attached note retains both tables, every quoted price, lists, links, and its inline vault path', () => {
  const html = render(fixture);
  const plain = text(html);
  assert.equal((html.match(/<table\b/g) || []).length, 2);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.equal((html.match(/<h2\b/g) || []).length, 6);
  assert.equal((html.match(/<blockquote\b/g) || []).length, 1);
  assert.equal((html.match(/<ol\b/g) || []).length, 2);
  assert.equal((html.match(/<ul\b/g) || []).length, 2);
  for (const price of ['$148.90', '‑$2.82', '$151.72', '$150.11', '$146.10', '$243.37', '$124.50', '$146.17', '$3.6']) {
    assert.ok(plain.includes(price), `missing original figure: ${price}`);
  }
  assert.ok(plain.includes('Nvidia (NVDA) Stock – A Beginner‑Friendly Overview'));
  assert.ok(plain.includes('77.8 million shares'));
  assert.ok(plain.includes('Stock prices are delayed by a few minutes'));
  assert.match(html, /href="https:\/\/investor\.nvidia\.com"/);
  assert.match(html, /href="https:\/\/finance\.yahoo\.com\/quote\/NVDA\/"/);
  const codes = [...html.matchAll(/<code\b[^>]*>([\s\S]*?)<\/code>/g)];
  assert.equal(codes.length, 1);
  assert.equal(text(codes[0][1]), vaultPath);
  assert.doesNotMatch(html, /<pre\b|aria-label="Copy code"/);
  assert.ok(plain.endsWith('You can open it in Obsidian, add links, tag it, or expand it as you learn more about investing.'));
});

test('the exact note outline matches every rendered heading, including all six H2s', () => {
  const outline = getNoteOutline(fixture);
  assert.equal(outline.filter((heading) => heading.depth === 2).length, 6);
  assert.deepEqual(renderedHeadings(render(fixture)), outline);
});

test('formatted and non-ASCII headings have collision-safe IDs; code fences are not headings', () => {
  const source = [
    '# **Résumé** et `日本語`',
    '## Repeat', '## Repeat', '## Repeat-1', '## Repeat',
    '### 中文 标题', '#### 中文 标题',
    '##### [Linked *heading*](https://example.com)',
    '###### ~~Done~~ ![diagram](diagram.png)',
    '## !!!', '## ???', '## Section',
    '```md', '# Not a heading', '## Repeat', '```',
    'Setext heading\n--------------',
  ].join('\n\n');
  const outline = getNoteOutline(source);
  assert.deepEqual(outline.map(({ id }) => id), [
    'résumé-et-日本語', 'repeat', 'repeat-1', 'repeat-1-1', 'repeat-2',
    '中文-标题', '中文-标题-1', 'linked-heading', 'done-diagram',
    'section', 'section-1', 'section-2', 'setext-heading',
  ]);
  assert.equal(new Set(outline.map(({ id }) => id)).size, outline.length);
  assert.ok(!outline.some(({ text: heading }) => heading === 'Not a heading'));
  // An image's alt is part of the outline's accessible heading text, not HTML textContent.
  const rendered = renderedHeadings(render(source));
  assert.deepEqual(rendered.map(({ id, depth }) => ({ id, depth })), outline.map(({ id, depth }) => ({ id, depth })));
  assert.equal(outline[0].text, 'Résumé et 日本語');
  assert.equal(outline[8].text, 'Done diagram');
  assert.deepEqual(getNoteOutline('## Repeat\n\n## Repeat'), getNoteOutline('## Repeat\n\n## Repeat'));
  assert.deepEqual(getNoteOutline(''), []);
});

test('checked and unchecked GFM tasks keep their actual inputs and rich child content', () => {
  const source = '- [x] **Done** with [source](https://example.com) and `inline`\n- [ ] *Pending* with ~~old~~ text\n  - Nested **detail**';
  const html = render(source);
  const inputs = html.match(/<input\b[^>]*>/g) || [];
  assert.equal(inputs.length, 2);
  assert.match(inputs[0], /type="checkbox"/);
  assert.match(inputs[0], /checked=""/);
  assert.match(inputs[0], /disabled=""/);
  assert.match(inputs[1], /type="checkbox"/);
  assert.doesNotMatch(inputs[1], /\bchecked=/);
  assert.match(inputs[1], /disabled=""/);
  assert.match(html, /<strong\b[^>]*>Done<\/strong>/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(html, /<code\b[^>]*>inline<\/code>/);
  assert.match(html, /<em\b[^>]*>Pending<\/em>/);
  assert.match(html, /<del\b[^>]*>old<\/del>/);
  assert.match(html, /<strong\b[^>]*>detail<\/strong>/);
  assert.doesNotMatch(html, /<pre\b/);
});

test('inline code stays inline; fenced code is highlighted under exactly one pre', () => {
  const html = render('Use `/vault/note.md` here.\n\n```javascript\nconst answer = "<note>";\n  console.log(answer);\n```');
  const blocks = [...html.matchAll(/<pre\b[^>]*>([\s\S]*?)<\/pre>/g)];
  assert.equal(blocks.length, 1);
  assert.doesNotMatch(blocks[0][1], /<pre\b/);
  assert.match(blocks[0][1], /<code\b/);
  assert.match(blocks[0][1], /hljs-keyword/);
  assert.equal(text(blocks[0][1]), 'const answer = "<note>";\n  console.log(answer);\n');
  assert.match(html, /<code\b[^>]*>\/vault\/note\.md<\/code>/);
  assert.equal((html.match(/aria-label="Copy code"/g) || []).length, 1);
  const unknown = render('```not-a-known-language\nplain\n```');
  assert.equal((unknown.match(/<pre\b/g) || []).length, 1);
  const indented = render('    indented code');
  assert.equal((indented.match(/<pre\b/g) || []).length, 1);
});

test('code copy includes all highlighted descendants and preserves parsed source whitespace exactly', () => {
  const children = <code><span className="hljs-keyword">const</span>{' answer = '}<span><span>42</span>{';\n\n  '}</span></code>;
  assert.equal(reactTextContent(children), 'const answer = 42;\n\n  ');
  assert.equal(getCodeBlockSource(undefined, children), 'const answer = 42;\n\n  ');
  const source = '  const answer = 42;\n\n  ';
  assert.equal(getCodeBlockSource({
    type: 'element', tagName: 'pre', properties: {}, children: [{
      type: 'element', tagName: 'code', properties: { 'data-code-source': source }, children: [],
    }],
  }, children), source);

  const tree: Root = { type: 'root', children: [{ type: 'code', lang: 'javascript', value: source }] };
  remarkCodeSource()(tree);
  assert.equal(tree.children[0].data?.hProperties?.['data-code-source'], source);
});

test('clipboard source preserves real terminal newlines, CRLF, blank lines and unterminated fences', () => {
  const cases = [
    ['```js\nconst a = 1;\n```', 'const a = 1;\n'],
    ['```js\nconst a = 1;', 'const a = 1;'],
    ['```js\nconst a = 1;\n', 'const a = 1;\n'],
    ['```js\n  a\n\n```', '  a\n\n'],
    ['```js\r\na\r\nb\r\n```', 'a\r\nb\r\n'],
    ['```\n```', ''],
    ['```\n\n```', '\n'],
    ['~~~~text\na\n~~~~', 'a\n'],
    ['- item\n\n  ```js\n  a\n  ```', 'a\n'],
    ['> ```js\n> a\n> ```', 'a\n'],
    ['    a\n', 'a\n'],
  ];
  for (const [source, expected] of cases) {
    const processor = unified().use(remarkParse).use(remarkCodeSource);
    const tree = processor.runSync(processor.parse(source), source) as Root;
    const values: unknown[] = [];
    visit(tree, 'code', (code) => { values.push(code.data?.hProperties?.['data-code-source']); });
    assert.deepEqual(values, [expected], source);
  }
});

test('paragraphs containing images and links do not contain figures or nested paragraphs', () => {
  const html = render('Before ![A diagram](/diagram.png "Caption") after.\n\n[![Linked image](/other.png)](https://example.com)');
  assert.equal((html.match(/<img\b/g) || []).length, 2);
  assert.doesNotMatch(html, /<figure\b|<figcaption\b/);
  for (const [, body] of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
    assert.doesNotMatch(body, /<p\b|<div\b|<pre\b|<figure\b/);
  }
  assert.match(html, /alt="A diagram"/);
  assert.match(html, /title="Caption"/);
  assert.ok(text(html).includes('Before  after.'));
});

test('note and warning callouts retain emphasis, links, code, multiple paragraphs and lists', () => {
  const source = '> [!NOTE]\n> Keep **rich** [content](https://example.com) and `path`.\n>\n> Another *paragraph*.\n>\n> - A **list** item\n\n> [!WARNING] Keep **warning** content.\n\nOrdinary [!NOTE] text is not a callout.';
  const html = render(source);
  assert.equal((html.match(/data-callout="note"/g) || []).length, 1);
  assert.equal((html.match(/data-callout="warning"/g) || []).length, 1);
  assert.equal((html.match(/<blockquote\b/g) || []).length, 2);
  assert.match(html, /<strong\b[^>]*>rich<\/strong>/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(html, /<code\b[^>]*>path<\/code>/);
  assert.match(html, /<em\b[^>]*>paragraph<\/em>/);
  assert.match(html, /<strong\b[^>]*>list<\/strong>/);
  assert.match(html, /<strong\b[^>]*>warning<\/strong>/);
  assert.ok(text(html).includes('Ordinary [!NOTE] text is not a callout.'));
  assert.doesNotMatch(html, /<p\b[^>]*>\s*<blockquote\b/);
});

test('raw HTML is not executed and unsafe link protocols are not emitted', () => {
  const html = render('<script>alert("unsafe")</script>\n\n<img src=x onerror=alert(1)>\n\nSafe **Markdown** with <span onclick="alert(1)">inline text</span>.\n\n[unsafe](javascript:alert%281%29)');
  assert.doesNotMatch(html, /<script\b|onerror=|onclick=|href="javascript:/i);
  assert.match(html, /<strong\b[^>]*>Markdown<\/strong>/);
  assert.ok(text(html).includes('inline text'));
});

test('standard Markdown preserves ordered starts, nested lists and aligned rich table cells', () => {
  const source = '3. Third\n4. Fourth\n   - Nested *item*\n\n| Left | Right |\n| :--- | ---: |\n| **bold** | [link](https://example.com) and `code` |';
  const html = render(source);
  assert.match(html, /<ol\b[^>]*start="3"/);
  assert.match(html, /<ul\b/);
  assert.match(html, /<em\b[^>]*>item<\/em>/);
  assert.equal((html.match(/<table\b/g) || []).length, 1);
  assert.match(html, /MuiTableCell-alignRight/);
  assert.match(html, /<strong\b[^>]*>bold<\/strong>/);
  assert.match(html, /<code\b[^>]*>code<\/code>/);
  assert.match(html, /role="region" aria-label="Markdown table"/);
});

test('rendering works with light and dark MUI theme tokens without changing note content', () => {
  for (const mode of ['light', 'dark'] as const) {
    const html = renderToStaticMarkup(<ThemeProvider theme={createTheme({ palette: { mode } })}><MarkdownRenderer content={'# Note\n\n> Quote\n\n```js\nconst value = 1;\n```'} /></ThemeProvider>);
    assert.equal(renderedHeadings(html)[0].id, 'note');
    assert.ok(text(html).includes('const value = 1;'));
  }
});

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fetchNoteContent, fetchNotes, type NoteDocument } from '../lib/notes';

const notesBody = readFileSync(new URL('../public/mock/notes.json', import.meta.url), 'utf8');
const mapBody = readFileSync(new URL('../public/mock/storage-map.json', import.meta.url), 'utf8');
const graphqlBody = readFileSync(new URL('../public/mock/markdown/graphql-ai-update.md', import.meta.url), 'utf8');
const nvidiaBytes = readFileSync(new URL('../public/mock/markdown/nvidia-stock-info.md', import.meta.url));
const originalNvidiaBytes = readFileSync(new URL('../content/nvidia-stock-info.md', import.meta.url));
const fixtureNotes = JSON.parse(notesBody) as NoteDocument[];
const graphql = fixtureNotes[0];
const nvidia = fixtureNotes[1];

const expectedGraphql: NoteDocument = {
  filename: 'rubuntu-obsidian-vault/graphql-ai-update.md',
  __v: 0,
  createdAt: '2026-12-23T06:46:07.762Z',
  file: {
    size: 6617,
    extension: 'md',
    contentHash: 'cf14499204f706f8ac91ed69ab5712f0b59fbdbf9e7a78a27c480e6e5d62febd',
    modifiedAt: '2026-11-04T00:26:08.281Z',
  },
  source: { path: '/home/vincent/Documents/Hermes-Knowledge/rubuntu-obsidian-vault/graphql-ai-update.md' },
  status: 'PUBLISHED',
  tags: [],
  updatedAt: '2026-12-23T06:46:07.957Z',
  publishedAt: '2026-12-23T06:46:07.957Z',
  storage: {
    provider: 'local',
    publicId: 'rubuntu-obsidian-vault/graphql-ai-update.md',
    secureUrl: 'file:///home/vincent/projects/obsidian-note-listener/storage_for_obsidian/rubuntu-obsidian-vault/graphql-ai-update.md',
    format: 'md',
  },
};

function response(body: string, contentType = 'application/json', status = 200): Response {
  return new Response(body, { status, headers: { 'Content-Type': contentType } });
}

function json(value: unknown): Response {
  return response(JSON.stringify(value));
}

type Route = () => Response | Promise<Response>;
function mockFetch(overrides: Record<string, Route> = {}) {
  const routes: Record<string, Route> = {
    '/mock/notes.json': () => response(notesBody),
    '/mock/storage-map.json': () => response(mapBody),
    '/mock/markdown/graphql-ai-update.md': () => response(graphqlBody, 'text/markdown; charset=utf-8'),
    '/mock/markdown/nvidia-stock-info.md': () => response(nvidiaBytes.toString('utf8'), 'text/markdown; charset=utf-8'),
    ...overrides,
  };
  const calls: { url: string; signal: AbortSignal | null | undefined }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, signal: init?.signal });
    // No real fetch, no production resolver, and no dynamic filesystem lookup.
    return Object.prototype.hasOwnProperty.call(routes, url)
      ? routes[url]()
      : response('Fixture not found', 'text/plain', 404);
  };
  return { fetcher, calls };
}

function noteWithUrl(secureUrl: string): NoteDocument {
  return { ...graphql, storage: { ...graphql.storage, secureUrl } };
}

function mutate(path: string, value: unknown, remove = false): unknown {
  const record = JSON.parse(JSON.stringify(graphql)) as Record<string, unknown>;
  const keys = path.split('.');
  let target = record;
  for (const key of keys.slice(0, -1)) target = target[key] as Record<string, unknown>;
  if (remove) delete target[keys[keys.length - 1]];
  else target[keys[keys.length - 1]] = value;
  return record;
}

function abortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

test('fetchNotes asynchronously loads the JSON fixture and preserves exact GraphQL metadata', async () => {
  const { fetcher, calls } = mockFetch();
  const result = await fetchNotes({ fetcher });
  assert.equal(result.length, 2);
  assert.deepEqual(result, fixtureNotes);
  assert.deepEqual(result[0], expectedGraphql);
  assert.equal(result[0].storage.secureUrl, expectedGraphql.storage.secureUrl);
  assert.deepEqual(calls.map(({ url }) => url), ['/mock/notes.json']);
});

test('fetchNotes returns drafts and an empty collection without publication filtering', async () => {
  const draft = { ...nvidia, status: 'DRAFT' };
  const { fetcher } = mockFetch({ '/mock/notes.json': () => json([graphql, draft]) });
  assert.deepEqual((await fetchNotes({ fetcher })).map(({ status }) => status), ['PUBLISHED', 'DRAFT']);
  const empty = mockFetch({ '/mock/notes.json': () => json([]) });
  assert.deepEqual(await fetchNotes({ fetcher: empty.fetcher }), []);
});

test('schema requires every document field and nested object', async (t) => {
  const fields = [
    'filename', '__v', 'createdAt', 'file', 'file.size', 'file.extension', 'file.contentHash',
    'file.modifiedAt', 'source', 'source.path', 'status', 'tags', 'updatedAt', 'publishedAt',
    'storage', 'storage.provider', 'storage.publicId', 'storage.secureUrl', 'storage.format',
  ];
  for (const field of fields) {
    await t.test(`missing ${field}`, async () => {
      const { fetcher } = mockFetch({ '/mock/notes.json': () => json([mutate(field, undefined, true)]) });
      await assert.rejects(fetchNotes({ fetcher }), /Invalid metadata/);
    });
  }
});

test('schema rejects wrong types, unsafe numbers, invalid dates, and duplicate filenames', async (t) => {
  const cases: [string, unknown][] = [
    ['filename', 7], ['filename', ''], ['__v', '0'], ['__v', -1], ['__v', 0.5],
    ['file.size', '6617'], ['file.size', -1], ['file.size', 1.5], ['file.size', Number.MAX_SAFE_INTEGER + 1],
    ['file.extension', 2], ['file.contentHash', null], ['file', []], ['source', null], ['source.path', false],
    ['tags', 'graphql'], ['tags', [1]], ['status', false], ['storage', []], ['storage.provider', 1],
    ['storage.publicId', null], ['storage.secureUrl', 123], ['storage.format', false],
    ['createdAt', 1798000000], ['createdAt', 'yesterday'], ['updatedAt', '2026-12-23'],
    ['publishedAt', '2026-13-01T00:00:00.000Z'], ['file.modifiedAt', '2026-02-30T00:00:00.000Z'],
    ['createdAt', '2026-12-23T24:00:00.000Z'],
  ];
  for (const [field, value] of cases) {
    await t.test(`${field}=${JSON.stringify(value)}`, async () => {
      const { fetcher } = mockFetch({ '/mock/notes.json': () => json([mutate(field, value)]) });
      await assert.rejects(fetchNotes({ fetcher }), /Invalid metadata/);
    });
  }
  for (const invalid of [{ notes: fixtureNotes }, null, 'not an array']) {
    const { fetcher } = mockFetch({ '/mock/notes.json': () => json(invalid) });
    await assert.rejects(fetchNotes({ fetcher }), /JSON array/);
  }
  const duplicate = mockFetch({ '/mock/notes.json': () => json([graphql, { ...graphql }]) });
  await assert.rejects(fetchNotes({ fetcher: duplicate.fetcher }), /duplicate filename.*graphql-ai-update/);
});

test('metadata JSON parse, HTML fallback, HTTP, network, and body-read errors are actionable', async () => {
  const malformed = mockFetch({ '/mock/notes.json': () => response('[{"filename":') });
  await assert.rejects(fetchNotes({ fetcher: malformed.fetcher }), /Invalid JSON.*\/mock\/notes.json/);
  const html = mockFetch({ '/mock/notes.json': () => response('<html>app</html>', 'text/html') });
  await assert.rejects(fetchNotes({ fetcher: html.fetcher }), /Expected JSON.*received HTML/);
  const mislabeledHtml = mockFetch({ '/mock/notes.json': () => response('<!doctype html><html>fallback</html>') });
  await assert.rejects(fetchNotes({ fetcher: mislabeledHtml.fetcher }), /Invalid JSON.*fallback/);
  const missing = mockFetch({ '/mock/notes.json': () => response('Not found', 'text/plain', 404) });
  await assert.rejects(fetchNotes({ fetcher: missing.fetcher }), /HTTP 404.*static file/);
  const network = mockFetch({ '/mock/notes.json': () => { throw new TypeError('offline'); } });
  await assert.rejects(fetchNotes({ fetcher: network.fetcher }), /Could not fetch.*offline.*retry/);
  const brokenBody = mockFetch({ '/mock/notes.json': () => new Response(new ReadableStream({
    start(controller) { controller.error(new Error('stream failed')); },
  })) });
  await assert.rejects(fetchNotes({ fetcher: brokenBody.fetcher }), /Could not read.*stream failed.*Retry/);
});

test('GraphQL file URL resolves only through its explicit, visibly honest placeholder mapping', async () => {
  const { fetcher, calls } = mockFetch();
  const before = JSON.stringify(graphql);
  const result = await fetchNoteContent(graphql, { fetcher });
  assert.deepEqual(result, {
    content: graphqlBody,
    resolvedUrl: '/mock/markdown/graphql-ai-update.md',
    isMock: true,
    contentKind: 'placeholder',
  });
  assert.match(result.content, /^# GraphQL AI update\n/);
  assert.match(result.content, /real Markdown was not attached/);
  assert.match(result.content, /metadata is preserved unchanged/);
  assert.match(result.content, /do \*\*not\*\* describe or verify this placeholder/);
  assert.equal(JSON.stringify(graphql), before);
  assert.deepEqual(calls.map(({ url }) => url), ['/mock/storage-map.json', '/mock/markdown/graphql-ai-update.md']);
  assert.ok(!calls.some(({ url }) => url.startsWith('file:') || url.startsWith('/home/')));
});

test('Nvidia content is byte-for-byte the attachment and its fixture metadata uses demo timestamps', async () => {
  assert.deepEqual(nvidiaBytes, originalNvidiaBytes);
  assert.equal(nvidia.file.size, originalNvidiaBytes.byteLength);
  assert.equal(nvidia.file.contentHash, createHash('sha256').update(originalNvidiaBytes).digest('hex'));
  assert.equal(nvidia.source.path, '/home/vincent/Documents/Hermes-Knowledge/rubuntu-obsidian-vault/nvidia-stock-info.md');
  for (const timestamp of [nvidia.createdAt, nvidia.updatedAt, nvidia.publishedAt, nvidia.file.modifiedAt]) {
    assert.equal(timestamp, '2026-12-23T18:00:00.000Z');
  }
  assert.deepEqual(Object.keys(nvidia).sort(), Object.keys(expectedGraphql).sort());
  const { fetcher } = mockFetch();
  const result = await fetchNoteContent(nvidia, { fetcher });
  assert.equal(result.contentKind, 'attachment');
  assert.equal(result.isMock, true);
  assert.equal(result.resolvedUrl, '/mock/markdown/nvidia-stock-info.md');
  assert.deepEqual(Buffer.from(result.content, 'utf8'), originalNvidiaBytes);
});

test('file URLs with missing, malformed, unsafe, or unclassified mappings fail without fallback', async (t) => {
  const invalidMaps: [string, unknown, RegExp][] = [
    ['missing', {}, /No mock storage mapping.*graphql-ai-update/],
    ['array', [], /storage map must be an object/],
    ['null entry', { [graphql.storage.publicId]: null }, /must be an object/],
    ['unclassified', { [graphql.storage.publicId]: { url: '/mock/markdown/a.md' } }, /contentKind/],
    ['remote kind', { [graphql.storage.publicId]: { url: '/mock/markdown/a.md', contentKind: 'remote' } }, /contentKind/],
  ];
  const unsafeUrls = [
    'https://example.test/a.md', '//example.test/a.md', 'file:///home/user/a.md', '/other/a.md',
    '/mock/markdown/../../secret.md', '/mock/markdown/%2e%2e/secret.md', '/mock/markdown/%252e%252e/secret.md',
    '/mock/markdown/a%3f/../../secret.md', '/mock/markdown/a%23/../../secret.md',
    '/mock/markdown/a.md?target=x', '/mock/markdown/a.md#fragment', '/mock/markdown/a.html',
    '/mock/markdown/\\evil.md', '/mock/markdown/%5cevil.md', '/mock/markdown/a%00.md',
  ];
  for (const url of unsafeUrls) invalidMaps.push([url, { [graphql.storage.publicId]: { url, contentKind: 'attachment' } }, /Unsafe mock storage mapping/]);
  for (const [name, value, error] of invalidMaps) {
    await t.test(name, async () => {
      const { fetcher, calls } = mockFetch({ '/mock/storage-map.json': () => json(value) });
      await assert.rejects(fetchNoteContent(graphql, { fetcher }), error);
      assert.deepEqual(calls.map(({ url }) => url), ['/mock/storage-map.json']);
    });
  }
  const malformed = mockFetch({ '/mock/storage-map.json': () => response('{bad') });
  await assert.rejects(fetchNoteContent(graphql, { fetcher: malformed.fetcher }), /Invalid JSON.*storage-map/);
  const missingMapFile = mockFetch({ '/mock/storage-map.json': () => response('missing', 'text/plain', 404) });
  await assert.rejects(fetchNoteContent(graphql, { fetcher: missingMapFile.fetcher }), /storage-map.json.*HTTP 404/);
  const prototypeId = { ...graphql, storage: { ...graphql.storage, publicId: '__proto__' } };
  await assert.rejects(fetchNoteContent(prototypeId, { fetcher: mockFetch().fetcher }), /No mock storage mapping/);
});

test('HTTPS, HTTP, and safe root-relative URLs resolve directly without consulting the map', async (t) => {
  for (const url of ['https://example.test/notes/a.md', 'http://example.test/a.md', '/notes/a.md', '/notes/a.md?version=1#note', '/notes/My%20Note.md']) {
    await t.test(url, async () => {
      const { fetcher, calls } = mockFetch({ [url]: () => response('# Remote note\n', 'text/plain') });
      assert.deepEqual(await fetchNoteContent(noteWithUrl(url), { fetcher }), {
        content: '# Remote note\n', resolvedUrl: url, isMock: false, contentKind: 'remote',
      });
      assert.deepEqual(calls.map(({ url: requested }) => requested), [url]);
    });
  }
});

test('unknown and unsafe storage URL protocols are rejected before any fetch', async (t) => {
  for (const url of [
    'javascript:alert(1)', 'data:text/markdown,hello', 'ftp://example.test/a.md', 'blob:https://example.test/id',
    '//example.test/a.md', '/\\example.test/a.md', '/%2fexample.test/a.md', '/%5cexample.test/a.md',
    '/notes/../secret.md', '/notes/%2e%2e/secret.md', 'notes/a.md', '/home/user/\na.md',
    'https://user:password@example.test/a.md', 'https:example.test/a.md', ' https://example.test/a.md',
  ]) {
    await t.test(JSON.stringify(url), async () => {
      const { fetcher, calls } = mockFetch();
      await assert.rejects(fetchNoteContent(noteWithUrl(url), { fetcher }), /Unsupported or unsafe storage URL/);
      assert.equal(calls.length, 0);
    });
  }
});

test('missing Markdown, failed network, and HTML error/fallback responses are never returned as content', async (t) => {
  const path = '/mock/markdown/graphql-ai-update.md';
  const failures: [string, Route, RegExp][] = [
    ['404', () => response('missing', 'text/plain', 404), /HTTP 404/],
    ['network', () => { throw new Error('offline'); }, /Could not fetch.*offline/],
    ['HTML', () => response('<h1>Error</h1>', 'text/html; charset=utf-8'), /Expected Markdown.*received HTML/],
    ['XHTML', () => response('<html/>', 'application/xhtml+xml'), /Expected Markdown.*received HTML/],
    ['mislabeled HTML', () => response('<!DOCTYPE html><html>app</html>', 'text/plain'), /looks like an HTML document/],
    ['HTML body', () => response(' \n<html><body>app</body></html>', 'text/markdown'), /looks like an HTML document/],
  ];
  for (const [name, route, error] of failures) {
    await t.test(name, async () => {
      const { fetcher } = mockFetch({ [path]: route });
      await assert.rejects(fetchNoteContent(graphql, { fetcher }), error);
    });
  }
});

test('AbortSignal reaches metadata, storage map, and Markdown requests', async () => {
  const controller = new AbortController();
  const { fetcher, calls } = mockFetch();
  await fetchNotes({ signal: controller.signal, fetcher });
  await fetchNoteContent(graphql, { signal: controller.signal, fetcher });
  assert.equal(calls.length, 3);
  assert.ok(calls.every(({ signal }) => signal === controller.signal));
  const direct = mockFetch({ '/notes/a.md': () => response('# Direct', 'text/markdown') });
  await fetchNoteContent(noteWithUrl('/notes/a.md'), { signal: controller.signal, fetcher: direct.fetcher });
  assert.equal(direct.calls[0].signal, controller.signal);
});

test('already-aborted requests never fetch metadata or content', async () => {
  const controller = new AbortController();
  controller.abort();
  const { fetcher, calls } = mockFetch();
  await assert.rejects(fetchNotes({ signal: controller.signal, fetcher }), abortError);
  await assert.rejects(fetchNoteContent(graphql, { signal: controller.signal, fetcher }), abortError);
  assert.equal(calls.length, 0);
});

test('aborting an ignored signal after fetch resolves cannot return stale metadata or content', async (t) => {
  for (const kind of ['metadata', 'mapping', 'markdown'] as const) {
    await t.test(kind, async () => {
      const controller = new AbortController();
      const url = kind === 'metadata' ? '/mock/notes.json'
        : kind === 'mapping' ? '/mock/storage-map.json' : '/mock/markdown/graphql-ai-update.md';
      const { fetcher, calls } = mockFetch({ [url]: async () => {
        await Promise.resolve();
        controller.abort();
        return kind === 'metadata' ? response(notesBody)
          : kind === 'mapping' ? response(mapBody) : response(graphqlBody, 'text/markdown');
      } });
      const request = kind === 'metadata' ? fetchNotes({ fetcher, signal: controller.signal })
        : fetchNoteContent(graphql, { fetcher, signal: controller.signal });
      await assert.rejects(request, abortError);
      assert.equal(calls[calls.length - 1].url, url);
    });
  }
});

test('abort during response-body reads cannot return stale metadata or Markdown', async (t) => {
  for (const kind of ['metadata', 'mapping', 'markdown'] as const) {
    await t.test(kind, async () => {
      const controller = new AbortController();
      const body = kind === 'metadata' ? notesBody : kind === 'mapping' ? mapBody : graphqlBody;
      const url = kind === 'metadata' ? '/mock/notes.json'
        : kind === 'mapping' ? '/mock/storage-map.json' : '/mock/markdown/graphql-ai-update.md';
      const { fetcher } = mockFetch({ [url]: () => {
        const result = response(body, kind === 'markdown' ? 'text/markdown' : 'application/json');
        const readRealBody = result.text.bind(result);
        result.text = async () => {
          const text = await readRealBody();
          controller.abort();
          return text;
        };
        return result;
      } });
      const request = kind === 'metadata' ? fetchNotes({ fetcher, signal: controller.signal })
        : fetchNoteContent(graphql, { fetcher, signal: controller.signal });
      await assert.rejects(request, abortError);
    });
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchNoteContent, fetchNotes, type NoteDocument } from '../lib/notes';
import { resolveCloudinaryRawUrl } from '../lib/server/cloudinary';

const cloudinaryNote: NoteDocument = {
  id: '6b2b6f4bbcdd0473fe8370fb',
  filename: 'rubuntu-obsidian-vault/random_file_1.md',
  __v: 0,
  createdAt: '2026-12-23T06:50:51.604Z',
  file: {
    size: 117,
    extension: 'md',
    contentHash: '69ff76a2a6c3b507bd23ff4ce8e109bef3dce65a1857c2ecf37640892b85c6c6',
    modifiedAt: '2026-12-23T06:50:51.056Z',
  },
  source: { path: '/home/vincent/Documents/Hermes-Knowledge/rubuntu-obsidian-vault/random_file_1.md' },
  status: 'PUBLISHED',
  tags: [],
  updatedAt: '2026-12-23T06:50:52.110Z',
  publishedAt: '2026-12-23T06:50:52.109Z',
  storage: {
    provider: 'cloudinary',
    cloudName: 'yui81sj0',
    publicId: 'notes/rubuntu-obsidian-vault/random_file_1.md',
    secureUrl: 'https://res.cloudinary.com/yui81sj0/raw/upload/v1798008651/notes/rubuntu-obsidian-vault/random_file_1.md',
    version: 1798008651,
    format: 'md',
  },
};

const localNote: NoteDocument = {
  id: '6b2b6e2fbcdd0473fe8370ac',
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

function response(body: string, contentType = 'application/json', status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { 'Content-Type': contentType, ...extraHeaders } });
}

function json(value: unknown, status = 200): Response {
  return response(JSON.stringify(value), 'application/json', status);
}

type Route = () => Response | Promise<Response>;
function mockFetch(overrides: Record<string, Route> = {}) {
  const contentUrl = `/api/notes/content?note=${encodeURIComponent(cloudinaryNote.filename)}`;
  const routes: Record<string, Route> = {
    '/api/notes': () => json([cloudinaryNote, localNote]),
    [contentUrl]: () => response('# Hello from Cloudinary\n', 'text/markdown; charset=utf-8', 200, {
      'X-Content-Kind': 'remote',
      'X-Resolved-Url': cloudinaryNote.storage.secureUrl,
    }),
    ...overrides,
  };
  const calls: { url: string; signal: AbortSignal | null | undefined }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, signal: init?.signal });
    return Object.prototype.hasOwnProperty.call(routes, url)
      ? routes[url]()
      : json({ error: `Not found: ${url}` }, 404);
  };
  return { fetcher, calls, contentUrl };
}

function mutate(path: string, value: unknown, remove = false): unknown {
  const record = JSON.parse(JSON.stringify(cloudinaryNote)) as Record<string, unknown>;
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

test('fetchNotes loads records from /api/notes without filtering by status or provider', async () => {
  const { fetcher, calls } = mockFetch();
  const result = await fetchNotes({ fetcher });
  assert.equal(result.length, 2);
  assert.deepEqual(result, [cloudinaryNote, localNote]);
  assert.deepEqual(calls.map(({ url }) => url), ['/api/notes']);
});

test('fetchNotes allows optional publishedAt, id, cloudName, and version for draft compatibility', async () => {
  const minimal = mutate('publishedAt', undefined, true) as Record<string, unknown>;
  delete minimal.id;
  delete (minimal.storage as Record<string, unknown>).cloudName;
  delete (minimal.storage as Record<string, unknown>).version;
  const draft = { ...minimal, status: 'DRAFT' };
  const { fetcher } = mockFetch({ '/api/notes': () => json([draft]) });
  const result = await fetchNotes({ fetcher });
  assert.equal(result.length, 1);
  assert.equal(result[0].status, 'DRAFT');
  assert.equal(result[0].publishedAt, undefined);
});

test('schema requires core note fields and rejects invalid types, dates, and duplicates', async (t) => {
  const requiredFields = [
    'filename', '__v', 'createdAt', 'file', 'file.size', 'file.extension', 'file.contentHash',
    'file.modifiedAt', 'source', 'source.path', 'status', 'tags', 'updatedAt',
    'storage', 'storage.provider', 'storage.publicId', 'storage.secureUrl', 'storage.format',
  ];
  for (const field of requiredFields) {
    await t.test(`missing ${field}`, async () => {
      const { fetcher } = mockFetch({ '/api/notes': () => json([mutate(field, undefined, true)]) });
      await assert.rejects(fetchNotes({ fetcher }), /Invalid metadata/);
    });
  }
  const cases: [string, unknown][] = [
    ['id', ''], ['filename', 7], ['__v', '0'], ['file.size', -1], ['tags', [1]],
    ['createdAt', 'yesterday'], ['updatedAt', '2026-12-23'], ['publishedAt', '2026-13-01T00:00:00.000Z'],
    ['storage.version', -1], ['storage.cloudName', ''],
  ];
  for (const [field, value] of cases) {
    await t.test(`${field}=${JSON.stringify(value)}`, async () => {
      const { fetcher } = mockFetch({ '/api/notes': () => json([mutate(field, value)]) });
      await assert.rejects(fetchNotes({ fetcher }), /Invalid metadata/);
    });
  }
  const duplicate = mockFetch({ '/api/notes': () => json([cloudinaryNote, { ...cloudinaryNote }]) });
  await assert.rejects(fetchNotes({ fetcher: duplicate.fetcher }), /duplicate filename/);
});

test('fetchNotes surfaces API JSON errors, HTML fallbacks, malformed JSON, and network failures', async () => {
  const apiError = mockFetch({ '/api/notes': () => json({ error: 'Atlas unavailable' }, 500) });
  await assert.rejects(fetchNotes({ fetcher: apiError.fetcher }), /Atlas unavailable/);
  const malformed = mockFetch({ '/api/notes': () => response('[{"filename":') });
  await assert.rejects(fetchNotes({ fetcher: malformed.fetcher }), /Invalid JSON.*\/api\/notes/);
  const html = mockFetch({ '/api/notes': () => response('<html>error</html>', 'text/html') });
  await assert.rejects(fetchNotes({ fetcher: html.fetcher }), /Expected JSON.*received HTML/);
  const network = mockFetch({ '/api/notes': () => { throw new TypeError('offline'); } });
  await assert.rejects(fetchNotes({ fetcher: network.fetcher }), /Could not fetch.*offline/);
});

test('fetchNoteContent fetches encoded filename from /api/notes/content and reads resolution headers', async () => {
  const { fetcher, calls, contentUrl } = mockFetch();
  const result = await fetchNoteContent(cloudinaryNote, { fetcher });
  assert.deepEqual(result, {
    content: '# Hello from Cloudinary\n',
    resolvedUrl: cloudinaryNote.storage.secureUrl,
    isMock: false,
    contentKind: 'remote',
  });
  assert.deepEqual(calls.map(({ url }) => url), [contentUrl]);
});

test('fetchNoteContent surfaces server 422 message for local-only notes and rejects HTML responses', async () => {
  const localUrl = `/api/notes/content?note=${encodeURIComponent(localNote.filename)}`;
  const local = mockFetch({
    [localUrl]: () => json({ error: 'Note uses local storage and has not been uploaded to Cloudinary yet.' }, 422),
  });
  await assert.rejects(fetchNoteContent(localNote, { fetcher: local.fetcher }), /local storage.*Cloudinary/);

  const { contentUrl } = mockFetch();
  const html = mockFetch({ [contentUrl]: () => response('<h1>Oops</h1>', 'text/html') });
  await assert.rejects(fetchNoteContent(cloudinaryNote, { fetcher: html.fetcher }), /Expected Markdown.*received HTML/);
  const mislabeled = mockFetch({ [contentUrl]: () => response('<!doctype html><html>fallback</html>', 'text/markdown') });
  await assert.rejects(fetchNoteContent(cloudinaryNote, { fetcher: mislabeled.fetcher }), /looks like an HTML document/);
});

test('AbortSignal propagates and cancels metadata and content requests cleanly', async () => {
  const aborted = new AbortController();
  aborted.abort();
  const { fetcher, calls } = mockFetch();
  await assert.rejects(fetchNotes({ signal: aborted.signal, fetcher }), abortError);
  await assert.rejects(fetchNoteContent(cloudinaryNote, { signal: aborted.signal, fetcher }), abortError);
  assert.equal(calls.length, 0);

  const controller = new AbortController();
  await fetchNotes({ signal: controller.signal, fetcher });
  await fetchNoteContent(cloudinaryNote, { signal: controller.signal, fetcher });
  assert.equal(calls.length, 2);
  assert.ok(calls.every(({ signal }) => signal === controller.signal));
});

test('resolveCloudinaryRawUrl validates cloudName and rejects non-Cloudinary secureUrl fallback', () => {
  const saved = {
    name: process.env.CLOUDINARY_NAME,
    key: process.env.CLOUDINARY_KEY,
    secret: process.env.CLOUDINARY_SECRET,
  };
  process.env.CLOUDINARY_NAME = 'yui81sj0';
  process.env.CLOUDINARY_KEY = 'test-key';
  process.env.CLOUDINARY_SECRET = 'test-secret';
  try {
    assert.equal(
      resolveCloudinaryRawUrl(cloudinaryNote.storage),
      cloudinaryNote.storage.secureUrl,
    );
    const rebuilt = resolveCloudinaryRawUrl({
      publicId: 'notes/rubuntu-obsidian-vault/random_file_1.md',
      secureUrl: 'https://evil.example/ssrf.md',
      version: 1798008651,
    });
    assert.match(rebuilt, /^https:\/\/res\.cloudinary\.com\/yui81sj0\/raw\/upload\/v1798008651\/notes\/rubuntu-obsidian-vault\/random_file_1\.md/);
    assert.throws(
      () => resolveCloudinaryRawUrl({ publicId: 'notes/a.md', cloudName: 'other-cloud' }),
      /does not match configured CLOUDINARY_NAME/,
    );
  } finally {
    if (saved.name === undefined) delete process.env.CLOUDINARY_NAME; else process.env.CLOUDINARY_NAME = saved.name;
    if (saved.key === undefined) delete process.env.CLOUDINARY_KEY; else process.env.CLOUDINARY_KEY = saved.key;
    if (saved.secret === undefined) delete process.env.CLOUDINARY_SECRET; else process.env.CLOUDINARY_SECRET = saved.secret;
  }
});

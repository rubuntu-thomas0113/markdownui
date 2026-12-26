export interface NoteDocument {
  filename: string;
  __v: number;
  createdAt: string;
  file: {
    size: number;
    extension: string;
    contentHash: string;
    modifiedAt: string;
  };
  source: { path: string };
  status: string;
  tags: string[];
  updatedAt: string;
  publishedAt: string;
  storage: {
    provider: string;
    publicId: string;
    secureUrl: string;
    format: string;
  };
}

export type NoteContent = {
  content: string;
  resolvedUrl: string;
  isMock: boolean;
  contentKind: 'attachment' | 'placeholder' | 'remote';
};

type RequestOptions = { signal?: AbortSignal; fetcher?: typeof fetch };
type JsonObject = Record<string, unknown>;
const NOTES_URL = '/mock/notes.json';
const STORAGE_MAP_URL = '/mock/storage-map.json';

function checkAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Note request was cancelled.', 'AbortError');
  }
}

function object(value: unknown, path: string): asserts value is JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Invalid metadata: ${path} must be an object.`);
  }
}

function string(value: unknown, path: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Invalid metadata: ${path} must be a non-empty string.`);
  }
}

function integer(value: unknown, path: string): void {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid metadata: ${path} must be a non-negative safe integer.`);
  }
}

function date(value: unknown, path: string): void {
  string(value, path);
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!parts || !Number.isFinite(Date.parse(value))) {
    throw new Error(`Invalid metadata: ${path} must be a valid ISO date-time string with a timezone.`);
  }
  const [, year, month, day, hour, minute, second, offsetHour, offsetMinute] = parts;
  const daysInMonth = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  if (Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > daysInMonth
    || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59
    || Number(offsetHour ?? 0) > 23 || Number(offsetMinute ?? 0) > 59) {
    throw new Error(`Invalid metadata: ${path} must be a valid ISO date-time string with a timezone.`);
  }
}

function validateNote(value: unknown, path: string): asserts value is NoteDocument {
  object(value, path);
  string(value.filename, `${path}.filename`);
  integer(value.__v, `${path}.__v`);
  date(value.createdAt, `${path}.createdAt`);
  date(value.updatedAt, `${path}.updatedAt`);
  date(value.publishedAt, `${path}.publishedAt`);
  object(value.file, `${path}.file`);
  integer(value.file.size, `${path}.file.size`);
  string(value.file.extension, `${path}.file.extension`);
  string(value.file.contentHash, `${path}.file.contentHash`);
  date(value.file.modifiedAt, `${path}.file.modifiedAt`);
  object(value.source, `${path}.source`);
  string(value.source.path, `${path}.source.path`);
  string(value.status, `${path}.status`);
  if (!Array.isArray(value.tags) || !value.tags.every((tag) => typeof tag === 'string')) {
    throw new Error(`Invalid metadata: ${path}.tags must be an array of strings.`);
  }
  object(value.storage, `${path}.storage`);
  for (const key of ['provider', 'publicId', 'secureUrl', 'format']) {
    string(value.storage[key], `${path}.storage.${key}`);
  }
}

function isHtmlContentType(response: Response): boolean {
  return /(?:text\/html|application\/xhtml\+xml)/i.test(response.headers.get('content-type') ?? '');
}

function looksLikeHtml(content: string): boolean {
  return /^\s*(?:<!doctype\s+html\b|<html\b|<head\b|<body\b)/i.test(content);
}

function detail(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function responseFor(url: string, options: RequestOptions, accept: string): Promise<Response> {
  checkAborted(options.signal);
  let response: Response;
  try {
    response = await (options.fetcher ?? fetch)(url, {
      signal: options.signal,
      headers: { Accept: accept },
    });
  } catch (error) {
    checkAborted(options.signal);
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new Error(`Could not fetch ${url}: ${detail(error)}. Check the URL, network access, and any required CORS permissions, then retry.`);
  }
  checkAborted(options.signal);
  if (!response.ok) {
    throw new Error(`Could not fetch ${url}: HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}. Check that the static file exists and is accessible, then retry.`);
  }
  return response;
}

async function bodyFor(response: Response, url: string, options: RequestOptions): Promise<string> {
  checkAborted(options.signal);
  try {
    const body = await response.text();
    checkAborted(options.signal);
    return body;
  } catch (error) {
    checkAborted(options.signal);
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new Error(`Could not read ${url}: ${detail(error)}. Retry the request.`);
  }
}

async function jsonFor(url: string, options: RequestOptions): Promise<unknown> {
  const response = await responseFor(url, options, 'application/json');
  if (isHtmlContentType(response)) {
    throw new Error(`Expected JSON from ${url}, but received HTML. Check the static fixture path; an application fallback or error page is not note metadata.`);
  }
  const body = await bodyFor(response, url, options);
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error(`Invalid JSON from ${url}. Repair the JSON fixture or check that the server is not returning an HTML fallback page, then retry.`);
  }
}

/** Fetch the complete collection without silently filtering by publication status. */
export async function fetchNotes(options: RequestOptions = {}): Promise<NoteDocument[]> {
  const payload = await jsonFor(NOTES_URL, options);
  checkAborted(options.signal);
  if (!Array.isArray(payload)) {
    throw new Error(`Invalid metadata: ${NOTES_URL} must contain a JSON array of note documents.`);
  }
  const filenames = new Set<string>();
  for (const [index, record] of payload.entries()) {
    validateNote(record, `notes[${index}]`);
    if (filenames.has(record.filename)) {
      throw new Error(`Invalid metadata: duplicate filename "${record.filename}" in ${NOTES_URL}. Give every note a unique filename.`);
    }
    filenames.add(record.filename);
  }
  return payload;
}

/** Only same-origin root paths without ambiguous escaping or traversal are safe. */
function safeRootPath(value: string): boolean {
  if (!value.startsWith('/') || value.startsWith('//') || value.trim() !== value) return false;
  let decoded: string;
  let pathname: string;
  try {
    decoded = decodeURIComponent(value);
    pathname = decodeURIComponent(value.split(/[?#]/, 1)[0]);
  } catch {
    return false;
  }
  if (decoded.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(decoded)) return false;
  // Encoded percent signs can conceal a second level of traversal or slash escaping.
  if (/%(?:2e|2f|5c|25)/i.test(decoded)) return false;
  if (pathname.split('/').some((segment) => segment === '.' || segment === '..')) return false;
  return new URL(value, 'https://mock.invalid').origin === 'https://mock.invalid';
}

function sourceKind(url: string): 'file' | 'remote' {
  if (safeRootPath(url)) return 'remote';
  if (url.trim() === url && !/[\\\u0000-\u0020\u007f]/.test(url) && !url.startsWith('//')) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'file:') return 'file';
      if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && /^https?:\/\//i.test(url)
        && parsed.hostname && !parsed.username && !parsed.password) return 'remote';
    } catch {
      // Report a single actionable error for malformed and unsupported URL values.
    }
  }
  throw new Error(`Unsupported or unsafe storage URL "${url}". Use an HTTP(S) URL, a safe root-relative URL, or a file:// URL with an explicit ${STORAGE_MAP_URL} entry. Local user paths are never read.`);
}

/** Resolve local metadata only through the explicit static demo map, never the filesystem. */
export async function fetchNoteContent(note: NoteDocument, options: RequestOptions = {}): Promise<NoteContent> {
  checkAborted(options.signal);
  validateNote(note, 'note');
  const kind = sourceKind(note.storage.secureUrl);
  let resolvedUrl = note.storage.secureUrl;
  let contentKind: NoteContent['contentKind'] = 'remote';
  const isMock = kind === 'file';
  if (isMock) {
    const mapping = await jsonFor(STORAGE_MAP_URL, options);
    checkAborted(options.signal);
    object(mapping, 'storage map');
    const publicId = note.storage.publicId;
    if (!Object.prototype.hasOwnProperty.call(mapping, publicId)) {
      throw new Error(`No mock storage mapping for "${publicId}" in ${STORAGE_MAP_URL}. Add an explicit bundled Markdown mapping; the original file:// URL cannot be accessed from this browser.`);
    }
    const entry = mapping[publicId];
    object(entry, `storage map[${publicId}]`);
    if (typeof entry.url !== 'string' || !safeRootPath(entry.url)
      || !entry.url.startsWith('/mock/markdown/') || !/\.md$/i.test(entry.url)
      || /[?#]/.test(entry.url)) {
      throw new Error(`Unsafe mock storage mapping for "${publicId}". Its URL must be a safe root-relative /mock/markdown/...md fixture path without traversal, query, or fragment.`);
    }
    if (entry.contentKind !== 'attachment' && entry.contentKind !== 'placeholder') {
      throw new Error(`Invalid mock storage mapping for "${publicId}": contentKind must be "attachment" or "placeholder".`);
    }
    resolvedUrl = entry.url;
    contentKind = entry.contentKind;
  }
  const response = await responseFor(resolvedUrl, options, 'text/markdown, text/plain;q=0.9');
  if (isHtmlContentType(response)) {
    throw new Error(`Expected Markdown from ${resolvedUrl}, but received HTML. Check the storage URL or mock mapping; an HTML error or fallback page cannot be rendered as this note.`);
  }
  const content = await bodyFor(response, resolvedUrl, options);
  if (looksLikeHtml(content)) {
    throw new Error(`Expected Markdown from ${resolvedUrl}, but the response looks like an HTML document. Check for a missing static file or application fallback.`);
  }
  checkAborted(options.signal);
  return { content, resolvedUrl, isMock, contentKind };
}

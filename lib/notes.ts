export interface NoteDocument {
  id?: string;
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
  publishedAt?: string | null;
  storage: {
    provider: string;
    publicId: string;
    secureUrl: string;
    format: string;
    cloudName?: string;
    version?: number;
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
const NOTES_API_URL = '/api/notes';
const NOTE_CONTENT_API_URL = '/api/notes/content';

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
  if (value.id !== undefined) string(value.id, `${path}.id`);
  string(value.filename, `${path}.filename`);
  integer(value.__v, `${path}.__v`);
  date(value.createdAt, `${path}.createdAt`);
  date(value.updatedAt, `${path}.updatedAt`);
  if (value.publishedAt !== undefined && value.publishedAt !== null) {
    date(value.publishedAt, `${path}.publishedAt`);
  }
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
  if (value.storage.cloudName !== undefined) {
    string(value.storage.cloudName, `${path}.storage.cloudName`);
  }
  if (value.storage.version !== undefined) {
    integer(value.storage.version, `${path}.storage.version`);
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

async function errorFromResponse(response: Response, url: string, options: RequestOptions): Promise<string> {
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      const payload = JSON.parse(await bodyFor(response, url, options)) as unknown;
      if (payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error: unknown }).error === 'string') {
        return (payload as { error: string }).error;
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
    }
  }
  return `Could not fetch ${url}: HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}. Check that the API route is reachable, then retry.`;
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
    throw new Error(`Could not fetch ${url}: ${detail(error)}. Check network access and that the server is running, then retry.`);
  }
  checkAborted(options.signal);
  if (!response.ok) {
    throw new Error(await errorFromResponse(response, url, options));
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
    throw new Error(`Expected JSON from ${url}, but received HTML. Check the API route; an error or fallback page is not note metadata.`);
  }
  const body = await bodyFor(response, url, options);
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error(`Invalid JSON from ${url}. Check the API response or server logs, then retry.`);
  }
}

/** Fetch the complete collection from the backend API without silently filtering by status or provider. */
export async function fetchNotes(options: RequestOptions = {}): Promise<NoteDocument[]> {
  const payload = await jsonFor(NOTES_API_URL, options);
  checkAborted(options.signal);
  if (!Array.isArray(payload)) {
    throw new Error(`Invalid metadata: ${NOTES_API_URL} must return a JSON array of note documents.`);
  }
  const filenames = new Set<string>();
  for (const [index, record] of payload.entries()) {
    validateNote(record, `notes[${index}]`);
    if (filenames.has(record.filename)) {
      throw new Error(`Invalid metadata: duplicate filename "${record.filename}" in ${NOTES_API_URL}. Give every note a unique filename.`);
    }
    filenames.add(record.filename);
  }
  return payload;
}

/** Fetch Markdown content for a note through the backend API (MongoDB lookup → Cloudinary raw fetch). */
export async function fetchNoteContent(note: NoteDocument, options: RequestOptions = {}): Promise<NoteContent> {
  checkAborted(options.signal);
  validateNote(note, 'note');
  const url = `${NOTE_CONTENT_API_URL}?note=${encodeURIComponent(note.filename)}`;
  const response = await responseFor(url, options, 'text/markdown, text/plain;q=0.9');
  if (isHtmlContentType(response)) {
    throw new Error(`Expected Markdown from ${url}, but received HTML. Check the API route or Cloudinary response.`);
  }
  const content = await bodyFor(response, url, options);
  if (looksLikeHtml(content)) {
    throw new Error(`Expected Markdown from ${url}, but the response looks like an HTML document. Check for a missing route or error fallback.`);
  }
  checkAborted(options.signal);

  const resolvedUrl = response.headers.get('x-resolved-url') || note.storage.secureUrl || url;
  const headerKind = response.headers.get('x-content-kind');
  const contentKind: NoteContent['contentKind'] = headerKind === 'attachment' || headerKind === 'placeholder'
    ? headerKind
    : 'remote';
  return { content, resolvedUrl, isMock: false, contentKind };
}

import { v2 as cloudinary } from 'cloudinary';

export interface CloudinaryStorageRef {
  publicId: string;
  secureUrl?: string;
  cloudName?: string;
  version?: number;
}

let configured = false;

function ensureCloudinaryConfig(): string {
  const cloudName = process.env.CLOUDINARY_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Missing Cloudinary environment variables. Set CLOUDINARY_NAME, CLOUDINARY_KEY, and CLOUDINARY_SECRET.',
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
    configured = true;
  }
  return cloudName;
}

function isAllowedCloudinaryUrl(url: string, cloudName: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:'
      && parsed.hostname === 'res.cloudinary.com'
      && !parsed.username
      && !parsed.password
      && parsed.pathname.startsWith(`/${cloudName}/`)
    );
  } catch {
    return false;
  }
}

export function resolveCloudinaryRawUrl(storage: CloudinaryStorageRef): string {
  const configuredCloudName = ensureCloudinaryConfig();
  const cloudName = storage.cloudName?.trim() || configuredCloudName;

  if (cloudName !== configuredCloudName) {
    throw new Error(
      `Note references Cloudinary cloud "${cloudName}", which does not match configured CLOUDINARY_NAME.`,
    );
  }

  if (storage.secureUrl && isAllowedCloudinaryUrl(storage.secureUrl, cloudName)) {
    return storage.secureUrl;
  }

  if (!storage.publicId?.trim()) {
    throw new Error('Cloudinary storage record is missing both a valid secureUrl and publicId.');
  }

  return cloudinary.url(storage.publicId, {
    resource_type: 'raw',
    type: 'upload',
    secure: true,
    ...(typeof storage.version === 'number' && Number.isSafeInteger(storage.version)
      ? { version: storage.version }
      : {}),
  });
}

function looksLikeHtml(content: string): boolean {
  return /^\s*(?:<!doctype\s+html\b|<html\b|<head\b|<body\b)/i.test(content);
}

export async function fetchCloudinaryMarkdown(
  storage: CloudinaryStorageRef,
  signal?: AbortSignal,
): Promise<{ content: string; resolvedUrl: string }> {
  const resolvedUrl = resolveCloudinaryRawUrl(storage);
  const response = await fetch(resolvedUrl, {
    signal,
    cache: 'no-store',
    headers: { Accept: 'text/markdown, text/plain;q=0.9' },
  });

  if (!response.ok) {
    throw new Error(
      `Cloudinary returned HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''} for "${storage.publicId}".`,
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (/(?:text\/html|application\/xhtml\+xml)/i.test(contentType)) {
    throw new Error(
      `Expected Markdown from Cloudinary for "${storage.publicId}", but received HTML.`,
    );
  }

  const content = await response.text();
  if (looksLikeHtml(content)) {
    throw new Error(
      `Expected Markdown from Cloudinary for "${storage.publicId}", but the response looks like an HTML document.`,
    );
  }

  return { content, resolvedUrl };
}

import { NextRequest, NextResponse } from 'next/server';
import { getNotesCollection } from '@/lib/server/mongodb';
import { fetchCloudinaryMarkdown } from '@/lib/server/cloudinary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const filename = request.nextUrl.searchParams.get('note')?.trim();
  if (!filename) {
    return NextResponse.json(
      { error: 'Missing required "note" query parameter.' },
      { status: 400 },
    );
  }

  try {
    const collection = await getNotesCollection();
    const doc = await collection.findOne({ filename });
    if (!doc) {
      return NextResponse.json(
        { error: `Note not found in MongoDB Atlas: "${filename}".` },
        { status: 404 },
      );
    }

    const provider = doc.storage?.provider?.toLowerCase();
    if (provider === 'local') {
      return NextResponse.json(
        {
          error: `Note "${filename}" uses local storage (file://) and has not been uploaded to Cloudinary yet.`,
          provider: 'local',
        },
        { status: 422 },
      );
    }

    if (provider !== 'cloudinary') {
      return NextResponse.json(
        {
          error: `Unsupported storage provider "${doc.storage?.provider ?? 'unknown'}" for "${filename}".`,
          provider: doc.storage?.provider ?? 'unknown',
        },
        { status: 422 },
      );
    }

    try {
      const { content, resolvedUrl } = await fetchCloudinaryMarkdown(doc.storage, request.signal);
      return new NextResponse(content, {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Kind': 'remote',
          'X-Resolved-Url': resolvedUrl,
        },
      });
    } catch (cloudinaryError: unknown) {
      if (request.signal.aborted) {
        return new NextResponse(null, { status: 499 });
      }
      console.error(`[GET /api/notes/content] Cloudinary fetch failed for "${filename}":`, cloudinaryError);
      const message = cloudinaryError instanceof Error
        ? cloudinaryError.message
        : 'Failed to fetch Markdown content from Cloudinary.';
      return NextResponse.json({ error: message }, { status: 502 });
    }
  } catch (error: unknown) {
    console.error(`[GET /api/notes/content] MongoDB lookup failed for "${filename}":`, error);
    const message = error instanceof Error && error.message.startsWith('Missing required server environment variable')
      ? error.message
      : 'Failed to look up note metadata in MongoDB Atlas.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

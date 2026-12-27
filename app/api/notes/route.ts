import { NextResponse } from 'next/server';
import { getNotesCollection, serializeNoteDocument } from '@/lib/server/mongodb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const collection = await getNotesCollection();
    const docs = await collection
      .find({})
      .sort({ updatedAt: -1 })
      .toArray();
    const notes = docs.map(serializeNoteDocument);
    return NextResponse.json(notes, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error: unknown) {
    console.error('[GET /api/notes] Failed to load notes from MongoDB:', error);
    const message = error instanceof Error && error.message.startsWith('Missing required server environment variable')
      ? error.message
      : 'Failed to load notes from MongoDB Atlas. Check server logs and Atlas connectivity.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

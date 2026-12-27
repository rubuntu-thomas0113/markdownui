import { MongoClient, type Collection, type Document, type ObjectId } from 'mongodb';
import type { NoteDocument } from '@/lib/notes';

export interface RawNoteDocument extends Document {
  _id: ObjectId;
  filename: string;
  __v?: number;
  createdAt: Date | string;
  updatedAt: Date | string;
  publishedAt?: Date | string | null;
  file: {
    size: number;
    extension: string;
    contentHash: string;
    modifiedAt: Date | string;
  };
  source: { path: string };
  status: string;
  tags?: string[];
  storage: {
    provider: string;
    publicId: string;
    secureUrl: string;
    format: string;
    cloudName?: string;
    version?: number;
  };
}

declare global {
  // eslint-disable-next-line no-var
  var __mongoClientPromise: Promise<MongoClient> | undefined;
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required server environment variable: ${name}.`);
  }
  return value;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!globalThis.__mongoClientPromise) {
    const uri = requiredEnv('MONGO_URI');
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10_000,
    });
    globalThis.__mongoClientPromise = client.connect().catch((error: unknown) => {
      globalThis.__mongoClientPromise = undefined;
      throw error;
    });
  }
  return globalThis.__mongoClientPromise;
}

export async function getNotesCollection(): Promise<Collection<RawNoteDocument>> {
  const client = await getMongoClient();
  const dbName = process.env.MONGO_DB?.trim() || 'obsidian-vault';
  const collectionName = process.env.MONGO_COLLECTION?.trim() || 'notes';
  return client.db(dbName).collection<RawNoteDocument>(collectionName);
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

export function serializeNoteDocument(doc: RawNoteDocument): NoteDocument {
  const storage: NoteDocument['storage'] = {
    provider: doc.storage.provider,
    publicId: doc.storage.publicId,
    secureUrl: doc.storage.secureUrl,
    format: doc.storage.format,
  };
  if (typeof doc.storage.cloudName === 'string' && doc.storage.cloudName.trim()) {
    storage.cloudName = doc.storage.cloudName;
  }
  if (typeof doc.storage.version === 'number' && Number.isSafeInteger(doc.storage.version)) {
    storage.version = doc.storage.version;
  }

  return {
    id: doc._id.toString(),
    filename: doc.filename,
    __v: typeof doc.__v === 'number' ? doc.__v : 0,
    createdAt: toIsoString(doc.createdAt),
    updatedAt: toIsoString(doc.updatedAt),
    ...(doc.publishedAt != null ? { publishedAt: toIsoString(doc.publishedAt) } : {}),
    file: {
      size: doc.file.size,
      extension: doc.file.extension,
      contentHash: doc.file.contentHash,
      modifiedAt: toIsoString(doc.file.modifiedAt),
    },
    source: { path: doc.source.path },
    status: doc.status,
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    storage,
  };
}

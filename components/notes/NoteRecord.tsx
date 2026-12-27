import { Alert, Box, Divider, Link, Stack, Typography } from '@mui/material';
import type { NoteDocument, NoteContent } from '@/lib/notes';

export function NoteRecord({ record, loaded }: { record: NoteDocument | null; loaded: NoteContent | null }) {
  if (!record) {
    return <Alert severity="info">This file was opened locally in your browser. It does not have a record in MongoDB Atlas.</Alert>;
  }
  const fields: [string, string][] = [
    ...(record.id ? [['Document ID', record.id] as [string, string]] : []),
    ['Status', record.status],
    ['Storage provider', record.storage.provider],
    ...(record.storage.cloudName ? [['Cloudinary cloud', record.storage.cloudName] as [string, string]] : []),
    ...(record.storage.version !== undefined ? [['Cloudinary version', String(record.storage.version)] as [string, string]] : []),
    ['File size in record', `${record.file.size.toLocaleString('en-US')} bytes`],
    ['Last modified in record', record.file.modifiedAt],
    ['Published at', record.publishedAt ?? '—'],
    ['Source path', record.source.path],
    ['Storage public ID', record.storage.publicId],
    ['Storage URL', record.storage.secureUrl],
  ];
  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h6" sx={{ fontSize: '1.1rem', fontWeight: 700, mb: .8 }}>Metadata → Markdown</Typography>
        <Typography variant="body2" color="text.secondary">This document was fetched from MongoDB Atlas via `/api/notes`. The renderer receives only the Markdown string from `/api/notes/content`.</Typography>
      </Box>
      <Alert severity={record.storage.provider === 'cloudinary' ? 'success' : 'warning'} sx={{ fontSize: '.79rem' }}>
        {record.storage.provider === 'cloudinary'
          ? 'This note is stored in Cloudinary and loaded server-side through the Next.js API.'
          : `This note uses "${record.storage.provider}" storage (${record.storage.secureUrl}) and cannot be read from a remote server until uploaded to Cloudinary.`}
      </Alert>
      <Box component="dl" sx={{ m: 0 }}>
        {fields.map(([label, value]) => (
          <Box key={label} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '155px minmax(0,1fr)' }, gap: .8, py: 1.1, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography component="dt" sx={{ fontSize: '.74rem', color: 'text.secondary' }}>{label}</Typography>
            <Typography component="dd" sx={{ m: 0, fontSize: '.75rem', overflowWrap: 'anywhere', fontFamily: /path|URL|ID/i.test(label) ? 'var(--font-mono), monospace' : 'inherit' }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <Box>
        <Typography sx={{ fontSize: '.72rem', color: 'text.secondary', mb: .8 }}>Resolved Markdown fetch URL</Typography>
        {loaded?.resolvedUrl
          ? <Link href={loaded.resolvedUrl} target="_blank" rel="noopener noreferrer" sx={{ fontSize: '.77rem', overflowWrap: 'anywhere', color: 'info.main' }}>{loaded.resolvedUrl}</Link>
          : <Typography sx={{ fontSize: '.75rem', color: 'text.secondary' }}>Content has not loaded. Check the Reading tab for the fetch result.</Typography>}
      </Box>
      <Divider />
      <Box>
        <Typography sx={{ fontSize: '.7rem', fontWeight: 700, color: 'text.secondary', letterSpacing: '.08em', mb: 1 }}>ATLAS JSON RECORD</Typography>
        <Box component="pre" aria-label="Selected JSON record" sx={{ m: 0, p: 2, bgcolor: 'background.default', border: '1px solid', borderColor: 'divider', borderRadius: 1, fontFamily: 'var(--font-mono), monospace', fontSize: '.73rem', lineHeight: 1.85, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(record, null, 2)}</Box>
      </Box>
    </Stack>
  );
}

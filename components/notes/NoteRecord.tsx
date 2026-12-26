import { Alert, Box, Divider, Link, Stack, Typography } from '@mui/material';
import type { NoteDocument, NoteContent } from '@/lib/notes';

export function NoteRecord({ record, loaded }: { record: NoteDocument | null; loaded: NoteContent | null }) {
  if (!record) {
    return <Alert severity="info">This file was opened locally in your browser. It does not have a record in the mock JSON collection.</Alert>;
  }
  const fields = [
    ['Status', record.status],
    ['Storage provider', record.storage.provider],
    ['File size in record', `${record.file.size.toLocaleString('en-US')} bytes`],
    ['Last modified in record', record.file.modifiedAt],
    ['Published at', record.publishedAt],
    ['Source path', record.source.path],
    ['Original storage URL', record.storage.secureUrl],
  ];
  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h6" sx={{ fontSize: '1.1rem', fontWeight: 700, mb: .8 }}>Metadata → Markdown</Typography>
        <Typography variant="body2" color="text.secondary">This document came from the JSON collection, standing in for an Atlas query. The renderer receives only the Markdown string.</Typography>
      </Box>
      <Alert severity="info" sx={{ fontSize: '.79rem' }}>
        {loaded?.contentKind === 'placeholder'
          ? 'The original GraphQL Markdown was not supplied. Its size, dates, and hash are preserved metadata, not measurements of the demo placeholder.'
          : loaded?.contentKind === 'attachment'
            ? 'The Nvidia Markdown is the original attachment. Its collection record is demo metadata created for this mocked fetch.'
            : 'This is a mocked metadata repository, not a live MongoDB Atlas connection.'}
      </Alert>
      <Box component="dl" sx={{ m: 0 }}>
        {fields.map(([label, value]) => (
          <Box key={label} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '155px minmax(0,1fr)' }, gap: .8, py: 1.1, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography component="dt" sx={{ fontSize: '.74rem', color: 'text.secondary' }}>{label}</Typography>
            <Typography component="dd" sx={{ m: 0, fontSize: '.75rem', overflowWrap: 'anywhere', fontFamily: label.includes('path') || label.includes('URL') ? 'var(--font-mono), monospace' : 'inherit' }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <Box>
        <Typography sx={{ fontSize: '.72rem', color: 'text.secondary', mb: .8 }}>Resolved Markdown fetch URL {loaded?.isMock ? '(explicit demo mapping)' : ''}</Typography>
        {loaded?.resolvedUrl
          ? <Link href={loaded.resolvedUrl} target="_blank" rel="noopener noreferrer" sx={{ fontSize: '.77rem', overflowWrap: 'anywhere', color: 'info.main' }}>{loaded.resolvedUrl}</Link>
          : <Typography sx={{ fontSize: '.75rem', color: 'text.secondary' }}>Content has not loaded. Check the Reading tab for the fetch result.</Typography>}
      </Box>
      <Divider />
      <Box>
        <Typography sx={{ fontSize: '.7rem', fontWeight: 700, color: 'text.secondary', letterSpacing: '.08em', mb: 1 }}>ORIGINAL JSON RECORD</Typography>
        <Box component="pre" aria-label="Selected JSON record" sx={{ m: 0, p: 2, bgcolor: 'background.default', border: '1px solid', borderColor: 'divider', borderRadius: 1, fontFamily: 'var(--font-mono), monospace', fontSize: '.73rem', lineHeight: 1.85, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(record, null, 2)}</Box>
      </Box>
    </Stack>
  );
}

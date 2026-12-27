'use client';

import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import type { NoteDocument } from '@/lib/notes';
import { fetchNotes } from '@/lib/notes';
import { CollectionStat } from '@/components/atomic/molecules/CollectionStat';
import { DashboardToolbar } from '@/components/atomic/molecules/DashboardToolbar';
import { NoteDateSection } from '@/components/atomic/organisms/NoteDateSection';
import { DashboardTemplate } from '@/components/atomic/templates/DashboardTemplate';

const PAGE_SIZE = 24;
type SortKey = 'updatedAt' | 'createdAt' | 'modifiedAt';
type LoadState = 'loading' | 'ready' | 'error';

function formatDate(value: string) { return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)); }
function relativeGroup(value: string) {
  const age = Math.max(0, Date.now() - new Date(value).getTime());
  if (age < 24 * 60 * 60 * 1000) return 'Today';
  if (age < 7 * 24 * 60 * 60 * 1000) return 'This week';
  return 'Earlier';
}

export function NoteDashboard() {
  const [records, setRecords] = useState<NoteDocument[]>([]);
  const [status, setStatus] = useState<LoadState>('loading');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('updatedAt');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const reload = () => {
    setStatus('loading');
    fetchNotes().then((items) => { setRecords(items); setStatus('ready'); setError(''); }).catch((reason: unknown) => { setStatus('error'); setError(reason instanceof Error ? reason.message : 'The collection could not be loaded.'); });
  };
  useEffect(() => { reload(); }, []);
  useEffect(() => { setVisible(PAGE_SIZE); }, [query, sort]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return records.filter((record) => !needle || [record.filename, record.source.path, record.status, record.storage.provider, ...record.tags].join(' ').toLowerCase().includes(needle));
  }, [records, query, sort]);
  // Keep the sort expression explicit for the nested file.modifiedAt field.
  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    const aDate = sort === 'modifiedAt' ? a.file.modifiedAt : a[sort];
    const bDate = sort === 'modifiedAt' ? b.file.modifiedAt : b[sort];
    return new Date(bDate).getTime() - new Date(aDate).getTime();
  }), [filtered, sort]);
  const shown = sorted.slice(0, visible);
  const grouped = ['Today', 'This week', 'Earlier'].map((label) => ({ label, items: shown.filter((record) => relativeGroup(record[sort === 'modifiedAt' ? 'updatedAt' : sort]) === label) })).filter((group) => group.items.length);
  const latest = records.length ? [...records].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0] : null;

  return <DashboardTemplate>
      <Stack spacing={1} sx={{ mb: 4 }}><Typography sx={{ color: 'secondary.main', fontSize: '.68rem', fontWeight: 800, letterSpacing: '.16em' }}>THE COLLECTION</Typography><Typography variant="h3" sx={{ fontWeight: 800, letterSpacing: '-.055em', fontSize: { xs: '2.1rem', md: '3.7rem' }, maxWidth: 720 }}>Find the note you need.</Typography><Typography sx={{ color: 'text.secondary', maxWidth: 610, lineHeight: 1.8 }}>A scalable index for Markdown created by Claude Code, Hermes agents, and other research workflows. Browse metadata here; open one note when you are ready to read.</Typography></Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 1.5, mb: 4 }}>
        {[
          ['TOTAL NOTES', records.length.toLocaleString()],
          ['IN CLOUDINARY', records.filter((record) => record.storage.provider === 'cloudinary').length.toLocaleString()],
          ['PUBLISHED', records.filter((record) => record.status === 'PUBLISHED').length.toLocaleString()],
          ['LATEST UPDATE', latest ? formatDate(latest.updatedAt) : '—'],
        ].map(([label, value]) => <CollectionStat key={label} label={label} value={value} />)}
      </Box>
      <DashboardToolbar query={query} sort={sort} onQueryChange={setQuery} onSortChange={setSort} onReload={reload} />
      {status === 'loading' && <Stack alignItems="center" sx={{ py: 10 }}><CircularProgress size={25} /><Typography sx={{ mt: 2, color: 'text.secondary' }}>Fetching notes from MongoDB Atlas…</Typography></Stack>}
      {status === 'error' && <Alert severity="error" action={<Button onClick={reload}>Retry</Button>}>{error}</Alert>}
      {status === 'ready' && !sorted.length && <Box sx={{ py: 8, textAlign: 'center' }}><Typography variant="h6">No notes match that search.</Typography><Typography sx={{ color: 'text.secondary', mt: 1 }}>Try a filename, folder, tag, or status.</Typography></Box>}
      {status === 'ready' && grouped.map((group) => <NoteDateSection key={group.label} label={group.label} records={group.items} sortKey={sort} />)}
      {status === 'ready' && sorted.length > visible && <Stack alignItems="center" spacing={1.2} sx={{ pt: 1 }}><Typography sx={{ color: 'text.secondary', fontSize: '.75rem' }}>Showing {shown.length} of {sorted.length} matching notes</Typography><Button variant="outlined" onClick={() => setVisible((count) => count + PAGE_SIZE)} sx={{ borderColor: 'divider' }}>Load more notes</Button></Stack>}
      {status === 'ready' && sorted.length > 0 && sorted.length <= visible && <Typography sx={{ color: 'text.secondary', fontSize: '.72rem', textAlign: 'center', mt: 4 }}>Showing all {sorted.length} matching notes. This view keeps the collection out of a permanent sidebar.</Typography>}
  </DashboardTemplate>;
}

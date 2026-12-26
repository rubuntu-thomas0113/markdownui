'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Box, Stack, Typography } from '@mui/material';
import type { NoteDocument } from '@/lib/notes';
import { NoteCard } from './NoteCard';

type SortKey = 'updatedAt' | 'createdAt' | 'modifiedAt';
function formatDate(value: string) { return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)); }

export function NoteDateSection({ label, records, sortKey }: { label: string; records: NoteDocument[]; sortKey: SortKey }) {
  const reduceMotion = useReducedMotion();
  return <motion.div initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .3, ease: 'easeOut' }}><Box sx={{ mb: 4 }}><Stack direction="row" alignItems="baseline" spacing={1.5} sx={{ mb: 1.5 }}><Typography sx={{ fontSize: '.72rem', fontWeight: 800, letterSpacing: '.12em' }}>{label.toUpperCase()}</Typography><Typography sx={{ fontSize: '.72rem', color: 'text.secondary' }}>{records.length} {records.length === 1 ? 'note' : 'notes'}</Typography><Box sx={{ flex: 1, borderTop: '1px solid', borderColor: 'divider' }} /></Stack><Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' }, gap: 1.5 }}>{records.map((record) => { const value = sortKey === 'modifiedAt' ? record.file.modifiedAt : record[sortKey]; return <NoteCard key={record.filename} record={record} dateLabel={formatDate(value)} />; })}</Box></Box></motion.div>;
}

'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Card, CardActionArea, CardContent, Chip, Stack, Typography } from '@mui/material';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import ArrowOutwardRoundedIcon from '@mui/icons-material/ArrowOutwardRounded';
import type { NoteDocument } from '@/lib/notes';
import { StatusBadge } from '@/components/atomic/atoms/StatusBadge';

function leaf(filename: string) { return filename.split('/').pop() || filename; }
function folder(filename: string) { const parts = filename.split('/'); return parts.length > 1 ? parts.slice(0, -1).join('/') : 'Vault root'; }

export function NoteCard({ record, dateLabel }: { record: NoteDocument; dateLabel: string }) {
  const reduceMotion = useReducedMotion();
  return <motion.div initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} whileHover={reduceMotion ? undefined : { y: -3 }} transition={{ duration: .28, ease: 'easeOut' }}><Card variant="outlined" sx={{ bgcolor: 'background.paper', borderColor: 'divider', height: '100%', transition: 'border-color .2s', '&:hover': { borderColor: 'secondary.main' } }}><CardActionArea component="a" href={`/note?note=${encodeURIComponent(record.filename)}`} aria-label={`Open ${record.filename}`} sx={{ height: '100%' }}><CardContent sx={{ p: 2.2 }}><Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 2 }}><Stack direction="row" spacing={.7} alignItems="center"><StatusBadge status={record.status} /><Chip label={record.storage.provider} size="small" variant="outlined" sx={{ height: 20, fontSize: '.58rem', fontWeight: 650, letterSpacing: '.04em', textTransform: 'uppercase', borderColor: record.storage.provider === 'cloudinary' ? 'info.main' : 'divider', color: record.storage.provider === 'cloudinary' ? 'info.main' : 'text.secondary' }} /></Stack><ArrowOutwardRoundedIcon sx={{ fontSize: 17, color: 'text.secondary' }} /></Stack><Typography sx={{ fontSize: '1rem', fontWeight: 750, overflowWrap: 'anywhere', lineHeight: 1.35 }}>{leaf(record.filename)}</Typography><Stack direction="row" spacing={.7} alignItems="center" sx={{ mt: 1.2, minWidth: 0 }}><FolderRoundedIcon sx={{ fontSize: 14, color: 'text.secondary' }} /><Typography sx={{ fontSize: '.68rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{folder(record.filename)}</Typography></Stack><Stack direction="row" spacing={1.5} sx={{ mt: 2, color: 'text.secondary' }}><Typography sx={{ fontSize: '.67rem' }}>{dateLabel}</Typography><Typography sx={{ fontSize: '.67rem' }}>{(record.file.size / 1024).toFixed(1)} KB</Typography></Stack>{record.tags.length > 0 && <Stack direction="row" spacing={.5} sx={{ mt: 1.2 }}>{record.tags.slice(0, 3).map((tag) => <Chip key={tag} label={`#${tag}`} size="small" sx={{ height: 19, fontSize: '.58rem' }} />)}</Stack>}</CardContent></CardActionArea></Card></motion.div>;
}

import { useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, IconButton, InputAdornment,
  Link, ListItemButton, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import StorageRoundedIcon from '@mui/icons-material/StorageRounded';
import type { NoteDocument } from '@/lib/notes';

type NoteLibraryProps = {
  records: NoteDocument[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string;
  selectedFilename: string | null;
  onSelect: (filename: string) => void;
  onReload: () => void;
};

function leafFilename(filename: string) {
  return filename.split('/').pop() || filename;
}

export function NoteLibrary({ records, status, error, selectedFilename, onSelect, onReload }: NoteLibraryProps) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const filtered = records.filter((record) => [record.filename, record.status, ...record.tags].join(' ').toLowerCase().includes(query));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', px: 1.5, py: 2.7, minHeight: 360 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 1, mb: 2 }}>
        <Typography sx={{ fontSize: '.65rem', fontWeight: 700, letterSpacing: '.13em', color: 'text.secondary' }}>NOTE LIBRARY</Typography>
        <Tooltip title="Reload JSON records">
          <span><IconButton size="small" onClick={onReload} disabled={status === 'loading'} aria-label="Reload JSON records"><RefreshRoundedIcon sx={{ fontSize: 17 }} /></IconButton></span>
        </Tooltip>
      </Stack>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 1, mb: 2 }}>
        <StorageRoundedIcon sx={{ fontSize: 17, color: 'info.main' }} />
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontSize: '.8rem', fontWeight: 650 }}>MongoDB mock</Typography>
          <Typography sx={{ fontSize: '.66rem', color: 'text.secondary' }}>JSON-backed collection</Typography>
        </Box>
        <Chip label={records.length} size="small" sx={{ height: 21, fontSize: '.65rem', bgcolor: 'action.hover' }} />
      </Stack>
      <TextField
        size="small"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Find a note…"
        inputProps={{ 'aria-label': 'Search notes' }}
        InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon sx={{ fontSize: 17 }} /></InputAdornment> }}
        sx={{ mb: 2, '& .MuiInputBase-input': { fontSize: '.75rem', py: 1 }, '& fieldset': { borderColor: 'divider' }, '& .MuiInputBase-root': { bgcolor: 'background.paper' } }}
      />
      <Box sx={{ flex: 1, overflowY: 'auto', minHeight: 100 }}>
        {status === 'loading' && <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1, py: 2 }}><CircularProgress size={14} /><Typography sx={{ fontSize: '.74rem', color: 'text.secondary' }}>Fetching records…</Typography></Stack>}
        {status === 'error' && <Alert severity="error" sx={{ fontSize: '.74rem', '& .MuiAlert-message': { minWidth: 0, overflowWrap: 'anywhere' } }} action={<Button size="small" onClick={onReload}>Retry</Button>}>{error}</Alert>}
        {status === 'ready' && !records.length && <Box sx={{ px: 1, py: 2 }}><Typography sx={{ fontSize: '.78rem', fontWeight: 600, mb: 1 }}>No records yet</Typography><Typography sx={{ fontSize: '.73rem', color: 'text.secondary' }}>Add records to the JSON collection and reload.</Typography></Box>}
        {status === 'ready' && records.length > 0 && !filtered.length && <Typography sx={{ px: 1, py: 2, fontSize: '.75rem', color: 'text.secondary' }}>No notes match “{search}”.</Typography>}
        {filtered.map((record) => (
          <ListItemButton
            key={record.filename}
            selected={selectedFilename === record.filename}
            onClick={() => onSelect(record.filename)}
            aria-label={`Open ${record.filename}`}
            aria-current={selectedFilename === record.filename ? 'page' : undefined}
            sx={{ borderRadius: 1, px: 1.1, py: 1.4, mb: .6, alignItems: 'flex-start', gap: .9, '&.Mui-selected': { bgcolor: 'action.selected' } }}
          >
            <DescriptionOutlinedIcon sx={{ fontSize: 17, color: 'info.main', mt: .15, flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '.75rem', fontWeight: 550, overflowWrap: 'anywhere' }}>{leafFilename(record.filename)}</Typography>
              <Typography sx={{ fontSize: '.61rem', color: 'text.secondary', mt: .5, overflowWrap: 'anywhere' }}>{record.filename.includes('/') ? record.filename.slice(0, record.filename.lastIndexOf('/')) : 'Vault root'}</Typography>
              <Stack direction="row" alignItems="center" spacing={.6} sx={{ mt: .7 }}>
                <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: record.status === 'PUBLISHED' ? 'success.main' : 'text.secondary' }} />
                <Typography sx={{ fontSize: '.59rem', color: 'text.secondary', letterSpacing: '.04em' }}>{record.status}</Typography>
              </Stack>
            </Box>
          </ListItemButton>
        ))}
      </Box>
      <Box sx={{ mx: .6, mt: 3, p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper' }}>
        <Typography sx={{ fontSize: '.72rem', fontWeight: 650, mb: .7 }}>Mocked fetch, real rendering</Typography>
        <Typography sx={{ fontSize: '.69rem', lineHeight: 1.75, color: 'text.secondary' }}>Records come from JSON. Local file URLs resolve to bundled demo files—not your computer.</Typography>
        <Link href="/mock/notes.json" target="_blank" rel="noopener noreferrer" sx={{ display: 'inline-block', mt: 1, fontSize: '.68rem', color: 'info.main' }}>View JSON collection ↗</Link>
      </Box>
    </Box>
  );
}

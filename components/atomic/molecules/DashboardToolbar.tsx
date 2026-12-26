import { Button, FormControl, InputAdornment, InputLabel, MenuItem, Select, Stack, TextField } from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';

type SortKey = 'updatedAt' | 'createdAt' | 'modifiedAt';

export function DashboardToolbar({ query, sort, onQueryChange, onSortChange, onReload }: { query: string; sort: SortKey; onQueryChange: (value: string) => void; onSortChange: (value: SortKey) => void; onReload: () => void }) {
  return <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 3 }}><TextField fullWidth value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search filenames, paths, tags, or status…" inputProps={{ 'aria-label': 'Search notes' }} InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon sx={{ color: 'text.secondary' }} /></InputAdornment> }} /><FormControl sx={{ minWidth: { md: 205 } }}><InputLabel id="sort-label">Sort by</InputLabel><Select labelId="sort-label" value={sort} label="Sort by" onChange={(event) => onSortChange(event.target.value as SortKey)}><MenuItem value="updatedAt">Updated date</MenuItem><MenuItem value="createdAt">Created date</MenuItem><MenuItem value="modifiedAt">Modified date</MenuItem></Select></FormControl><Button variant="outlined" onClick={onReload} startIcon={<RefreshRoundedIcon />} sx={{ borderColor: 'divider', whiteSpace: 'nowrap' }}>Reload</Button></Stack>;
}

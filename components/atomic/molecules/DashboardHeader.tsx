import { Box, Chip, Stack, Typography } from '@mui/material';
import { VaultMark } from '@/components/atomic/atoms/VaultMark';
import { ThemeToggle } from '@/components/atomic/atoms/ThemeToggle';

export function DashboardHeader() {
  return <Box component="header" sx={{ height: 68, px: { xs: 2, md: 5 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', position: 'sticky', top: 0, zIndex: 5 }}><Stack direction="row" alignItems="center" spacing={1.2}><VaultMark /><Box><Typography sx={{ fontWeight: 800, letterSpacing: '-.04em' }}>Vault Reader</Typography><Typography sx={{ display: { xs: 'none', sm: 'block' }, color: 'text.secondary', fontSize: '.64rem', letterSpacing: '.11em' }}>RESEARCH NOTE DASHBOARD</Typography></Box></Stack><Stack direction="row" spacing={1} alignItems="center"><Chip label="JSON MOCK" size="small" sx={{ display: { xs: 'none', sm: 'flex' }, fontSize: '.63rem', bgcolor: 'action.hover' }} /><ThemeToggle /></Stack></Box>;
}

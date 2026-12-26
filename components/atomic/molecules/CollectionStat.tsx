import { Box, Typography } from '@mui/material';

export function CollectionStat({ label, value }: { label: string; value: string }) {
  return <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: { xs: 1.5, md: 2 }, bgcolor: 'background.paper' }}><Typography sx={{ fontSize: '.63rem', letterSpacing: '.12em', color: 'text.secondary', fontWeight: 700 }}>{label}</Typography><Typography sx={{ mt: .8, fontSize: { xs: '1.15rem', md: '1.45rem' }, fontWeight: 750 }}>{value}</Typography></Box>;
}

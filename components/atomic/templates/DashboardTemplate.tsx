import { Box } from '@mui/material';
import type { ReactNode } from 'react';
import { DashboardHeader } from '@/components/atomic/molecules/DashboardHeader';

export function DashboardTemplate({ children }: { children: ReactNode }) {
  return <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}><DashboardHeader /><Box component="main" sx={{ maxWidth: 1280, mx: 'auto', px: { xs: 2, md: 5 }, py: { xs: 4, md: 7 } }}>{children}</Box></Box>;
}

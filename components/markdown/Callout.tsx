import React from 'react';
import type { ReactNode } from 'react';
import { alpha } from '@mui/material/styles';
import { Box, Paper } from '@mui/material';

export function Callout({ children, kind }: { children?: ReactNode; kind: 'note' | 'warning' }) {
  return (
    <Paper component="blockquote" elevation={0} data-callout={kind} sx={(theme) => ({
      m: '1.5rem 0', px: 2, py: 1.5, border: 1, borderColor: 'divider',
      borderLeft: '3px solid', borderLeftColor: `${kind === 'warning' ? 'warning' : 'info'}.main`,
      borderRadius: 1, color: 'text.primary', backgroundImage: 'none',
      bgcolor: alpha(kind === 'warning' ? theme.palette.warning.main : theme.palette.info.main, 0.055),
    })}>
      <Box sx={{ '& > :first-child': { mt: 0 }, '& > :last-child': { mb: 0 } }}>{children}</Box>
    </Paper>
  );
}

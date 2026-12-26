import { Chip } from '@mui/material';

export function StatusBadge({ status }: { status: string }) {
  return <Chip label={status} size="small" sx={{ height: 21, fontSize: '.58rem', fontWeight: 700, color: status === 'PUBLISHED' ? 'success.main' : 'text.secondary', bgcolor: 'action.hover' }} />;
}

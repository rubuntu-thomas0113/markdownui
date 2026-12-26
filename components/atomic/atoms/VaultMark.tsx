import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import { Box } from '@mui/material';

export function VaultMark({ size = 34 }: { size?: number }) {
  return <Box aria-hidden="true" sx={{ bgcolor: '#263A59', color: '#F3CB79', width: size, height: size, borderRadius: 2, display: 'grid', placeItems: 'center', flexShrink: 0 }}><MenuBookOutlinedIcon sx={{ fontSize: size * .58 }} /></Box>;
}

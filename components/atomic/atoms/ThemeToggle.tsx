import { Button } from '@mui/material';
import { useColorMode } from '@/components/Providers';

export function ThemeToggle() {
  const { mode, toggleMode } = useColorMode();
  return <Button size="small" onClick={toggleMode} sx={{ color: 'text.secondary', minWidth: 0 }}>{mode === 'light' ? 'Dark' : 'Light'}</Button>;
}

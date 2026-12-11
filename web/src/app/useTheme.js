import { useEffect, useState } from 'react';
import { readLocal, writeLocal } from '../shared/storage.js';

const STORAGE_KEY = 'gather-theme';

export default function useTheme() {
  const [theme, setTheme] = useState(() => readLocal(STORAGE_KEY) === 'dark' ? 'dark' : 'light');
  useEffect(() => {
    writeLocal(STORAGE_KEY, theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return { theme, toggleTheme: () => setTheme((current) => current === 'light' ? 'dark' : 'light') };
}

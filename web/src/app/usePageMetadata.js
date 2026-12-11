import { useEffect } from 'react';
import { PAGES } from './routes.js';

export default function usePageMetadata(page, theme) {
  useEffect(() => {
    const { title, description } = PAGES[page];
    document.title = `${title} | Gather`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#050712' : '#f3f7ed');
  }, [page, theme]);
}

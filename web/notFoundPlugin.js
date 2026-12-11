import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { pageForPath, PAGES } from './src/app/routes.js';

export default function customNotFound() {
  function install(server, preview = false) {
    server.middlewares.use(async (request, response, next) => {
      const path = request.url?.split('?')[0] || '/';
      const accept = request.headers.accept || '*/*';
      if (!['GET', 'HEAD'].includes(request.method) || !(accept === '*/*' || accept.includes('text/html')) ||
          path === '/api' || path.startsWith('/api/') || path.startsWith('/@') ||
          extname(path) || pageForPath(path) !== 'notFound') {
        return next();
      }

      try {
        const { root, build } = server.config;
        const index = resolve(root, preview ? build.outDir : '.', 'index.html');
        let html = await readFile(index, 'utf8');
        if (!preview) html = await server.transformIndexHtml(request.url, html);
        const { title, description } = PAGES.notFound;
        html = html.replace(/<title>[^<]*<\/title>/, `<title>${title} | Gather</title>`)
          .replace(/(<meta name="description" content=")[^"]*/, `$1${description}`);
        response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(request.method === 'HEAD' ? undefined : html);
      } catch (error) {
        next(error);
      }
    });
  }

  return {
    name: 'gather-custom-not-found',
    configureServer: (server) => install(server),
    configurePreviewServer: (server) => install(server, true),
  };
}

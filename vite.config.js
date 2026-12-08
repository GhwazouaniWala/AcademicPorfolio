import { defineConfig } from 'vite';
import { html, markdown } from './scripts/facts-page.js';

// the plain facts page: /ai (also /ai.html) and /llms.txt, written from src/data (scripts/facts-page.js)
const factsPage = {
  name: 'facts-page',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = req.url.split('?')[0];
      const [type, text] = path === '/ai' || path === '/ai.html' ? ['text/html', html] : path === '/llms.txt' ? ['text/plain', markdown] : [];
      if (!type) return next();
      res.setHeader('Content-Type', type + '; charset=utf-8');
      res.end(text());
    });
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'ai.html', source: html() });
    this.emitFile({ type: 'asset', fileName: 'llms.txt', source: markdown() });
  },
};

export default defineConfig({ plugins: [factsPage] });

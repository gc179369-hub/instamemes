import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'local-api-memes-middleware',
        configureServer(server) {
          server.middlewares.use('/api/memes', async (req, res, next) => {
            try {
              const url = new URL(req.url || '/', 'http://localhost:3000');
              const query: Record<string, string> = {};
              url.searchParams.forEach((value, key) => {
                query[key] = value;
              });

              const mod = await server.ssrLoadModule('/api/memes.ts');
              const handler = mod.default;

              const fakeReq = {
                method: req.method || 'GET',
                query,
                headers: req.headers,
              };

              let statusCode = 200;
              const fakeRes = {
                setHeader: (name: string, value: string) => {
                  res.setHeader(name, value);
                },
                status: (code: number) => {
                  statusCode = code;
                  return fakeRes;
                },
                json: (payload: unknown) => {
                  res.statusCode = statusCode;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  res.end(JSON.stringify(payload));
                },
                send: (payload: Buffer | string) => {
                  res.statusCode = statusCode;
                  res.end(payload);
                },
              };

              await handler(fakeReq, fakeRes);
            } catch (error) {
              console.error('Dev API /api/memes error:', error);
              next(error);
            }
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function readDevApiKey(): string | undefined {
  if (process.env.APEX_API_KEY) return process.env.APEX_API_KEY;
  const devVarsPath = path.resolve(__dirname, '..', '.dev.vars');
  if (!fs.existsSync(devVarsPath)) return undefined;

  const lines = fs.readFileSync(devVarsPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^APEX_API_KEY\s*=\s*(.+)$/);
    if (match) {
      return match[1].trim().replace(/^["']|["']$/g, '');
    }
  }
  return undefined;
}

function localRotationDevPlugin(): Plugin {
  return {
    name: 'local-rotation-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/rotation', async (_req, res) => {
        const apiKey = readDevApiKey();
        res.setHeader('Content-Type', 'application/json');

        if (!apiKey) {
          res.statusCode = 200;
          res.end(JSON.stringify({ unavailable: true, reason: 'APEX_API_KEY_MISSING' }));
          return;
        }

        try {
          const upstream = await fetch(
            `https://api.apexlegendsstatus.com/maprotation?auth=${encodeURIComponent(apiKey)}&version=2`
          );
          if (!upstream.ok) {
            res.statusCode = 502;
            res.end(JSON.stringify({ error: `Upstream API error: ${upstream.status}` }));
            return;
          }
          const payload = await upstream.text();
          res.statusCode = 200;
          res.end(payload);
        } catch {
          res.statusCode = 502;
          res.end(JSON.stringify({ error: 'Failed to reach Apex rotation API' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localRotationDevPlugin()],
});

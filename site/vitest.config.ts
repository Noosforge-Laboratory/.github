import path from 'node:path';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
export default defineConfig(async () => ({
  plugins: [cloudflareTest({
    main: './worker/www.tsx', remoteBindings: false, wrangler: { configPath: './wrangler.www.jsonc' },
    miniflare: {
      bindings: { TEST_MIGRATIONS: await readD1Migrations(path.join(import.meta.dirname, 'migrations')), GITHUB_CLIENT_ID: 'test-id', GITHUB_CLIENT_SECRET: 'test-secret' },
      // No test may reach a real host.
      outboundService: () => new Response('blocked', { status: 599 }),
    },
  })],
  test: { include: ['test/**/*.test.ts'] },
}));

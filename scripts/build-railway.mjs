// Packages an existing `npm run build` output in dist/ as a Railway Website
// release. Preview is the default; pass --production only for the indexable
// production release.
import { access, readFile, writeFile } from 'node:fs/promises';
import { releaseHeaders } from './railway-headers.mjs';

const production = process.argv.includes('--production');
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);

await access(new URL('index.html', output)).catch(() => {
  throw new Error('dist/index.html is missing. Run npm run build first.');
});

const source = await readFile(new URL('deploy/railway/_headers', root), 'utf8');

await Promise.all([
  writeFile(new URL('_headers', output), releaseHeaders(source, { production })),
  // Caddy answers /healthz with "ok"; the static release keeps that route.
  writeFile(new URL('healthz', output), 'ok'),
  // Production keeps today's behaviour: no robots.txt (404). Preview blocks crawlers.
  production
    ? Promise.resolve()
    : writeFile(new URL('robots.txt', output), 'User-agent: *\nDisallow: /\n'),
]);

console.log(`Packaged dist/ as a ${production ? 'production' : 'preview'} Railway release.`);

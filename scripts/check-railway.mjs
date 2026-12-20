// Verifies a served Railway Website release against the local dist/ build.
// Usage: node scripts/check-railway.mjs <base-url> --preview|--production
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { parseHeaders } from './railway-headers.mjs';

const base = process.argv[2]?.replace(/\/$/, '');
const production = process.argv.includes('--production');
const preview = process.argv.includes('--preview');
assert.ok(base?.startsWith('https://'), 'Pass the https base URL of the release.');
assert.ok(production !== preview, 'Pass exactly one of --preview or --production.');

const dist = new URL('../dist/', import.meta.url);
const sha = (buffer) => createHash('sha256').update(buffer).digest('hex');
const expected = parseHeaders(await readFile(new URL('_headers', dist), 'utf8'));

const request = (path) =>
  fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(10_000) });

async function listAssets(dir, prefix) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) =>
    entry.isDirectory()
      ? listAssets(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`]));
  return nested.flat();
}

function assertHeaders(path, response) {
  for (const [name, value] of expected) {
    assert.equal(response.headers.get(name), value, `${path}: ${name}`);
  }
  const robots = response.headers.get('x-robots-tag');
  if (production) assert.equal(robots, null, `${path}: production must not send X-Robots-Tag`);
  else assert.equal(robots, 'noindex, nofollow', `${path}: preview must send noindex`);
  const cache = response.headers.get('cache-control') ?? '';
  if (production) assert.doesNotMatch(cache, /no-store/i, `${path}: production cache`);
  else assert.match(cache, /no-store/i, `${path}: preview cache`);
}

const results = [];
const check = async (label, fn) => {
  await fn();
  results.push(label);
};

const index = await readFile(new URL('index.html', dist));
await check('/ is byte-identical to dist/index.html, headers match', async () => {
  const response = await request('/');
  assert.equal(response.status, 200, '/');
  assertHeaders('/', response);
  assert.equal(sha(Buffer.from(await response.arrayBuffer())), sha(index), '/ body');
});

const assets = await listAssets(new URL('assets/', dist), '/assets/');
assert.ok(assets.some((path) => path.endsWith('.woff2')), 'dist must contain the fonts');
for (const path of assets) {
  await check(`${path} is byte-identical`, async () => {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    assertHeaders(path, response);
    const local = await readFile(new URL(`.${path}`, dist));
    assert.equal(sha(Buffer.from(await response.arrayBuffer())), sha(local), `${path} body`);
  });
}

await check('/healthz answers ok', async () => {
  const response = await request('/healthz');
  assert.equal(response.status, 200, '/healthz');
  assert.equal((await response.text()).trim(), 'ok', '/healthz body');
});

await check(`/robots.txt matches ${production ? 'production (404)' : 'preview (Disallow)'}`, async () => {
  const response = await request('/robots.txt');
  if (production) {
    assert.equal(response.status, 404, '/robots.txt');
    await response.body?.cancel();
  } else {
    assert.equal(response.status, 200, '/robots.txt');
    assert.match(await response.text(), /^Disallow: \/$/m, '/robots.txt body');
  }
});

await check('unknown path returns 404', async () => {
  const response = await request('/release-check-unknown-path');
  assert.equal(response.status, 404, 'unknown path');
  await response.body?.cancel();
});

for (const label of results) console.log(`ok  ${label}`);
console.log(`${results.length} checks passed against ${base} (${production ? 'production' : 'preview'}).`);

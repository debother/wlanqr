// Pure helpers for the Railway Website release. The production header set is
// deploy/railway/_headers, kept 1:1 with the header block in the Caddyfile.

/** Parses a single-rule `_headers` file into [name, value] pairs. */
export function parseHeaders(text) {
  const lines = text.split('\n').map((line) => line.trimEnd()).filter(Boolean);
  if (lines[0] !== '/*') throw new Error('Expected a single "/*" rule.');
  return lines.slice(1).map((line) => {
    const match = line.match(/^\s+([A-Za-z-]+):\s(.+)$/);
    if (!match) throw new Error(`Unreadable header line: ${line}`);
    return [match[1], match[2]];
  });
}

/** Reads the static header block of the Caddyfile as [name, value] pairs. */
export function caddyHeaders(caddyfile) {
  const block = caddyfile.match(/\t\theader \{\n([\s\S]*?)\n\t\t\}/)?.[1];
  if (!block) throw new Error('Caddyfile header block not found.');
  return block.split('\n').map((line) => {
    const match = line.match(/^\s*([A-Za-z-]+) "(.*)"$/);
    if (!match) throw new Error(`Unreadable Caddy header line: ${line}`);
    return [match[1], match[2]];
  });
}

const PREVIEW_OVERRIDES = [
  ['Cache-Control', 'no-store'],
  ['X-Robots-Tag', 'noindex, nofollow'],
];

/**
 * Returns the `_headers` file for a release. Production is the source file
 * unchanged. Preview replaces Cache-Control and adds X-Robots-Tag, mirroring
 * the Caddyfile's staging block.
 */
export function releaseHeaders(source, { production }) {
  if (production) return source;
  const overrides = new Map(PREVIEW_OVERRIDES);
  const pairs = parseHeaders(source).map(([name, value]) =>
    overrides.has(name) ? [name, overrides.get(name)] : [name, value],
  );
  for (const [name, value] of PREVIEW_OVERRIDES) {
    if (!pairs.some(([existing]) => existing === name)) pairs.push([name, value]);
  }
  return '/*\n' + pairs.map(([name, value]) => `  ${name}: ${value}`).join('\n') + '\n';
}

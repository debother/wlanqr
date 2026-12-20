import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  caddyHeaders,
  parseHeaders,
  releaseHeaders,
} from '../scripts/railway-headers.mjs';

const caddyfile = readFileSync(new URL('../Caddyfile', import.meta.url), 'utf8');
const source = readFileSync(new URL('../deploy/railway/_headers', import.meta.url), 'utf8');

describe('Railway Website release headers', () => {
  it('match the production header block of the Caddyfile exactly', () => {
    expect(parseHeaders(source)).toEqual(caddyHeaders(caddyfile));
  });

  it('leave the production release untouched and indexable', () => {
    const production = releaseHeaders(source, { production: true });
    expect(production).toBe(source);
    expect(production).not.toMatch(/X-Robots-Tag/i);
    expect(production).not.toMatch(/no-store/i);
  });

  it('protect the preview release from indexing and caching', () => {
    const preview = new Map(parseHeaders(releaseHeaders(source, { production: false })));
    expect(preview.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(preview.get('Cache-Control')).toBe('no-store');
  });

  it('keep every security header identical between preview and production', () => {
    const production = new Map(parseHeaders(source));
    const preview = new Map(parseHeaders(releaseHeaders(source, { production: false })));
    for (const [name, value] of production) {
      if (name === 'Cache-Control') continue;
      expect(preview.get(name)).toBe(value);
    }
  });
});

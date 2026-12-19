import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const caddyfile = readFileSync(new URL('../Caddyfile', import.meta.url), 'utf8');
const styles = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

const csp = caddyfile.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? '';
const directive = (name) =>
  csp.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name} `)) ?? '';

describe('production Content-Security-Policy', () => {
  it('allows the self-hosted fonts that styles.css declares', () => {
    expect(styles).toMatch(/@font-face\s*{[^}]*url\("\/assets\/fonts\//);
    expect(directive('font-src')).toBe("font-src 'self'");
  });

  it('keeps every network connection blocked', () => {
    expect(directive('connect-src')).toBe("connect-src 'none'");
  });
});

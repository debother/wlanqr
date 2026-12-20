import { expect, it } from 'vitest';

// Deliberately failing: proves that a red test blocks the preview deploy.
it('test gate proof: this must fail and block the deploy', () => {
  expect(1).toBe(2);
});

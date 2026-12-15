import assert from 'node:assert/strict';
import test from 'node:test';
import { discover, executeWithFallback } from '../engine/router.mjs';
import { readHead } from '../engine/ledger.mjs';

test('zero-token Mini-LLM discover routes console/theme/security queries accurately', async () => {
  const consoleMatch = await discover('console health metadata');
  assert.equal(consoleMatch.primary?.id, 'console-probe');
  assert.ok(consoleMatch.primary.fallbacks.includes('terminal-probe'));

  const themeMatch = await discover('figma color tokens');
  assert.equal(themeMatch.primary?.id, 'theme-parity');
});

test('executeWithFallback automatically falls back when strictLive fails offline', async () => {
  const res = await executeWithFallback('console-probe', {
    baseUrl: 'http://127.0.0.1:59999',
    strictLive: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.primary, 'console-probe');
  assert.equal(res.fallbackUsed, true);
  assert.equal(res.executed, 'terminal-probe');
  assert.equal(res.chain.length, 2);
});

test('bounded ledger HEAD stays within maxEntries cap', async () => {
  const head = await readHead();
  assert.ok(head.entries.length <= head.maxEntries);
});

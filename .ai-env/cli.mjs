#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT_DIR } from './engine/fs-utils.mjs';
import { appendLedgerEntry, readHead, searchArchive } from './engine/ledger.mjs';
import { discover, executeWithFallback, learn, readRegistry } from './engine/router.mjs';

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

async function cmdContext() {
  const [head, registry, git] = await Promise.all([
    readHead(),
    readRegistry(),
    executeWithFallback('git-sentinel'),
  ]);

  const compact = {
    env: 'mini-llm-lazy-load-v1',
    theme: 'Obsidian Intelligence (src/styles/theme.tokens.json)',
    git: git.result?.metrics || { branch: 'unknown' },
    connectors: registry.connectors.map((c) => ({
      id: c.id,
      kind: c.kind,
      fallbacks: c.fallbacks,
      status: c.status,
    })),
    recentLedgerCount: head.entries.length,
    archivedCount: head.archivedCount,
    recentEntries: head.entries.slice(0, 6).map((e) => `${e.id} [${e.type}] ${e.summary}`),
    nextHint: 'Run `node .ai-env/cli.mjs ask "<query>"` to discover connectors & patterns in 0 AI tokens.',
  };
  console.log(JSON.stringify(compact, null, 2));
}

async function cmdAsk(query) {
  const [discovery, head] = await Promise.all([discover(query), readHead()]);
  const terms = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const ledgerHits = head.entries
    .filter((e) => terms.some((t) => `${e.summary} ${e.type} ${e.connector}`.toLowerCase().includes(t)))
    .slice(0, 3);

  console.log(
    JSON.stringify(
      {
        query,
        recommendedConnector: discovery.primary?.id || null,
        fallbackChain: discovery.primary?.fallbacks || [],
        moduleToLazyLoad: discovery.primary?.module || null,
        matchedPatterns: discovery.patterns.map((p) => ({
          id: p.id,
          connectorId: p.connectorId,
          resolution: p.resolution,
        })),
        recentLedgerHits: ledgerHits.map((e) => ({ id: e.id, summary: e.summary })),
      },
      null,
      2,
    ),
  );
}

async function cmdTest(flags) {
  const registry = await readRegistry();
  const ctx = {
    deep: Boolean(flags.deep),
    strictLive: Boolean(flags['strict-live']),
    emitConsole: Boolean(flags['emit-console']),
  };

  const results = [];
  for (const c of registry.connectors) {
    // Only test connectors that have an actual module or probe
    const out = await executeWithFallback(c.id, ctx);
    results.push({
      connector: c.id,
      executed: out.executed,
      fallbackUsed: out.fallbackUsed,
      ok: out.ok,
      durationMs: out.durationMs,
      metrics: out.result?.metrics || null,
      warnings: out.result?.warnings || (out.error ? [out.error] : []),
    });
  }

  const passed = results.filter((r) => r.ok).length;
  const summary = {
    ok: passed === results.length,
    passed,
    total: results.length,
    results,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.ok) process.exitCode = 1;
}

async function cmdGit(positional, flags) {
  const sub = positional[1];
  if (sub === 'checkpoint') {
    const msg = positional.slice(2).join(' ') || flags.msg || 'chore(ai-env): checkpoint verified environment state';
    await execFileAsync('git', ['add', '-A'], { cwd: ROOT_DIR });
    const { stdout: status } = await execFileAsync('git', ['status', '--short'], { cwd: ROOT_DIR });
    if (!status.trim()) {
      console.log(JSON.stringify({ ok: true, committed: false, note: 'Working tree clean; nothing to commit.' }, null, 2));
      return;
    }
    await execFileAsync('git', ['commit', '-m', msg], { cwd: ROOT_DIR });
    const entry = await appendLedgerEntry({
      type: 'perf',
      summary: `Git checkpoint: ${msg}`,
      connector: 'git-sentinel',
      verified: true,
    });
    console.log(JSON.stringify({ ok: true, committed: true, message: msg, ledgerEntry: entry.id }, null, 2));
    return;
  }

  const out = await executeWithFallback('git-sentinel');
  console.log(JSON.stringify(out, null, 2));
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const cmd = positional[0] || 'context';

  switch (cmd) {
    case 'context':
      await cmdContext();
      break;
    case 'ask':
      await cmdAsk(positional.slice(1).join(' '));
      break;
    case 'discover':
      console.log(JSON.stringify(await discover(positional.slice(1).join(' ')), null, 2));
      break;
    case 'run': {
      const id = positional[1];
      const out = await executeWithFallback(id, {
        deep: Boolean(flags.deep),
        strictLive: Boolean(flags['strict-live']),
        emitConsole: true,
      });
      console.log(JSON.stringify(out, null, 2));
      if (!out.ok) process.exitCode = 1;
      break;
    }
    case 'test':
      await cmdTest(flags);
      break;
    case 'learn': {
      const triggers = String(flags.triggers || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const fallbacks = String(flags.fallbacks || 'terminal-probe')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await learn({
        id: flags.id,
        kind: flags.kind || 'integration',
        triggers,
        fallbacks,
        summary: flags.summary || '',
        scaffold: Boolean(flags.scaffold),
      });
      console.log(JSON.stringify({ ok: true, ...res }, null, 2));
      break;
    }
    case 'record': {
      const files = String(flags.files || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const entry = await appendLedgerEntry({
        type: flags.type || 'fix',
        summary: flags.summary || positional.slice(1).join(' '),
        files,
        connector: flags.connector || 'none',
        verified: flags.verified !== 'false',
      });
      console.log(JSON.stringify({ ok: true, entry }, null, 2));
      break;
    }
    case 'search-archive': {
      const hits = await searchArchive(positional.slice(1).join(' '), Number(flags.limit || 10));
      console.log(JSON.stringify({ ok: true, hits }, null, 2));
      break;
    }
    case 'git':
      await cmdGit(positional, flags);
      break;
    default:
      console.error(`Unknown command: ${cmd}. Use: context | ask | discover | run | test | learn | record | search-archive | git`);
      process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  process.exitCode = 1;
});

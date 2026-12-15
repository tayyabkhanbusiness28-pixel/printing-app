import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT_DIR, readJson, resolveRoot } from '../engine/fs-utils.mjs';

const execFileAsync = promisify(execFile);

export async function probe(ctx = {}) {
  const warnings = [];
  const pkg = await readJson(resolveRoot('package.json'), {});
  const depsCount = Object.keys(pkg.dependencies || {}).length;
  const devDepsCount = Object.keys(pkg.devDependencies || {}).length;

  let gitVersion = 'missing';
  try {
    const { stdout } = await execFileAsync('git', ['--version'], { cwd: ROOT_DIR });
    gitVersion = stdout.trim();
  } catch {
    warnings.push('Git CLI not available on PATH');
  }

  if (depsCount > 10) {
    warnings.push(`Runtime dependency count (${depsCount}) exceeds lightweight budget (<=10)`);
  }

  let buildCheck = 'skipped';
  if (ctx.deep) {
    try {
      await execFileAsync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['next', 'typegen'], {
        cwd: ROOT_DIR,
        timeout: 30000,
      });
      buildCheck = 'next-typegen-ok';
    } catch (err) {
      buildCheck = `failed: ${err.message.slice(0, 100)}`;
      warnings.push(`Deep terminal check failed: ${buildCheck}`);
    }
  }

  return {
    ok: warnings.length === 0 || !ctx.deep,
    channel: 'terminal',
    connector: 'terminal-probe',
    metrics: {
      node: process.version,
      next: pkg.dependencies?.next || 'unknown',
      depsCount,
      devDepsCount,
      gitVersion,
      buildCheck,
    },
    warnings,
  };
}

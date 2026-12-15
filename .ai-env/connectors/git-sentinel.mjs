import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT_DIR } from '../engine/fs-utils.mjs';

const execFileAsync = promisify(execFile);

export async function probe() {
  const warnings = [];
  try {
    const [{ stdout: branch }, { stdout: sha }, { stdout: status }, { stdout: log }] = await Promise.all([
      execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT_DIR }),
      execFileAsync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT_DIR }),
      execFileAsync('git', ['status', '--short'], { cwd: ROOT_DIR }),
      execFileAsync('git', ['log', '-n', '5', '--oneline'], { cwd: ROOT_DIR }),
    ]);

    const dirtyFiles = status.trim() ? status.trim().split('\n').length : 0;
    return {
      ok: true,
      channel: 'git',
      connector: 'git-sentinel',
      metrics: {
        branch: branch.trim(),
        head: sha.trim(),
        dirtyFiles,
      },
      warnings,
      data: {
        recentCommits: log.trim().split('\n').filter(Boolean),
        statusLines: status.trim().split('\n').filter(Boolean).slice(0, 20),
      },
    };
  } catch (err) {
    warnings.push(`Git unavailable: ${err.message}`);
    return {
      ok: false,
      channel: 'git',
      connector: 'git-sentinel',
      metrics: { branch: 'none', head: 'none', dirtyFiles: 0 },
      warnings,
    };
  }
}

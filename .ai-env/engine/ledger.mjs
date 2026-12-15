import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { AI_ENV_DIR, ROOT_DIR, readJson, writeJson } from './fs-utils.mjs';

const execFileAsync = promisify(execFile);
const HEAD_PATH = path.join(AI_ENV_DIR, 'ledger', 'HEAD.json');
const RECENT_MD_PATH = path.join(AI_ENV_DIR, 'ledger', 'RECENT.md');
const ARCHIVE_DIR = path.join(AI_ENV_DIR, 'ledger', 'archive');
const MAX_HEAD_ENTRIES = 15;

async function getGitShortRef() {
  try {
    const { stdout: branch } = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT_DIR });
    const { stdout: sha } = await execFileAsync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT_DIR });
    return `${branch.trim()}@${sha.trim()}`;
  } catch {
    return 'no-git';
  }
}

export async function readHead() {
  return (
    (await readJson(HEAD_PATH)) || {
      schema: 'ai-env-ledger-head-v1',
      maxEntries: MAX_HEAD_ENTRIES,
      archivedCount: 0,
      entries: [],
    }
  );
}

function renderRecentMarkdown(head) {
  const lines = [
    `# RECENT LEDGER (Bounded <= ${head.maxEntries} entries | Archived: ${head.archivedCount})`,
    '> Read this file or `.ai-env/ledger/HEAD.json` first. Older entries live in `.ai-env/ledger/archive/`.',
    '',
  ];
  if (!head.entries.length) {
    lines.push('_No entries recorded yet._');
  } else {
    for (const e of head.entries) {
      const files = e.files?.length ? ` [${e.files.join(', ')}]` : '';
      const mark = e.verified ? 'OK' : 'UNVERIFIED';
      lines.push(`- **${e.id}** (${e.type}, ${mark}, \`${e.git}\`) — ${e.summary}${files} _(connector: ${e.connector || 'none'})_`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export async function appendLedgerEntry({ type = 'fix', summary, files = [], connector = 'none', verified = true }) {
  const head = await readHead();
  const now = new Date();
  const dateTag = now.toISOString().slice(0, 10).replace(/-/g, '');
  const seq = String((head.entries.length + head.archivedCount + 1)).padStart(3, '0');
  const cleanSummary = String(summary || 'No summary provided').replace(/\s+/g, ' ').trim().slice(0, 140);
  const gitRef = await getGitShortRef();

  const entry = {
    id: `L-${dateTag}-${seq}`,
    ts: now.toISOString(),
    type,
    summary: cleanSummary,
    files: Array.isArray(files) ? files.slice(0, 8) : [],
    connector,
    git: gitRef,
    verified: Boolean(verified),
  };

  head.entries.unshift(entry);

  // Enforce strict bounded window so HEAD.json never bloats over time
  if (head.entries.length > MAX_HEAD_ENTRIES) {
    const overflow = head.entries.splice(MAX_HEAD_ENTRIES);
    await fs.mkdir(ARCHIVE_DIR, { recursive: true });
    for (const old of overflow) {
      const month = (old.ts || now.toISOString()).slice(0, 7);
      const archiveFile = path.join(ARCHIVE_DIR, `${month}.jsonl`);
      await fs.appendFile(archiveFile, `${JSON.stringify(old)}\n`, 'utf8');
      head.archivedCount += 1;
    }
  }

  await writeJson(HEAD_PATH, head);
  await fs.writeFile(RECENT_MD_PATH, renderRecentMarkdown(head), 'utf8');
  return entry;
}

export async function searchArchive(query, limit = 10) {
  const terms = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const matches = [];
  let files = [];
  try {
    files = (await fs.readdir(ARCHIVE_DIR)).filter((f) => f.endsWith('.jsonl')).sort().reverse();
  } catch {
    return matches;
  }

  for (const file of files) {
    const content = await fs.readFile(path.join(ARCHIVE_DIR, file), 'utf8');
    const lines = content.split('\n').filter(Boolean).reverse();
    for (const line of lines) {
      const hay = line.toLowerCase();
      if (!terms.length || terms.every((t) => hay.includes(t))) {
        matches.push(JSON.parse(line));
        if (matches.length >= limit) return matches;
      }
    }
  }
  return matches;
}

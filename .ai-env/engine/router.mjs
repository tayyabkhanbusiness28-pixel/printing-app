import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AI_ENV_DIR, ROOT_DIR, exists, readJson, writeJson } from './fs-utils.mjs';

const REGISTRY_PATH = path.join(AI_ENV_DIR, 'connectors', 'registry.json');
const PATTERNS_PATH = path.join(AI_ENV_DIR, 'knowledge', 'patterns.json');

export async function readRegistry() {
  return (await readJson(REGISTRY_PATH)) || { version: '1.0.0', connectors: [] };
}

export async function readPatterns() {
  return (await readJson(PATTERNS_PATH)) || { version: '1.0.0', maxPatterns: 64, patterns: [] };
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9_-]+/)
    .filter((t) => t.length > 1);
}

function scoreOverlap(terms, haystackList) {
  if (!terms.length) return 0;
  const hay = haystackList.map((s) => String(s).toLowerCase());
  let score = 0;
  for (const term of terms) {
    for (const item of hay) {
      if (item === term) score += 3;
      else if (item.includes(term) || term.includes(item)) score += 1;
    }
  }
  return score;
}

/**
 * Zero-token local Mini-LLM discovery: ranks connectors & known patterns by keyword/trigger overlap.
 */
export async function discover(query) {
  const terms = tokenize(query);
  const [registry, knowledge] = await Promise.all([readRegistry(), readPatterns()]);

  const rankedConnectors = registry.connectors
    .map((c) => ({
      ...c,
      score: scoreOverlap(terms, [c.id, c.kind, ...(c.triggers || []), c.description || '']),
    }))
    .sort((a, b) => b.score - a.score);

  const rankedPatterns = knowledge.patterns
    .map((p) => ({
      ...p,
      score: scoreOverlap(terms, [p.id, ...(p.keywords || []), p.resolution || '']),
    }))
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score);

  return {
    query,
    primary: rankedConnectors[0] || null,
    connectors: rankedConnectors.slice(0, 4),
    patterns: rankedPatterns.slice(0, 3),
  };
}

/**
 * Lazy-imports ONLY the requested connector and automatically falls back through `fallbacks[]` on failure.
 */
export async function executeWithFallback(connectorId, ctx = {}) {
  const registry = await readRegistry();
  const byId = new Map(registry.connectors.map((c) => [c.id, c]));
  const start = byId.get(connectorId);

  if (!start) {
    return {
      ok: false,
      primary: connectorId,
      executed: null,
      fallbackUsed: false,
      chain: [],
      error: `Unknown connector: ${connectorId}`,
    };
  }

  // BFS-ordered fallback queue without cycles
  const queue = [start.id];
  const visited = new Set();
  const chain = [];

  while (queue.length > 0) {
    const id = queue.shift();
    if (visited.has(id)) continue;
    visited.add(id);

    const meta = byId.get(id);
    if (!meta) continue;

    const absModule = path.join(ROOT_DIR, meta.module);
    const t0 = Date.now();
    try {
      const mod = await import(pathToFileURL(absModule).href);
      if (typeof mod.probe !== 'function') {
        throw new Error(`Connector ${id} missing probe() export`);
      }
      const res = await mod.probe(ctx);
      const durationMs = Date.now() - t0;
      chain.push({ id, ok: Boolean(res?.ok), durationMs, channel: res?.channel || meta.kind });

      if (res?.ok && !res?.fallbackRequired) {
        return {
          ok: true,
          primary: start.id,
          executed: id,
          fallbackUsed: id !== start.id,
          chain,
          durationMs,
          result: res,
        };
      }

      // Queue fallbacks when probe fails or explicitly requests fallback
      for (const fb of meta.fallbacks || []) {
        if (!visited.has(fb)) queue.push(fb);
      }
      // If no fallback left, return this last result
      if (queue.length === 0) {
        return {
          ok: Boolean(res?.ok),
          primary: start.id,
          executed: id,
          fallbackUsed: id !== start.id,
          chain,
          durationMs,
          result: res,
        };
      }
    } catch (err) {
      const durationMs = Date.now() - t0;
      chain.push({ id, ok: false, durationMs, error: err.message });
      for (const fb of meta.fallbacks || []) {
        if (!visited.has(fb)) queue.push(fb);
      }
      if (queue.length === 0) {
        return {
          ok: false,
          primary: start.id,
          executed: id,
          fallbackUsed: id !== start.id,
          chain,
          durationMs,
          error: err.message,
        };
      }
    }
  }

  return { ok: false, primary: start.id, executed: null, fallbackUsed: false, chain, error: 'Exhausted fallback chain' };
}

/**
 * Self-growing intelligence: registers/merges a connector & deduplicates knowledge patterns without bloat.
 */
export async function learn({
  id,
  kind = 'integration',
  triggers = [],
  fallbacks = ['terminal-probe'],
  summary = '',
  scaffold = false,
}) {
  if (!id || !/^[a-z0-9-]+$/.test(id)) {
    throw new Error('Connector id must be lowercase kebab-case (e.g. "redis-cache-probe").');
  }

  const registry = await readRegistry();
  const knowledge = await readPatterns();
  const relModule = `.ai-env/connectors/${id}.mjs`;
  const absModule = path.join(ROOT_DIR, relModule);

  const validFallbacks = fallbacks.filter((f) => f && f !== id);
  const existingIdx = registry.connectors.findIndex((c) => c.id === id);

  let action = 'updated';
  if (existingIdx >= 0) {
    const prev = registry.connectors[existingIdx];
    const mergedTriggers = Array.from(new Set([...(prev.triggers || []), ...triggers])).slice(0, 16);
    const mergedFallbacks = Array.from(new Set([...(prev.fallbacks || []), ...validFallbacks])).slice(0, 6);
    registry.connectors[existingIdx] = {
      ...prev,
      kind: kind || prev.kind,
      triggers: mergedTriggers,
      fallbacks: mergedFallbacks,
      description: summary || prev.description,
      status: (await exists(absModule)) ? 'verified' : prev.status,
    };
  } else {
    action = 'created';
    registry.connectors.push({
      id,
      kind,
      triggers: Array.from(new Set(triggers)).slice(0, 16),
      fallbacks: validFallbacks,
      module: relModule,
      probe: `${id}-metadata-probe`,
      status: scaffold || (await exists(absModule)) ? 'verified' : 'draft',
      description: summary || `Auto-discovered ${kind} connector for ${id}.`,
    });
  }

  if (scaffold && !(await exists(absModule))) {
    const template = `export async function probe() {
  return {
    ok: true,
    channel: '${kind}',
    connector: '${id}',
    metrics: { status: 'scaffolded', checkedAt: new Date().toISOString() },
    warnings: [],
    data: { note: ${JSON.stringify(summary || 'Custom lazy connector')} }
  };
}
`;
    await fs.writeFile(absModule, template, 'utf8');
  }

  registry.updatedAt = new Date().toISOString();
  await writeJson(REGISTRY_PATH, registry);

  // Upsert compact deduplicated pattern if summary was provided
  if (summary) {
    const pId = `P-${id.toUpperCase()}`;
    const pIdx = knowledge.patterns.findIndex((p) => p.id === pId);
    const entry = {
      id: pId,
      keywords: Array.from(new Set([id, ...triggers])).slice(0, 12),
      connectorId: id,
      fallbacks: validFallbacks,
      resolution: summary.slice(0, 220),
    };
    if (pIdx >= 0) {
      knowledge.patterns[pIdx] = entry;
    } else {
      knowledge.patterns.unshift(entry);
      const maxP = knowledge.maxPatterns || 64;
      if (knowledge.patterns.length > maxP) {
        knowledge.patterns.length = maxP;
      }
    }
    await writeJson(PATTERNS_PATH, knowledge);
  }

  return { action, id, module: relModule, patternUpdated: Boolean(summary) };
}

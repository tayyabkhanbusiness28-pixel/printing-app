import fs from 'node:fs/promises';
import { readJson, resolveRoot } from '../engine/fs-utils.mjs';

export async function probe() {
  const warnings = [];
  const tokens = await readJson(resolveRoot('src', 'styles', 'theme.tokens.json'));
  const blueprint = await readJson(resolveRoot('.ai-env', 'design', 'figma-blueprint.json'));
  const globalsCss = await fs.readFile(resolveRoot('src', 'app', 'globals.css'), 'utf8').catch(() => '');

  if (!tokens?.colors) warnings.push('Missing src/styles/theme.tokens.json');
  if (!blueprint?.colors) warnings.push('Missing .ai-env/design/figma-blueprint.json');

  let matchedCss = 0;
  let matchedBlueprint = 0;
  const entries = Object.entries(tokens?.colors || {});

  for (const [key, hex] of entries) {
    if (globalsCss.toLowerCase().includes(hex.toLowerCase())) {
      matchedCss += 1;
    } else {
      warnings.push(`Token "${key}" (${hex}) missing in src/app/globals.css`);
    }
    if (blueprint?.colors?.[key]?.toLowerCase() === hex.toLowerCase()) {
      matchedBlueprint += 1;
    } else {
      warnings.push(`Token "${key}" (${hex}) out of sync with figma-blueprint.json`);
    }
  }

  return {
    ok: warnings.length === 0 && entries.length > 0,
    channel: 'design',
    connector: 'theme-parity',
    metrics: {
      themeName: tokens?.name || 'unknown',
      totalTokens: entries.length,
      matchedCss,
      matchedBlueprint,
    },
    warnings,
  };
}

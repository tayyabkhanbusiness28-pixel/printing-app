import fs from 'node:fs/promises';
import { resolveRoot, walkFiles } from '../engine/fs-utils.mjs';

export async function probe() {
  const warnings = [];
  const pageTsx = resolveRoot('src', 'app', 'page.tsx');
  const pageJs = resolveRoot('src', 'app', 'page.js');
  const pageSrc = await fs.readFile(pageTsx, 'utf8').catch(() => fs.readFile(pageJs, 'utf8').catch(() => ''));
  const lazyFiles = [
    ...(await walkFiles(resolveRoot('src', 'components', 'lazy'))),
    ...(await walkFiles(resolveRoot('src', 'components', 'dashboard'))),
    ...(await walkFiles(resolveRoot('src', 'components', 'printing'))),
  ];

  const usesDynamic = pageSrc.includes('next/dynamic') || lazyFiles.length > 0;

  let dynamicImportsCount = 0;
  let suspenseCount = 0;
  const allSrc = await walkFiles(resolveRoot('src'));
  for (const file of allSrc) {
    const text = await fs.readFile(file, 'utf8');
    if (text.includes('next/dynamic')) dynamicImportsCount += 1;
    if (text.includes('<Suspense')) suspenseCount += 1;
  }

  if (dynamicImportsCount === 0) warnings.push('No next/dynamic lazy-loaded client chunks found in src/');
  if (suspenseCount === 0) warnings.push('No <Suspense> boundaries found in src/');
  if (lazyFiles.length === 0) warnings.push('No lazy modules inside src/components/lazy/');

  return {
    ok: usesDynamic && dynamicImportsCount > 0 && suspenseCount > 0 && lazyFiles.length > 0,
    channel: 'performance',
    connector: 'lazy-audit',
    metrics: {
      lazyModulesCount: lazyFiles.length,
      filesUsingNextDynamic: dynamicImportsCount,
      filesUsingSuspense: suspenseCount,
    },
    warnings,
  };
}

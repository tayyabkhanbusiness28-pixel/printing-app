import fs from 'node:fs/promises';
import path from 'node:path';
import { ROOT_DIR, resolveRoot, walkFiles } from '../engine/fs-utils.mjs';

const REQUIRED_HEADERS = [
  'X-Frame-Options',
  'X-Content-Type-Options',
  'Referrer-Policy',
  'Permissions-Policy',
  'Content-Security-Policy',
];

const UNSAFE_PATTERNS = [
  { name: 'private-key', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'openai-key', regex: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { name: 'eval-call', regex: /\beval\s*\(/ },
  { name: 'dangerous-html', regex: /dangerouslySetInnerHTML/ },
];

export async function probe() {
  const warnings = [];
  const nextConfigPath = resolveRoot('next.config.mjs');
  const nextConfig = await fs.readFile(nextConfigPath, 'utf8').catch(() => '');

  const missingHeaders = REQUIRED_HEADERS.filter((h) => !nextConfig.includes(h));
  const poweredByDisabled = nextConfig.includes('poweredByHeader: false');
  if (missingHeaders.length) warnings.push(`Missing headers in next.config.mjs: ${missingHeaders.join(', ')}`);
  if (!poweredByDisabled) warnings.push('poweredByHeader: false not set in next.config.mjs');

  const srcFiles = await walkFiles(resolveRoot('src'));
  const findings = [];
  for (const file of srcFiles) {
    const content = await fs.readFile(file, 'utf8');
    for (const rule of UNSAFE_PATTERNS) {
      if (rule.regex.test(content)) {
        findings.push(`${rule.name} in ${path.relative(ROOT_DIR, file)}`);
      }
    }
  }
  if (findings.length) warnings.push(`Unsafe patterns: ${findings.join('; ')}`);

  return {
    ok: missingHeaders.length === 0 && poweredByDisabled && findings.length === 0,
    channel: 'security',
    connector: 'security-audit',
    metrics: {
      headersVerified: REQUIRED_HEADERS.length - missingHeaders.length,
      headersTotal: REQUIRED_HEADERS.length,
      poweredByDisabled,
      filesScanned: srcFiles.length,
      findingsCount: findings.length,
    },
    warnings,
  };
}

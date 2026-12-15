import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { useMultiFileAuthState } from '@whiskeysockets/baileys';
import { config } from '../config/env.ts';

const BACKUP_FILE = path.join(config.authDir, 'session.enc.json');

function deriveKey(): Buffer {
  return crypto.createHash('sha256').update(config.sessionSecret).digest();
}

export async function encryptCredentialsSnapshot(): Promise<void> {
  try {
    const credsPath = path.join(config.authDir, 'creds.json');
    const raw = await fs.readFile(credsPath, 'utf8');
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(), iv);
    const enc = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    await fs.writeFile(
      BACKUP_FILE,
      JSON.stringify({
        alg: 'aes-256-gcm',
        iv: iv.toString('base64'),
        tag: tag.toString('base64'),
        data: enc.toString('base64'),
        updatedAt: new Date().toISOString(),
      }),
      'utf8',
    );
  } catch {
    // Creds might not exist prior to pairing
  }
}

export async function restoreEncryptedSnapshotIfMissing(): Promise<void> {
  const credsPath = path.join(config.authDir, 'creds.json');
  try {
    await fs.access(credsPath);
    return;
  } catch {
    // Try restoring from encrypted backup
  }

  try {
    const rawBackup = await fs.readFile(BACKUP_FILE, 'utf8');
    const parsed = JSON.parse(rawBackup) as { iv: string; tag: string; data: string };
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      deriveKey(),
      Buffer.from(parsed.iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(parsed.data, 'base64')),
      decipher.final(),
    ]).toString('utf8');
    await fs.mkdir(config.authDir, { recursive: true });
    await fs.writeFile(credsPath, dec, 'utf8');
  } catch {
    // No encrypted backup present yet
  }
}

export async function clearAuthFolder(): Promise<void> {
  try {
    const entries = await fs.readdir(config.authDir, { withFileTypes: true });
    for (const entry of entries) {
      const target = path.join(config.authDir, entry.name);
      await fs.rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }).catch(() => {});
    }
  } catch {
    // Folder does not exist or is locked; ignore safely on Windows
  }
}

export async function hasPersistedSession(): Promise<boolean> {
  try {
    await fs.access(path.join(config.authDir, 'creds.json'));
    return true;
  } catch {
    return false;
  }
}

export async function loadBaileysAuthState() {
  await fs.mkdir(config.authDir, { recursive: true });
  await restoreEncryptedSnapshotIfMissing();
  return useMultiFileAuthState(config.authDir);
}

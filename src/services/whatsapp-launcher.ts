import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

declare global {
  var __spWaLaunchPromise: Promise<boolean> | undefined;
}

function getLocalServicePort(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') return null;
    return parsed.port || '4001';
  } catch {
    return null;
  }
}

async function pingHealth(baseUrl: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Ensures the separate Express + Baileys whatsapp-service OS process is running when
 * configured for localhost/127.0.0.1. Does NOT run Baileys inside Next.js.
 */
export async function ensureLocalWhatsAppServiceRunning(): Promise<boolean> {
  if (process.env.WHATSAPP_MOCK_MODE === 'true' || process.env.WHATSAPP_AUTO_START === 'false') {
    return false;
  }

  const baseUrl = (process.env.WHATSAPP_SERVICE_URL || 'http://127.0.0.1:4001').replace(/\/$/, '');
  const targetPort = getLocalServicePort(baseUrl);
  if (!targetPort) return false;

  if (await pingHealth(baseUrl)) return true;

  if (global.__spWaLaunchPromise) {
    return global.__spWaLaunchPromise;
  }

  global.__spWaLaunchPromise = (async () => {
    try {
      const serviceDir = path.join(process.cwd(), 'whatsapp-service');
      const entryFile = path.join(process.cwd(), 'whatsapp-service', 'src', 'server.ts');
      if (!fs.existsSync(entryFile)) return false;

      const dataDir = path.join(process.cwd(), '.data');
      fs.mkdirSync(dataDir, { recursive: true });
      const logPath = path.join(dataDir, 'whatsapp-service.log');
      const outFd = fs.openSync(logPath, 'a');

      const childEnv = { ...process.env, PORT: targetPort };
      const child = spawn(process.execPath, ['src/server.ts'], {
        cwd: serviceDir,
        detached: true,
        windowsHide: true,
        stdio: ['ignore', outFd, outFd],
        env: childEnv,
      });
      child.unref();
      fs.closeSync(outFd);

      const deadline = Date.now() + 6000;
      while (Date.now() < deadline) {
        if (await pingHealth(baseUrl)) return true;
        await new Promise((r) => setTimeout(r, 250));
      }
      return false;
    } catch {
      return false;
    } finally {
      global.__spWaLaunchPromise = undefined;
    }
  })();

  return global.__spWaLaunchPromise;
}

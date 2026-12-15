import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const waProc = spawn(process.execPath, ['src/server.ts'], {
  cwd: path.join(root, 'whatsapp-service'),
  env: { ...process.env, PORT: '4001' },
  stdio: 'inherit',
});

const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const nextProc = spawn(process.execPath, [nextBin, 'dev'], {
  cwd: root,
  stdio: 'inherit',
});

function shutdown(signal) {
  waProc.kill(signal);
  nextProc.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

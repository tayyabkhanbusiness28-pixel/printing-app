import http from 'node:http';
import cors from 'cors';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { disconnectWhatsApp, restoreSessionOnBoot } from './baileys/connection.ts';
import { attachSocketServer, getRuntimeStatus } from './baileys/status.ts';
import { config } from './config/env.ts';
import { requireServiceApiKey } from './middleware/auth.middleware.ts';
import { rateLimitMiddleware } from './middleware/rateLimit.middleware.ts';
import { whatsappRouter } from './routes/whatsapp.routes.ts';

const app = express();
const server = http.createServer(app);

const allowedOrigins = Array.from(
  new Set([config.nextAppUrl, 'http://localhost:3000', 'http://127.0.0.1:3000']),
);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);
app.use(express.json({ limit: '15mb' }));
app.use(rateLimitMiddleware);

const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
  },
});

attachSocketServer(io);

io.on('connection', (socket) => {
  const s = getRuntimeStatus();
  socket.emit('whatsapp:status', {
    connectionStatus: s.connectionStatus,
    phoneNumber: s.phoneNumber,
    lastConnectedAt: s.lastConnectedAt,
  });
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'smartprint-whatsapp-service', status: getRuntimeStatus().connectionStatus });
});

app.use('/api/whatsapp', requireServiceApiKey, whatsappRouter);

server.listen(config.port, () => {
  console.info(`[WhatsApp Service] Listening on http://127.0.0.1:${config.port} (mock=${config.mockMode})`);
  void restoreSessionOnBoot();
});

async function shutdown(signal: string): Promise<void> {
  console.info(`[WhatsApp Service] Received ${signal}, shutting down gracefully...`);
  await disconnectWhatsApp(false);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

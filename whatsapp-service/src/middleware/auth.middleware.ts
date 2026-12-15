import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env.ts';

export function requireServiceApiKey(req: Request, res: Response, next: NextFunction): void {
  if (!config.apiKey) {
    res.status(500).json({ ok: false, error: 'WHATSAPP_SERVICE_API_KEY not configured on server' });
    return;
  }

  const provided = req.header('x-service-api-key');
  if (!provided || provided !== config.apiKey) {
    res.status(401).json({ ok: false, error: 'Unauthorized service API key' });
    return;
  }
  next();
}

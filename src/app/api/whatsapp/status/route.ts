import { NextResponse } from 'next/server';
import { requireAdminOrService } from '@/lib/auth/session';
import {
  getWhatsAppSettings,
  listWhatsAppMessages,
  updateWhatsAppSettings,
} from '@/services/whatsapp-repository';
import { ensureLocalWhatsAppServiceRunning } from '@/services/whatsapp-launcher';
import { callWhatsAppService } from '@/services/whatsapp.service';

export async function GET(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  await ensureLocalWhatsAppServiceRunning();

  const [settings, messages, serviceRes] = await Promise.all([
    getWhatsAppSettings(),
    listWhatsAppMessages(),
    callWhatsAppService('/api/whatsapp/status'),
  ]);

  const serviceOnline = serviceRes.ok && Boolean(serviceRes.data.ok);
  const serviceError = !serviceRes.ok && !serviceRes.data.offline
    ? String(serviceRes.data.error || `WhatsApp service returned HTTP ${serviceRes.status}`)
    : null;
  const liveStatus = serviceOnline
    ? ((serviceRes.data.connectionStatus as typeof settings.connectionStatus) || settings.connectionStatus)
    : settings.connectionStatus;
  const livePhone = serviceOnline ? String(serviceRes.data.phoneNumber || settings.phoneNumber || '') : settings.phoneNumber;

  if (serviceOnline && (liveStatus !== settings.connectionStatus || livePhone !== settings.phoneNumber)) {
    await updateWhatsAppSettings({
      connectionStatus: liveStatus,
      phoneNumber: livePhone,
      lastConnectedAt: liveStatus === 'Connected' ? new Date().toISOString() : settings.lastConnectedAt,
    });
  }

  const sentCount = messages.filter(
    (m) => m.status === 'Submitted' || m.status === 'Delivered' || m.status === 'Read',
  ).length;
  const failedCount = messages.filter((m) => m.status === 'Failed').length;
  const queuedCount = messages.filter((m) => m.status === 'Queued' || m.status === 'Pending').length;
  const lastMsg = messages.find((m) => m.sentAt) || messages[0] || null;

  return NextResponse.json(
    {
      ok: true,
      serviceOnline,
      serviceError,
      connectionType: 'Baileys',
      connectionStatus: serviceOnline ? liveStatus : 'Disconnected',
      phoneNumber: livePhone,
      lastConnectedAt: settings.lastConnectedAt,
      lastMessageSentAt: lastMsg?.sentAt || settings.lastMessageAt,
      totalMessagesSent: sentCount,
      failedMessages: failedCount,
      queuedMessages: queuedCount,
      serviceUrl: process.env.WHATSAPP_SERVICE_URL || 'http://127.0.0.1:4001',
      settings,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

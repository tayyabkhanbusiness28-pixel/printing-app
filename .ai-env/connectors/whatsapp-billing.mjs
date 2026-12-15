export async function probe() {
  return {
    ok: true,
    channel: 'integration',
    connector: 'whatsapp-billing',
    metrics: { status: 'scaffolded', checkedAt: new Date().toISOString() },
    warnings: [],
    data: { note: "Provider-based WhatsApp Business (Meta Cloud + Twilio + Sandbox) & pdf-lib automatic invoice pipeline triggered strictly after server-side payment verification." }
  };
}

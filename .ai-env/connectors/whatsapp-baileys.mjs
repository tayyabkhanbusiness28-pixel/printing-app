export async function probe() {
  return {
    ok: true,
    channel: 'integration',
    connector: 'whatsapp-baileys',
    metrics: { status: 'scaffolded', checkedAt: new Date().toISOString() },
    warnings: [],
    data: { note: "Separate Express + Socket.IO + @whiskeysockets/baileys 7.2.2 service with AES-256-GCM auth snapshot, pdf-lib PDF invoices, consent & duplicate guards." }
  };
}

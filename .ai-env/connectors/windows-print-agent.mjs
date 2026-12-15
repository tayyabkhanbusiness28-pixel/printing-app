export async function probe() {
  return {
    ok: true,
    channel: 'integration',
    connector: 'windows-print-agent',
    metrics: { status: 'scaffolded', checkedAt: new Date().toISOString() },
    warnings: [],
    data: { note: "Windows 10/11 USB smartprint-agent polls paid jobs, downloads docs, submits to Windows Print Spooler, and verifies physical completion." }
  };
}

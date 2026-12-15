import { NextResponse } from 'next/server';
import { isMongoConfigured } from '@/lib/db/mongoose';
import { getSubscriptionState, listPayments, listPrintJobs } from '@/services/print-repository';

export async function GET() {
  const databaseEnabled = isMongoConfigured();
  const [items, subscription, payments] = await Promise.all([
    listPrintJobs(),
    getSubscriptionState(),
    listPayments(),
  ]);

  return NextResponse.json(
    {
      ok: true,
      databaseEnabled,
      items,
      subscription,
      payments,
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}

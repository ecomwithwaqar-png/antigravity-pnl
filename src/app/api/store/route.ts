import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import prisma from '@/lib/prisma';

export async function GET() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.storeId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const store = await prisma.store.findUnique({
      where: { id: session.storeId },
      include: { platformAccounts: true },
    });

    if (!store) {
      return NextResponse.json({ error: 'Store not found' }, { status: 404 });
    }

    // Return safe data without encrypted tokens string
    return NextResponse.json({
      id: store.id,
      shopDomain: store.shopDomain,
      name: store.name,
      currency: store.currency,
      timezone: store.timezone,
      platformAccounts: store.platformAccounts.map((p) => ({
        id: p.id,
        platform: p.platform,
        accountId: p.accountId,
        connectedAt: p.connectedAt,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch store data:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

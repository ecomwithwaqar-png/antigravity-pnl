import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhook } from '@/utils/hmac';
import prisma from '@/lib/prisma';

export async function POST(request: NextRequest) {
  // Read body as text for signature verification
  const rawBody = await request.text();
  const hmacHeader = request.headers.get('x-shopify-hmac-sha256');
  const topicHeader = request.headers.get('x-shopify-topic');
  const shopDomain = request.headers.get('x-shopify-shop-domain');

  if (!hmacHeader || !topicHeader || !shopDomain) {
    return NextResponse.json({ error: 'Missing Shopify headers' }, { status: 400 });
  }

  const apiSecret = process.env.SHOPIFY_API_SECRET;
  if (!apiSecret) {
      return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
  }

  // Verify the webhook is really from Shopify
  const isValid = verifyWebhook(rawBody, hmacHeader, apiSecret);
  
  if (!isValid) {
    console.error(`Invalid webhook signature for ${shopDomain}`);
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // When the app is uninstalled:
    // Mark the store as inactive so background workers stop syncing it.
    // We don't delete data so they can resume later, but we flag it inactive.
    if (topicHeader === 'app/uninstalled') {
        await prisma.store.update({
            where: { shopDomain: shopDomain },
            data: { isActive: false },
        });
        console.log(`Successfully marked store ${shopDomain} as inactive following uninstall webhook`);
    }

    return NextResponse.json({ success: true, message: 'Webhook processed' });
  } catch (err: any) {
    console.error('Webhook processing error:', err);
    return NextResponse.json({ error: 'Internal server error while processing webhook' }, { status: 500 });
  }
}

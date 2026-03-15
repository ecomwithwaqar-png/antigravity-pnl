import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const shop = searchParams.get('shop');

  if (!shop || !shop.match(/^[a-zA-Z0-9-]+\.myshopify\.com$/)) {
    return NextResponse.json({ error: 'Missing or invalid shop parameter' }, { status: 400 });
  }

  const clientId = process.env.SHOPIFY_API_KEY;
  const scopes = process.env.SHOPIFY_SCOPES || 'read_products,write_products,read_orders';
  // Vercel apps: process.env.VERCEL_URL is usually available, or we use APP_URL
  const appUrl = process.env.APP_URL || `https://${process.env.VERCEL_URL}`;
  
  if (!appUrl) {
    return NextResponse.json({ error: 'APP_URL is not configured' }, { status: 500 });
  }

  const redirectUri = `${appUrl}/api/shopify/callback`;
  
  // Create a random state nonce
  const nonce = crypto.randomBytes(16).toString('hex');
  
  // In a production app, we should save this nonce to a cookie or KV store to verify in callback
  const response = NextResponse.redirect(
    `https://${shop}/admin/oauth/authorize?client_id=${clientId}&scope=${scopes}&redirect_uri=${redirectUri}&state=${nonce}`
  );

  // Set cookie for state verification
  response.cookies.set('shopify_oauth_state', nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 300 // 5 minutes
  });

  return response;
}

import { NextRequest, NextResponse } from 'next/server';
import { verifyShopifyHmac } from '@/utils/hmac';
import prisma from '@/lib/prisma';
import { encrypt } from '@/lib/crypto';
import { getSession } from '@/lib/session';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const shop = searchParams.get('shop');
  const code = searchParams.get('code');
  const hmac = searchParams.get('hmac');
  // Optional but recommended for OAuth 2.0 validation:
  const state = searchParams.get('state');

  // Verify inputs
  if (!shop || !code || !hmac) {
    return NextResponse.json({ error: 'Missing required OAuth parameters.' }, { status: 400 });
  }

  // Convert searchParams to absolute Object format for verification
  const queryObj: Record<string, string> = {};
  searchParams.forEach((val, key) => {
    queryObj[key] = val;
  });

  // Verify HMAC signature
  const apiSecret = process.env.SHOPIFY_API_SECRET;
  if (!apiSecret) {
    console.error('Missing SHOPIFY_API_SECRET missing in environment variables');
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }

  const isValidHmac = verifyShopifyHmac(queryObj, apiSecret);
  if (!isValidHmac) {
    return NextResponse.json({ error: 'Invalid HMAC signature. Security verification failed.' }, { status: 401 });
  }

  // Exchange code for access token
  const clientId = process.env.SHOPIFY_API_KEY;
  if (!clientId) {
    return NextResponse.json({ error: 'Missing SHOPIFY_API_KEY in environment variables' }, { status: 500 });
  }

  let accessTokenResponse;
  try {
    const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: apiSecret,
        code,
      }),
    });
    
    accessTokenResponse = await res.json();
    
    if (!res.ok) {
        throw new Error(accessTokenResponse.error_description || 'Failed to exchange token');
    }
  } catch (error) {
    console.error('Failed to exchange auth code for access token:', error);
    return NextResponse.json({ error: 'OAuth exchange failed' }, { status: 500 });
  }

  const accessToken = accessTokenResponse.access_token;

  // Now fetch basic store data to populate DB
  let storeInfo;
  try {
    const res = await fetch(`https://${shop}/admin/api/2024-01/shop.json`, {
      method: 'GET',
      headers: {
        'X-Shopify-Access-Token': accessToken,
      },
    });
    
    if (!res.ok) {
        throw new Error(`Failed to fetch shop info: ${res.statusText}`);
    }
    
    const shopData = await res.json();
    storeInfo = shopData.shop;
  } catch (error) {
    console.error('Failed to fetch store info via Shopify API:', error);
    return NextResponse.json({ error: 'Failed to access store details' }, { status: 500 });
  }

  // Save to database
  try {
    const encryptedToken = encrypt(accessToken);

    const store = await prisma.store.upsert({
      where: { shopDomain: shop },
      update: {
        accessToken: encryptedToken,
        name: storeInfo.name,
        ownerEmail: storeInfo.email,
        currency: storeInfo.currency,
        timezone: storeInfo.iana_timezone,
        isActive: true,
      },
      create: {
        shopDomain: shop,
        accessToken: encryptedToken,
        name: storeInfo.name,
        ownerEmail: storeInfo.email,
        currency: storeInfo.currency,
        timezone: storeInfo.iana_timezone,
        isActive: true,
      },
    });

    // Auto-create a User mapped 1-to-1 to this store to handle standard sessions
    const user = await prisma.user.upsert({
      where: { storeId: store.id },
      update: { email: storeInfo.email },
      create: { 
          storeId: store.id,
          email: storeInfo.email,
      },
    });

    // Save session using iron-session
    const session = await getSession();
    session.shopDomain = shop;
    session.storeId = store.id;
    session.userId = user.id;
    session.isLoggedIn = true;
    await session.save();

  } catch (error) {
    console.error('Database transaction failed during OAuth callback:', error);
    return NextResponse.json({ error: 'Database transaction failed' }, { status: 500 });
  }
  
  // Clean up nonce cookie (optional but good practice)
  const response = NextResponse.redirect(`https://admin.shopify.com/store/${shop.replace('.myshopify.com', '')}/apps/${clientId}`);
  response.cookies.delete('shopify_oauth_state');
  
  return response;
}

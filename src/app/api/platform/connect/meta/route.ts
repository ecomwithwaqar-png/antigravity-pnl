import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';

export async function GET() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.storeId) {
    return NextResponse.json({ error: 'Unauthorized. Please open via Shopify.' }, { status: 401 });
  }

  const appId = process.env.META_APP_ID;
  const redirectUri = `${process.env.APP_URL}/api/platform/callback/meta`;

  if (!appId || !process.env.APP_URL) {
    return NextResponse.json({ error: 'Meta App ID or APP_URL not configured.' }, { status: 500 });
  }

  const scopes = 'ads_management,ads_read,read_insights';
  // State holds the storeId so we know which store to attach it to in the callback
  const state = session.storeId;

  const authUrl = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}&scope=${scopes}`;

  return NextResponse.redirect(authUrl);
}

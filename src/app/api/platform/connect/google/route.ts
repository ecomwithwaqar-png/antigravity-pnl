import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';

export async function GET() {
  const session = await getSession();

  if (!session.isLoggedIn || !session.storeId) {
    return NextResponse.json({ error: 'Unauthorized. Please open via Shopify.' }, { status: 401 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = `${process.env.APP_URL}/api/platform/callback/google`;

  if (!clientId || !process.env.APP_URL) {
    return NextResponse.json({ error: 'Google Client ID or APP_URL not configured.' }, { status: 500 });
  }

  const scopes = 'https://www.googleapis.com/auth/adwords';
  const state = session.storeId;

  // offline access type gives us a refresh token
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent(scopes)}&access_type=offline&prompt=consent&state=${state}`;

  return NextResponse.redirect(authUrl);
}

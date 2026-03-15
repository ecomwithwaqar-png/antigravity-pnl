import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { encrypt } from '@/lib/crypto';
import { getSession } from '@/lib/session';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state'); // storeId
  const error = searchParams.get('error');

  const session = await getSession();

  if (error || !code || !state) {
    console.error('Google OAuth Error:', error);
    return NextResponse.redirect(`${process.env.APP_URL}/?error=google_auth_failed`);
  }

  // Security check mapping state to session
  if (!session.isLoggedIn || session.storeId !== state) {
     return NextResponse.redirect(`${process.env.APP_URL}/?error=unauthorized`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = `${process.env.APP_URL}/api/platform/callback/google`;

  try {
    // Exchange code for access & refresh tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            client_id: clientId!,
            client_secret: clientSecret!,
            code,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
        })
    });
    
    const tokenData = await tokenRes.json();

    if (!tokenRes.ok) throw new Error(tokenData.error_description || 'Failed to get tokens');

    const accessToken = tokenData.access_token;
    const refreshToken = tokenData.refresh_token; // Only returned on first auth or prompt=consent

    // To get the Google Ads Manager Account ID, we would normally make a call to the Google Ads API
    // ListAccessibleCustomers action. For scaffolding, we mock an account ID or prompt user to select.
    // In production, we need the `developer_token` set up in Google Cloud to make this API call.
    
    const accountId = 'mock_google_ads_account_id'; // Replace with actual API fetch

    const updateData: any = {
      accountId: accountId,
      accessToken: encrypt(accessToken),
    };

    if (refreshToken) {
        updateData.refreshToken = encrypt(refreshToken);
    }

    // Save to database
    await prisma.platformAccount.upsert({
      where: {
        storeId_platform: {
          storeId: session.storeId,
          platform: 'google',
        }
      },
      update: updateData,
      create: {
        storeId: session.storeId,
        platform: 'google',
        accountId: accountId,
        accessToken: encrypt(accessToken),
        refreshToken: refreshToken ? encrypt(refreshToken) : null,
      }
    });

    return NextResponse.redirect(`${process.env.APP_URL}/`);

  } catch (err: any) {
    console.error('Google OAuth Exception:', err);
    return NextResponse.redirect(`${process.env.APP_URL}/?error=${encodeURIComponent(err.message)}`);
  }
}

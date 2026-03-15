import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { encrypt } from '@/lib/crypto';
import { getSession } from '@/lib/session';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state'); // This contains the storeId
  const error = searchParams.get('error');

  const session = await getSession();

  if (error || !code || !state) {
    console.error('Meta OAuth Error:', error);
    return NextResponse.redirect(`${process.env.APP_URL}/?error=meta_auth_failed`);
  }

  // Ensure the user is still logged in and matches the state to prevent CSRF
  if (!session.isLoggedIn || session.storeId !== state) {
     return NextResponse.redirect(`${process.env.APP_URL}/?error=unauthorized`);
  }

  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const redirectUri = `${process.env.APP_URL}/api/platform/callback/meta`;

  try {
    // 1. Exchange code for short-lived access token
    const tokenRes = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${appSecret}&code=${code}`);
    const tokenData = await tokenRes.json();

    if (!tokenRes.ok) throw new Error(tokenData.error?.message || 'Failed to get short-lived token');

    const shortLivedToken = tokenData.access_token;

    // 2. Exchange short-lived token for long-lived token (60 days)
    const longTokenRes = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${shortLivedToken}`);
    const longTokenData = await longTokenRes.json();

    if (!longTokenRes.ok) throw new Error(longTokenData.error?.message || 'Failed to get long-lived token');

    const longLivedToken = longTokenData.access_token;

    // 3. Fetch User ID/Account ID attached to this token
    const meRes = await fetch(`https://graph.facebook.com/v19.0/me?access_token=${longLivedToken}`);
    const meData = await meRes.json();
    const accountId = meData.id; // Or business manager ID if managing that way

    // 4. Encrypt and save to database
    await prisma.platformAccount.upsert({
      where: {
        storeId_platform: {
          storeId: session.storeId,
          platform: 'meta',
        }
      },
      update: {
        accountId: accountId,
        accessToken: encrypt(longLivedToken),
      },
      create: {
        storeId: session.storeId,
        platform: 'meta',
        accountId: accountId,
        accessToken: encrypt(longLivedToken),
      }
    });

    // 5. Trigger an initial sync worker here in the future
    // await queueInitialSync(session.storeId, 'meta');

    // 6. Redirect back to dashboard
    return NextResponse.redirect(`${process.env.APP_URL}/`);

  } catch (err: any) {
    console.error('Meta OAuth Exception:', err);
    return NextResponse.redirect(`${process.env.APP_URL}/?error=${encodeURIComponent(err.message)}`);
  }
}

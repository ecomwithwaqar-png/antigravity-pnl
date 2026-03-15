import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';

export interface SessionData {
  shopDomain: string;
  userId: string;
  storeId: string;
  isLoggedIn: boolean;
}

const sessionOptions = {
  password: process.env.SESSION_SECRET || 'complex_password_at_least_32_characters_long',
  cookieName: 'antigravity_pnl_session',
  cookieOptions: {
    // secure: true is REQUIRED for sameSite: 'none'
    secure: true, 
    httpOnly: true,
    sameSite: 'none' as const, // Required for embedded apps in iframes
    path: '/',
  },
};

export async function getSession() {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  return session;
}

export async function clearSession() {
  const session = await getSession();
  session.destroy();
}

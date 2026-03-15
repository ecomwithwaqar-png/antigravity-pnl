import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  
  // Get shop from query params if available
  const url = new URL(request.url);
  const shop = url.searchParams.get('shop');

  // If we have a shop, we can be more specific with CSP, 
  // but for a general start, we allow all myshopify.com subdomains.
  // This header is crucial for allowing the app to be loaded inside Shopify Admin.
  response.headers.set(
    'Content-Security-Policy',
    'frame-ancestors https://*.myshopify.com https://admin.shopify.com;'
  );

  return response;
}

// Ensure middleware runs on all pages
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};

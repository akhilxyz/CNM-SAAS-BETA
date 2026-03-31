import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { signToken, verifyToken } from '@/lib/auth/session';
import { locales, defaultLocale } from '@/i18n/request';

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'as-needed'
});

const protectedRoutes = [
  '/dashboard',
  '/superadmin',
  '/contacts',
  '/campaigns',
  '/automation',
  '/templates',
  '/settings',
  '/storage',
  '/pricing'
];

export async function proxy(request: NextRequest) {
  const response = intlMiddleware(request);

  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('session');
  // Define locale for redirects. Use request.nextUrl.locale if available, else default.
  const locale = request.nextUrl.locale || defaultLocale;

  const pathWithoutLocale = pathname.replace(/^\/(pt|en|es)/, '') || '/';
  const isProtectedRoute = protectedRoutes.some(route => pathWithoutLocale.startsWith(route));

  if (isProtectedRoute && !sessionCookie) {
    return NextResponse.redirect(new URL(`/${locale}/sign-in`, request.url));
  }

  if (sessionCookie) {
    try {
      const parsed = await verifyToken(sessionCookie.value);
      const userRole = parsed.user.role;
      const isSuperAdminRoute = pathname.startsWith('/superadmin');

      // Normalize path for locale handling (basic check)
      const pathSegments = pathname.split('/').filter(Boolean);
      // Assuming structure /locale/superadmin or /superadmin

      if (pathWithoutLocale.startsWith('/superadmin')) {
        if (userRole !== 'superadmin') {
          // unauthorized for superadmin -> send to their home
          return NextResponse.redirect(new URL(`/${locale}/dashboard`, request.url));
        }
      } else if (isProtectedRoute && userRole === 'superadmin') {
        // superadmins should only access /superadmin
        // Wait, can they access /contacts? The previous code redirected them:
        // if (pathWithoutLocale.startsWith('/dashboard')) { if (userRole === 'superadmin') return /superadmin; }
        // let's restore that logic:
        return NextResponse.redirect(new URL('/superadmin', request.url));
      }

      const expiresInOneDay = new Date(Date.now() + 24 * 60 * 60 * 1000);

      response.cookies.set({
        name: 'session',
        value: await signToken({
          user: parsed.user,
          expires: expiresInOneDay.toISOString()
        }),
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        expires: expiresInOneDay
      });
    } catch (error) {
      console.error('Error updating session:', error);
      response.cookies.delete('session');
      if (isProtectedRoute || pathname.startsWith('/superadmin')) { // Ensure superadmin is protected
        return NextResponse.redirect(new URL(`/${locale}/sign-in`, request.url));
      }
    }
  }

  return response;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|uploads|sounds).*)']
};
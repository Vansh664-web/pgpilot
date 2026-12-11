import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PROTECTED = ['/ai','/dashboard','/properties','/tenants','/bookings','/visitors','/finance','/deposits','/payroll','/utilities','/complaints','/mess','/tasks','/announcements','/leads','/activity','/organization','/reports','/settings','/onboarding'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isProtected = PROTECTED.some(p => pathname === p || pathname.startsWith(p + '/'));
  if (!isProtected) return NextResponse.next();

  const hasSession = req.cookies.get('pgpilot_session')?.value;
  if (!hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api|pg|portal|demo|login|register|super-admin).*)'],
};

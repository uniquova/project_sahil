import { NextRequest, NextResponse } from 'next/server';
import { changeCartLine } from '@/lib/cart-store';
import { applyCartCookies, getCartCookies, parseFlexibleBody, renderRequestedSections } from '@/lib/http-helpers';

export const dynamic = 'force-dynamic';

async function handleChange(request: NextRequest, isGet: boolean) {
  const params = request.nextUrl.searchParams;
  const body = isGet ? Object.fromEntries(params.entries()) : await parseFlexibleBody(request);
  const res = await changeCartLine(getCartCookies(request), {
    id: body.id ? String(body.id) : undefined,
    line: body.line ? Number(body.line) : undefined,
    quantity: Number(body.quantity ?? 0),
  });

  if (isGet) {
    const resp = NextResponse.redirect(new URL('/cart', request.url), 302);
    return applyCartCookies(resp, res);
  }

  const sections = renderRequestedSections(
    body.sections || 'sections--28692627554615__cart-drawer',
    res.cart
  );
  return applyCartCookies(
    NextResponse.json({ ...res.cart, sections }, { headers: { 'Cache-Control': 'no-store' } }),
    res
  );
}

export async function GET(request: NextRequest) {
  return handleChange(request, true);
}

export async function POST(request: NextRequest) {
  return handleChange(request, false);
}

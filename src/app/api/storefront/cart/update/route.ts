import { NextRequest, NextResponse } from 'next/server';
import { updateCart } from '@/lib/cart-store';
import { applyCartCookies, getCartCookies, parseFlexibleBody, renderRequestedSections } from '@/lib/http-helpers';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const body = await parseFlexibleBody(request);
  const res = await updateCart(getCartCookies(request), {
    updates: body.updates,
    note: typeof body.note === 'string' ? body.note : undefined,
    discount: typeof body.discount === 'string' ? body.discount : undefined,
  });

  const sections = renderRequestedSections(
    body.sections || 'sections--28692627554615__cart-drawer',
    res.cart
  );

  return applyCartCookies(
    NextResponse.json({ ...res.cart, sections }, { headers: { 'Cache-Control': 'no-store' } }),
    res
  );
}

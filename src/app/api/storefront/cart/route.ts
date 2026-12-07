import { NextRequest, NextResponse } from 'next/server';
import { getCart } from '@/lib/cart-store';
import { applyCartCookies, getCartCookies } from '@/lib/http-helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const res = await getCart(getCartCookies(request));
  return applyCartCookies(
    NextResponse.json(res.cart, { headers: { 'Cache-Control': 'no-store' } }),
    res
  );
}

import { NextRequest, NextResponse } from 'next/server';
import { clearCart } from '@/lib/cart-store';
import { applyCartCookies, getCartCookies } from '@/lib/http-helpers';

export const dynamic = 'force-dynamic';

async function handleClear(request: NextRequest) {
  const res = await clearCart(getCartCookies(request));
  return applyCartCookies(
    NextResponse.json(res.cart, { headers: { 'Cache-Control': 'no-store' } }),
    res
  );
}

export async function GET(request: NextRequest) {
  return handleClear(request);
}

export async function POST(request: NextRequest) {
  return handleClear(request);
}

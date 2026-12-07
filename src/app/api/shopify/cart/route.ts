import { NextRequest, NextResponse } from 'next/server';
import { addToCart, changeCartLine, clearCart, getCart, updateCart } from '@/lib/cart-store';
import { applyCartCookies, getCartCookies, parseFlexibleBody } from '@/lib/http-helpers';
import { isShopifyConfigured } from '@/lib/shopify/config';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const res = await getCart(getCartCookies(request));
    return applyCartCookies(
      NextResponse.json({ source: isShopifyConfigured() ? 'shopify' : 'local-mirror', cart: res.cart }),
      res
    );
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to fetch cart' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await parseFlexibleBody(request);
    const items = Array.isArray(body.items)
      ? body.items
      : body.variantId || body.id
      ? [{ id: body.variantId || body.id, quantity: Number(body.quantity || 1) }]
      : [];
    if (!items.length) {
      return NextResponse.json({ error: 'Missing variantId / id or items array' }, { status: 400 });
    }
    const res = await addToCart(getCartCookies(request), items);
    return applyCartCookies(
      NextResponse.json({ source: isShopifyConfigured() ? 'shopify' : 'local-mirror', cart: res.cart }),
      res
    );
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to add to cart' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await parseFlexibleBody(request);
    const cookiesMap = getCartCookies(request);
    const res =
      body.id || body.line
        ? await changeCartLine(cookiesMap, {
            id: body.id ? String(body.id) : undefined,
            line: body.line ? Number(body.line) : undefined,
            quantity: Number(body.quantity ?? 0),
          })
        : await updateCart(cookiesMap, {
            updates: body.updates,
            note: body.note,
            discount: body.discount,
          });
    return applyCartCookies(
      NextResponse.json({ source: isShopifyConfigured() ? 'shopify' : 'local-mirror', cart: res.cart }),
      res
    );
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to update cart' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const res = await clearCart(getCartCookies(request));
    return applyCartCookies(
      NextResponse.json({ source: isShopifyConfigured() ? 'shopify' : 'local-mirror', cart: res.cart }),
      res
    );
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to clear cart' }, { status: 500 });
  }
}

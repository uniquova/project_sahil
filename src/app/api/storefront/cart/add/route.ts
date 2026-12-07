import { NextRequest, NextResponse } from 'next/server';
import { addToCart } from '@/lib/cart-store';
import { applyCartCookies, getCartCookies, parseFlexibleBody, renderRequestedSections } from '@/lib/http-helpers';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const body = await parseFlexibleBody(request);
  const itemsToAdd = Array.isArray(body.items)
    ? body.items.map((x: any) => ({
        id: x.id,
        quantity: Number(x.quantity || 1),
        properties: x.properties || {},
      }))
    : body.id
    ? [{ id: body.id, quantity: Number(body.quantity || 1) }]
    : [];

  if (!itemsToAdd.length) {
    return NextResponse.json(
      { status: 422, message: 'Variant not found', description: 'Selected product variant is unavailable.' },
      { status: 422 }
    );
  }

  const res = await addToCart(getCartCookies(request), itemsToAdd);
  if (!res.addedVariantIds.length) {
    return NextResponse.json(
      { status: 422, message: 'Variant not found', description: 'Selected product variant is unavailable.' },
      { status: 422 }
    );
  }

  const addedItems = res.cart.items.filter((x) => res.addedVariantIds.includes(String(x.variant_id)));
  const lastItem = addedItems[addedItems.length - 1] || res.cart.items[0];
  const sections = renderRequestedSections(
    body.sections || 'sections--28692627554615__cart-drawer,variant-added',
    res.cart
  );

  return applyCartCookies(
    NextResponse.json({
      ...lastItem,
      items: addedItems,
      sections,
    }),
    res
  );
}

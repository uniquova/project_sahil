import { NextRequest, NextResponse } from 'next/server';
import { getCatalog } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const secId = request.nextUrl.searchParams.get('section_id');
  if (secId === 'pickup-availability') {
    return new NextResponse('<pickup-availability></pickup-availability>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
  const found = getCatalog().variantById.get(id);
  if (found) {
    return NextResponse.redirect(new URL(`/products/${found.product.handle}?variant=${id}`, request.url), 302);
  }
  return new NextResponse('Variant not found', { status: 404 });
}

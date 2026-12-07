import { NextRequest, NextResponse } from 'next/server';
import { getCollectionProducts } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ handle: string }> }
) {
  try {
    const { handle } = await context.params;
    const result = await getCollectionProducts(handle, request.nextUrl.searchParams);
    if (!result.collection) {
      return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    }
    return NextResponse.json({
      source: result.source,
      collection: result.collection,
      count: result.products.length,
      products: result.products,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch collection' },
      { status: 500 }
    );
  }
}

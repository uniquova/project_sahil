import { NextRequest, NextResponse } from 'next/server';
import { getRecommendedProducts } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const productId = request.nextUrl.searchParams.get('productId') || request.nextUrl.searchParams.get('product_id') || '';
    const limit = Math.min(20, Math.max(1, parseInt(request.nextUrl.searchParams.get('limit') || '6', 10) || 6));
    const res = await getRecommendedProducts(productId, limit);
    return NextResponse.json({
      source: res.source,
      count: res.products.length,
      products: res.products,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load recommendations' },
      { status: 500 }
    );
  }
}

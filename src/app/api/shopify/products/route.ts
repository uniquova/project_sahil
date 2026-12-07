import { NextRequest, NextResponse } from 'next/server';
import { listProducts } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const first = Math.min(250, Math.max(1, parseInt(request.nextUrl.searchParams.get('limit') || '50', 10) || 50));
    const query = request.nextUrl.searchParams.get('q') || undefined;
    const result = await listProducts({ first, query });
    return NextResponse.json({
      source: result.source,
      count: result.products.length,
      products: result.products,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

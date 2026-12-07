import { NextRequest, NextResponse } from 'next/server';
import { getFullSearchResults, getPredictiveSearchResults } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const q = (request.nextUrl.searchParams.get('q') || '').trim();
    const mode = request.nextUrl.searchParams.get('mode') || 'full';
    if (mode === 'predictive') {
      const res = await getPredictiveSearchResults(q);
      return NextResponse.json(res);
    }
    const res = await getFullSearchResults(q, request.nextUrl.searchParams);
    return NextResponse.json({
      source: res.source,
      query: q,
      count: res.products.length,
      products: res.products,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Search failed' },
      { status: 500 }
    );
  }
}

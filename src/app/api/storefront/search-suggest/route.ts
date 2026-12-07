import { NextRequest, NextResponse } from 'next/server';
import { getPredictiveSearchResults, renderSearchSuggestHtml } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') || '';
  const secId = request.nextUrl.searchParams.get('section_id') || 'sections--28692627554615__search-drawer';
  const { products, collections } = await getPredictiveSearchResults(q);
  const html = renderSearchSuggestHtml(q, secId, products, collections);
  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
}

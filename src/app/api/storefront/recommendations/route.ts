import { NextRequest, NextResponse } from 'next/server';
import { getRecommendedProducts, renderRecommendationsHtml } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const pid = request.nextUrl.searchParams.get('product_id') || '';
  const limit = parseInt(request.nextUrl.searchParams.get('limit') || '6', 10) || 6;
  const secId = request.nextUrl.searchParams.get('section_id') || 'template--28692631093559__related-products';
  const { products } = await getRecommendedProducts(pid, limit);
  const html = renderRecommendationsHtml(products, secId);
  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
}

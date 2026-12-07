import { NextRequest, NextResponse } from 'next/server';
import { getCart } from '@/lib/cart-store';
import { extractSectionFromHtml, renderCartDrawerSection } from '@/lib/html-renderer';
import { getCartCookies } from '@/lib/http-helpers';
import {
  getCollectionPagePayload,
  getCollectionProducts,
  getProductPagePayload,
  getSearchPagePayload,
  getStaticContentPagePayload,
  renderCdeBestsellersSection,
} from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const sectionId = params.get('section_id') || '';
  const targetPath = params.get('__path') || '/';
  const { cart } = await getCart(getCartCookies(request));

  if (sectionId.includes('cart-drawer')) {
    if (sectionId === 'cart-drawer-bestsellers') {
      const colHandle = targetPath.startsWith('/collections/')
        ? targetPath.slice('/collections/'.length).replace(/\/$/, '')
        : 'frontpage';
      const { products } = await getCollectionProducts(colHandle || 'frontpage', params);
      return new NextResponse(renderCdeBestsellersSection(products), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
      });
    }
    return new NextResponse(renderCartDrawerSection(cart), {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
    });
  }

  let fullHtml = '';
  if (targetPath.startsWith('/collections/')) {
    const handle = targetPath.slice('/collections/'.length).replace(/\/$/, '');
    const payload = await getCollectionPagePayload(handle, params, cart);
    fullHtml = payload?.fullHtml || '';
  } else if (targetPath.startsWith('/search')) {
    const payload = await getSearchPagePayload(params, cart);
    fullHtml = payload.fullHtml;
  } else if (targetPath.startsWith('/products/')) {
    const handle = targetPath.slice('/products/'.length).replace(/\/$/, '');
    const payload = await getProductPagePayload(handle, cart);
    fullHtml = payload?.fullHtml || '';
  } else if (targetPath === '/' || targetPath === '') {
    const payload = await getStaticContentPagePayload('index.html', cart);
    fullHtml = payload?.fullHtml || '';
  }

  const sectionHtml = fullHtml ? extractSectionFromHtml(fullHtml, sectionId) : null;
  if (!sectionHtml) {
    return new NextResponse(`<div id="shopify-section-${sectionId}" class="shopify-section"></div>`, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }

  return new NextResponse(sectionHtml, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
}

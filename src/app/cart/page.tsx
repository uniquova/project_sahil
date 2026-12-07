import type { Metadata } from 'next';
import StorefrontView from '@/components/StorefrontView';
import { extractBodyHtml, extractMetadataFromHtml, renderCartPageHtml } from '@/lib/html-renderer';
import { getServerCart } from '@/lib/server-cart';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const cart = await getServerCart();
  const html = renderCartPageHtml(cart);
  const meta = extractMetadataFromHtml(html);
  return { title: meta.title, description: meta.description };
}

export default async function CartPage() {
  const cart = await getServerCart();
  const html = renderCartPageHtml(cart);
  return <StorefrontView bodyHtml={extractBodyHtml(html)} />;
}

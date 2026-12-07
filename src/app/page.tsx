import type { Metadata } from 'next';
import StorefrontView from '@/components/StorefrontView';
import { getServerCart } from '@/lib/server-cart';
import { getHomePagePayload } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const cart = await getServerCart();
  const payload = await getHomePagePayload(cart);
  return {
    title: payload.meta.title,
    description: payload.meta.description,
  };
}

export default async function HomePage() {
  const cart = await getServerCart();
  const payload = await getHomePagePayload(cart);
  return <StorefrontView bodyHtml={payload.bodyHtml} />;
}

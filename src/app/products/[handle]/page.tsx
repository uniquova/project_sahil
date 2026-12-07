import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import StorefrontView from '@/components/StorefrontView';
import { getServerCart } from '@/lib/server-cart';
import { getProductPagePayload } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ handle: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const cart = await getServerCart();
  const payload = await getProductPagePayload(handle, cart);
  if (!payload) return { title: 'Product Not Found' };
  return { title: payload.meta.title, description: payload.meta.description };
}

export default async function ProductPage({ params }: Props) {
  const { handle } = await params;
  const cart = await getServerCart();
  const payload = await getProductPagePayload(handle, cart);
  if (!payload) {
    notFound();
  }
  return <StorefrontView bodyHtml={payload.bodyHtml} />;
}

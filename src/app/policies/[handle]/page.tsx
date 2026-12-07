import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import StorefrontView from '@/components/StorefrontView';
import { getServerCart } from '@/lib/server-cart';
import { getStaticContentPagePayload } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const cart = await getServerCart();
  const payload = await getStaticContentPagePayload(`policies/${handle}.html`, cart);
  return { title: payload?.meta.title || 'Policy Not Found', description: payload?.meta.description };
}

export default async function PolicyPage({ params }: Props) {
  const { handle } = await params;
  const cart = await getServerCart();
  const payload = await getStaticContentPagePayload(`policies/${handle}.html`, cart);
  if (!payload) notFound();
  return <StorefrontView bodyHtml={payload.bodyHtml} />;
}

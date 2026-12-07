import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import StorefrontView from '@/components/StorefrontView';
import { toUrlSearchParams } from '@/lib/http-helpers';
import { getServerCart } from '@/lib/server-cart';
import { getCollectionPagePayload } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { handle } = await params;
  const sp = toUrlSearchParams(await searchParams);
  const cart = await getServerCart();
  const payload = await getCollectionPagePayload(handle, sp, cart);
  if (!payload) return { title: 'Collection Not Found' };
  return {
    title: payload.meta.title,
    description: payload.meta.description,
  };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { handle } = await params;
  const sp = toUrlSearchParams(await searchParams);
  const cart = await getServerCart();
  const payload = await getCollectionPagePayload(handle, sp, cart);
  if (!payload) notFound();
  return <StorefrontView bodyHtml={payload.bodyHtml} />;
}

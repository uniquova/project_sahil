import type { Metadata } from 'next';
import StorefrontView from '@/components/StorefrontView';
import { toUrlSearchParams } from '@/lib/http-helpers';
import { getServerCart } from '@/lib/server-cart';
import { getSearchPagePayload } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = toUrlSearchParams(await searchParams);
  const cart = await getServerCart();
  const payload = await getSearchPagePayload(sp, cart);
  return { title: payload.meta.title, description: payload.meta.description };
}

export default async function SearchPage({ searchParams }: Props) {
  const sp = toUrlSearchParams(await searchParams);
  const cart = await getServerCart();
  const payload = await getSearchPagePayload(sp, cart);
  return <StorefrontView bodyHtml={payload.bodyHtml} />;
}

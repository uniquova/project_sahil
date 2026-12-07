import type { Metadata } from 'next';
import StorefrontView from '@/components/StorefrontView';
import { getServerCart } from '@/lib/server-cart';
import { getStaticContentPagePayload } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const cart = await getServerCart();
  const payload = await getStaticContentPagePayload('account/index.html', cart);
  return { title: payload?.meta.title || 'Account', description: payload?.meta.description };
}

export default async function AccountPage() {
  const cart = await getServerCart();
  const payload = await getStaticContentPagePayload('account/index.html', cart);
  return <StorefrontView bodyHtml={payload?.bodyHtml || ''} />;
}

import { NextResponse } from 'next/server';
import { shopifyStorefrontFetch } from '@/lib/shopify/client';
import { getShopifyConfig, isAdminConfigured, isShopifyConfigured, isWatchesOnlyMode } from '@/lib/shopify/config';
import { SHOP_QUERY } from '@/lib/shopify/queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cfg = getShopifyConfig();
  const storefrontReady = isShopifyConfigured();
  const adminReady = isAdminConfigured();

  let shopInfo: unknown = null;
  let error: string | null = null;

  if (storefrontReady) {
    try {
      const data = await shopifyStorefrontFetch<{ shop: unknown }>({ query: SHOP_QUERY });
      shopInfo = data.shop;
    } catch (e) {
      error = e instanceof Error ? e.message : 'Failed to connect to Shopify Storefront API';
    }
  }

  return NextResponse.json({
    mode: storefrontReady ? 'shopify' : 'local-mirror',
    watchesOnly: isWatchesOnlyMode(),
    configured: {
      storeDomain: cfg.storeDomain || null,
      storefrontAccessToken: storefrontReady,
      adminAccessToken: adminReady,
      webhookSecret: Boolean(cfg.webhookSecret),
      apiVersion: cfg.apiVersion,
    },
    shop: shopInfo,
    error,
  });
}

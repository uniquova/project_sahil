export interface ShopifyConfig {
  storeDomain: string;
  storefrontToken: string;
  adminToken: string;
  apiVersion: string;
  webhookSecret: string;
  watchesOnly: boolean;
}

export function getShopifyConfig(): ShopifyConfig {
  const rawDomain = (process.env.SHOPIFY_STORE_DOMAIN || '').trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
  const storefrontToken = (process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || '').trim();
  const adminToken = (process.env.SHOPIFY_ADMIN_ACCESS_TOKEN || '').trim();
  const apiVersion = (process.env.SHOPIFY_API_VERSION || '2025-01').trim();
  const webhookSecret = (process.env.SHOPIFY_WEBHOOK_SECRET || '').trim();
  const watchesOnly = (process.env.SHOPIFY_WATCHES_ONLY || 'true').trim().toLowerCase() !== 'false';

  return {
    storeDomain: rawDomain,
    storefrontToken,
    adminToken,
    apiVersion,
    webhookSecret,
    watchesOnly,
  };
}

export function isWatchesOnlyMode(): boolean {
  return getShopifyConfig().watchesOnly;
}

export function isShopifyConfigured(): boolean {
  const cfg = getShopifyConfig();
  return Boolean(cfg.storeDomain && cfg.storeDomain !== 'your-store.myshopify.com' && cfg.storefrontToken);
}

export function isAdminConfigured(): boolean {
  const cfg = getShopifyConfig();
  return Boolean(cfg.storeDomain && cfg.storeDomain !== 'your-store.myshopify.com' && cfg.adminToken);
}

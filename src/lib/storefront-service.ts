import {
  buildLocalProductJs,
  filterAndSortLocalProducts,
  getCatalog,
  isWatchProduct,
  JEWELLERY_COLLECTION_HANDLES,
  searchLocalProducts,
} from './catalog';
import {
  extractBodyHtml,
  extractMetadataFromHtml,
  hydrateCollectionPageHtml,
  hydrateSearchPageHtml,
  injectCartStateIntoHtml,
  readContentFile,
  renderCdeBestsellersSection,
  renderDynamicProductPageHtml,
  renderRecommendationsHtml,
  renderSearchSuggestHtml,
} from './html-renderer';
import { shopifyStorefrontFetch } from './shopify/client';
import { isShopifyConfigured, isWatchesOnlyMode } from './shopify/config';
import {
  gidToNumericId,
  mapStorefrontCollection,
  mapStorefrontProduct,
  toProductGid,
} from './shopify/mappers';
import {
  COLLECTIONS_QUERY,
  COLLECTION_BY_HANDLE_QUERY,
  PREDICTIVE_SEARCH_QUERY,
  PRODUCTS_QUERY,
  PRODUCT_BY_HANDLE_QUERY,
  PRODUCT_RECOMMENDATIONS_QUERY,
  SEARCH_PRODUCTS_QUERY,
} from './shopify/queries';
import type { CartState, CatalogCollection, CatalogProduct } from './shopify/types';

function mapSortToShopify(sortBy: string | null): { sortKey: string; reverse: boolean } {
  switch (sortBy) {
    case 'price-ascending':
      return { sortKey: 'PRICE', reverse: false };
    case 'price-descending':
      return { sortKey: 'PRICE', reverse: true };
    case 'title-ascending':
      return { sortKey: 'TITLE', reverse: false };
    case 'title-descending':
      return { sortKey: 'TITLE', reverse: true };
    case 'created-descending':
      return { sortKey: 'CREATED', reverse: true };
    case 'created-ascending':
      return { sortKey: 'CREATED', reverse: false };
    case 'best-selling':
      return { sortKey: 'BEST_SELLING', reverse: false };
    default:
      return { sortKey: 'COLLECTION_DEFAULT', reverse: false };
  }
}

export async function listProducts(opts?: { first?: number; query?: string }): Promise<{
  source: 'shopify' | 'local-mirror';
  products: CatalogProduct[];
}> {
  if (isShopifyConfigured()) {
    const data = await shopifyStorefrontFetch<{ products: { nodes: any[] } }>({
      query: PRODUCTS_QUERY,
      variables: { first: opts?.first || 50, query: opts?.query || null },
    });
    let products = (data.products?.nodes || []).map(mapStorefrontProduct);
    if (isWatchesOnlyMode()) {
      products = products.filter(isWatchProduct);
    }
    return { source: 'shopify', products };
  }
  const all = opts?.query ? searchLocalProducts(opts.query) : getCatalog().products;
  return { source: 'local-mirror', products: all.slice(0, opts?.first || 250) };
}

export async function getProductByHandle(handle: string): Promise<{
  source: 'shopify' | 'local-mirror';
  product: CatalogProduct | null;
}> {
  if (isShopifyConfigured()) {
    const data = await shopifyStorefrontFetch<{ product: any }>({
      query: PRODUCT_BY_HANDLE_QUERY,
      variables: { handle },
    });
    const product = data.product ? mapStorefrontProduct(data.product) : null;
    if (product && isWatchesOnlyMode() && !isWatchProduct(product)) {
      return { source: 'shopify', product: null };
    }
    return { source: 'shopify', product };
  }
  return {
    source: 'local-mirror',
    product: getCatalog().productByHandle.get(handle) || null,
  };
}

export async function listCollections(): Promise<{
  source: 'shopify' | 'local-mirror';
  collections: CatalogCollection[];
}> {
  if (isShopifyConfigured()) {
    const data = await shopifyStorefrontFetch<{ collections: { nodes: any[] } }>({
      query: COLLECTIONS_QUERY,
      variables: { first: 100 },
    });
    let collections = (data.collections?.nodes || []).map(mapStorefrontCollection);
    if (isWatchesOnlyMode()) {
      collections = collections.filter((c) => !JEWELLERY_COLLECTION_HANDLES.has(c.handle));
    }
    return { source: 'shopify', collections };
  }
  return { source: 'local-mirror', collections: getCatalog().collections };
}

export async function getCollectionProducts(
  handle: string,
  params: URLSearchParams
): Promise<{
  source: 'shopify' | 'local-mirror';
  collection: CatalogCollection | null;
  products: CatalogProduct[];
}> {
  if (isWatchesOnlyMode() && JEWELLERY_COLLECTION_HANDLES.has(handle)) {
    return { source: isShopifyConfigured() ? 'shopify' : 'local-mirror', collection: null, products: [] };
  }
  if (isShopifyConfigured()) {
    const { sortKey, reverse } = mapSortToShopify(params.get('sort_by'));
    const filters: Array<Record<string, unknown>> = [];
    if (params.get('filter.v.availability') === '1') {
      filters.push({ available: true });
    }
    const minP = params.get('filter.v.price.gte');
    const maxP = params.get('filter.v.price.lte');
    if (minP || maxP) {
      filters.push({
        price: {
          ...(minP ? { min: parseFloat(minP) } : {}),
          ...(maxP ? { max: parseFloat(maxP) } : {}),
        },
      });
    }
    for (const pt of params.getAll('filter.p.product_type')) {
      filters.push({ productType: pt });
    }

    if (handle === 'all') {
      const data = await shopifyStorefrontFetch<{ products: { nodes: any[] } }>({
        query: PRODUCTS_QUERY,
        variables: {
          first: 100,
          sortKey: sortKey === 'COLLECTION_DEFAULT' ? 'BEST_SELLING' : sortKey,
          reverse,
        },
      });
      let prods = (data.products?.nodes || []).map(mapStorefrontProduct);
      if (isWatchesOnlyMode()) prods = prods.filter(isWatchProduct);
      return {
        source: 'shopify',
        collection: { id: 'all', handle: 'all', title: 'All Watches' },
        products: prods,
      };
    }

    const data = await shopifyStorefrontFetch<{ collection: any }>({
      query: COLLECTION_BY_HANDLE_QUERY,
      variables: {
        handle,
        first: 100,
        sortKey,
        reverse,
        filters: filters.length ? filters : null,
      },
    });
    if (!data.collection) {
      return { source: 'shopify', collection: null, products: [] };
    }
    let prods = (data.collection.products?.nodes || []).map(mapStorefrontProduct);
    if (isWatchesOnlyMode()) prods = prods.filter(isWatchProduct);
    return {
      source: 'shopify',
      collection: mapStorefrontCollection(data.collection),
      products: prods,
    };
  }

  const catalog = getCatalog();
  const baseHandles =
    catalog.collectionProducts[handle] ||
    (handle === 'all' ? catalog.products.map((p) => p.handle) : []);
  const rawProds = baseHandles
    .map((h) => catalog.productByHandle.get(h))
    .filter((p): p is CatalogProduct => Boolean(p));
  const filtered = filterAndSortLocalProducts(rawProds, params);
  return {
    source: 'local-mirror',
    collection: catalog.collectionByHandle.get(handle) || (handle === 'all' ? { id: 'all', handle: 'all', title: 'All Products' } : null),
    products: filtered,
  };
}

export async function getPredictiveSearchResults(query: string): Promise<{
  source: 'shopify' | 'local-mirror';
  products: CatalogProduct[];
  collections: CatalogCollection[];
}> {
  if (isShopifyConfigured()) {
    const data = await shopifyStorefrontFetch<{ predictiveSearch: { products: any[]; collections: any[] } }>({
      query: PREDICTIVE_SEARCH_QUERY,
      variables: { query, limit: 10 },
    });
    let products: CatalogProduct[] = (data.predictiveSearch?.products || []).map((p: any) => ({
      id: gidToNumericId(p.id),
      gid: p.id,
      title: p.title,
      handle: p.handle,
      images: p.featuredImage ? [{ src: p.featuredImage.url, alt: p.featuredImage.altText }] : [],
      variants: [
        {
          id: gidToNumericId(p.id),
          title: 'Default Title',
          price: String(p.priceRange?.minVariantPrice?.amount || '0.00'),
          compare_at_price: p.compareAtPriceRange?.maxVariantPrice?.amount
            ? String(p.compareAtPriceRange.maxVariantPrice.amount)
            : null,
        },
      ],
    }));
    let collections = (data.predictiveSearch?.collections || []).map(mapStorefrontCollection);
    if (isWatchesOnlyMode()) {
      products = products.filter(isWatchProduct);
      collections = collections.filter((c) => !JEWELLERY_COLLECTION_HANDLES.has(c.handle));
    }
    return { source: 'shopify', products, collections };
  }

  const products = searchLocalProducts(query).slice(0, 10);
  const q = query.trim().toLowerCase();
  const collections = q
    ? getCatalog().collections.filter((c) => c.title.toLowerCase().includes(q) || c.handle.includes(q)).slice(0, 6)
    : [];
  return { source: 'local-mirror', products, collections };
}

export async function getFullSearchResults(query: string, params: URLSearchParams): Promise<{
  source: 'shopify' | 'local-mirror';
  products: CatalogProduct[];
}> {
  if (isShopifyConfigured() && query.trim()) {
    const data = await shopifyStorefrontFetch<{ search: { nodes: any[] } }>({
      query: SEARCH_PRODUCTS_QUERY,
      variables: { query, first: 60 },
    });
    let mapped = (data.search?.nodes || []).map(mapStorefrontProduct);
    if (isWatchesOnlyMode()) mapped = mapped.filter(isWatchProduct);
    return { source: 'shopify', products: filterAndSortLocalProducts(mapped, params) };
  }
  const matches = searchLocalProducts(query);
  return { source: 'local-mirror', products: filterAndSortLocalProducts(matches, params) };
}

export async function getRecommendedProducts(productId: string, limit = 6): Promise<{
  source: 'shopify' | 'local-mirror';
  products: CatalogProduct[];
}> {
  if (isShopifyConfigured() && productId) {
    try {
      const data = await shopifyStorefrontFetch<{ productRecommendations: any[] }>({
        query: PRODUCT_RECOMMENDATIONS_QUERY,
        variables: { productId: toProductGid(productId) },
      });
      let mapped = (data.productRecommendations || []).map(mapStorefrontProduct);
      if (isWatchesOnlyMode()) mapped = mapped.filter(isWatchProduct);
      mapped = mapped.slice(0, limit);
      if (mapped.length) return { source: 'shopify', products: mapped };
    } catch {
      // fall through to local recommendations
    }
  }

  const catalog = getCatalog();
  const target = catalog.productById.get(String(productId));
  const targetType = (target?.product_type || '').toLowerCase();
  const pool = catalog.products.filter(
    (p) => String(p.id) !== String(productId) && (p.product_type || '').toLowerCase() === targetType
  );
  if (pool.length < limit) {
    const seen = new Set(pool.map((x) => String(x.id)));
    seen.add(String(productId));
    for (const p of catalog.products) {
      if (!seen.has(String(p.id))) {
        pool.push(p);
        seen.add(String(p.id));
        if (pool.length >= limit) break;
      }
    }
  }
  return { source: 'local-mirror', products: pool.slice(0, limit) };
}

export async function getProductJsPayload(handle: string) {
  const { product } = await getProductByHandle(handle);
  if (!product) return null;
  return buildLocalProductJs(product);
}

export async function getHomePagePayload(cartState: CartState) {
  const raw = readContentFile('index.html') || '';
  const html = injectCartStateIntoHtml(raw, cartState);
  return {
    meta: extractMetadataFromHtml(html),
    bodyHtml: extractBodyHtml(html),
  };
}

export async function getCollectionPagePayload(
  handle: string,
  params: URLSearchParams,
  cartState: CartState
) {
  if (isWatchesOnlyMode() && JEWELLERY_COLLECTION_HANDLES.has(handle)) return null;
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const hasFiltersOrSort =
    params.has('sort_by') || Array.from(params.keys()).some((k) => k.startsWith('filter.'));

  const p1 = readContentFile(`collections/${handle}/page-1.html`);
  if (!p1 && !isShopifyConfigured()) return null;

  let baseHtml = p1 || readContentFile('collections/all/page-1.html') || '';
  if (!isShopifyConfigured() && !hasFiltersOrSort) {
    const pageHtml = readContentFile(`collections/${handle}/page-${page}.html`) || baseHtml;
    const withCart = injectCartStateIntoHtml(pageHtml, cartState);
    return {
      fullHtml: withCart,
      meta: extractMetadataFromHtml(withCart),
      bodyHtml: extractBodyHtml(withCart),
    };
  }

  const { collection, products } = await getCollectionProducts(handle, params);
  const pageSize = handle === 'all' ? 24 : 20;
  let hydrated = hydrateCollectionPageHtml(handle, baseHtml, products, params, pageSize);
  if (collection?.title) {
    hydrated = hydrated.replace(/<title>[\s\S]*?<\/title>/i, `<title>${collection.title}</title>`);
  }
  const withCart = injectCartStateIntoHtml(hydrated, cartState);
  return {
    fullHtml: withCart,
    meta: extractMetadataFromHtml(withCart),
    bodyHtml: extractBodyHtml(withCart),
  };
}

export async function getSearchPagePayload(params: URLSearchParams, cartState: CartState) {
  const q = (params.get('q') || '').trim();
  if (!q) {
    const raw = injectCartStateIntoHtml(readContentFile('search/index.html') || '', cartState);
    return {
      fullHtml: raw,
      meta: extractMetadataFromHtml(raw),
      bodyHtml: extractBodyHtml(raw),
    };
  }
  const { products } = await getFullSearchResults(q, params);
  const hydrated = injectCartStateIntoHtml(hydrateSearchPageHtml(q, products, params), cartState);
  return {
    fullHtml: hydrated,
    meta: extractMetadataFromHtml(hydrated),
    bodyHtml: extractBodyHtml(hydrated),
  };
}

export async function getProductPagePayload(handle: string, cartState: CartState) {
  const staticRaw = readContentFile(`products/${handle}.html`);
  if (staticRaw) {
    const html = injectCartStateIntoHtml(staticRaw, cartState);
    return {
      fullHtml: html,
      meta: extractMetadataFromHtml(html),
      bodyHtml: extractBodyHtml(html),
    };
  }
  if (isShopifyConfigured()) {
    const { product } = await getProductByHandle(handle);
    if (!product) return null;
    const dynamicHtml = renderDynamicProductPageHtml(product);
    if (!dynamicHtml) return null;
    const html = injectCartStateIntoHtml(dynamicHtml, cartState);
    return {
      fullHtml: html,
      meta: extractMetadataFromHtml(html),
      bodyHtml: extractBodyHtml(html),
    };
  }
  return null;
}

export async function getStaticContentPagePayload(relPath: string, cartState: CartState) {
  const raw = readContentFile(relPath);
  if (!raw) return null;
  const html = injectCartStateIntoHtml(raw, cartState);
  return {
    fullHtml: html,
    meta: extractMetadataFromHtml(html),
    bodyHtml: extractBodyHtml(html),
  };
}

export { renderCdeBestsellersSection, renderSearchSuggestHtml, renderRecommendationsHtml };

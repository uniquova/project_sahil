import type { CartLineItem, CartState, CatalogCollection, CatalogProduct, CatalogVariant } from './types';

export function gidToNumericId(gid: string | undefined | null): string {
  if (!gid) return '';
  const parts = String(gid).split('/');
  return parts[parts.length - 1] || gid;
}

export function toVariantGid(id: string | number): string {
  const s = String(id);
  return s.startsWith('gid://') ? s : `gid://shopify/ProductVariant/${s}`;
}

export function toProductGid(id: string | number): string {
  const s = String(id);
  return s.startsWith('gid://') ? s : `gid://shopify/Product/${s}`;
}

export function amountToPaise(amount: string | number | null | undefined): number {
  if (amount == null || amount === '') return 0;
  const n = Math.round(parseFloat(String(amount)) * 100);
  return Number.isFinite(n) ? n : 0;
}

export function mapStorefrontProduct(node: any): CatalogProduct {
  const numId = gidToNumericId(node.id);
  const images = (node.images?.nodes || []).map((img: any) => ({
    src: img.url,
    alt: img.altText || node.title,
    width: img.width || 1000,
    height: img.height || 1000,
  }));

  const variants: CatalogVariant[] = (node.variants?.nodes || []).map((v: any) => {
    const opts = v.selectedOptions || [];
    return {
      id: gidToNumericId(v.id),
      gid: v.id,
      title: v.title || 'Default Title',
      option1: opts[0]?.value || null,
      option2: opts[1]?.value || null,
      option3: opts[2]?.value || null,
      sku: v.sku || '',
      requires_shipping: v.requiresShipping !== false,
      taxable: v.taxable !== false,
      featured_image: v.image
        ? { src: v.image.url, alt: v.image.altText || node.title, width: v.image.width, height: v.image.height }
        : null,
      available: v.availableForSale !== false,
      price: String(v.price?.amount || '0.00'),
      grams: Math.round(Number(v.weight || 0)),
      compare_at_price: v.compareAtPrice?.amount ? String(v.compareAtPrice.amount) : null,
    };
  });

  return {
    id: /^\d+$/.test(numId) ? Number(numId) : numId,
    gid: node.id,
    title: node.title,
    handle: node.handle,
    body_html: node.descriptionHtml || '',
    published_at: node.publishedAt || '',
    created_at: node.createdAt || '',
    vendor: node.vendor || 'Carlington India',
    product_type: node.productType || '',
    tags: node.tags || [],
    variants,
    images,
    options: (node.options || []).map((o: any, idx: number) => ({
      name: o.name,
      position: idx + 1,
      values: o.values,
    })),
  };
}

export function mapStorefrontCollection(node: any): CatalogCollection {
  const numId = gidToNumericId(node.id);
  return {
    id: /^\d+$/.test(numId) ? Number(numId) : numId,
    title: node.title,
    handle: node.handle,
    description: node.description || '',
    image: node.image ? { src: node.image.url, alt: node.image.altText } : null,
  };
}

export function mapStorefrontCart(cart: any): CartState {
  const items: CartLineItem[] = [];
  let mrpTotal = 0;
  let originalTotal = 0;
  let totalWeight = 0;
  const jewelPrices: number[] = [];

  for (const line of cart?.lines?.nodes || []) {
    const m = line.merchandise;
    if (!m) continue;
    const vid = gidToNumericId(m.id);
    const pid = gidToNumericId(m.product?.id);
    const qty = Number(line.quantity || 1);
    const price = amountToPaise(m.price?.amount);
    const compare = Math.max(amountToPaise(m.compareAtPrice?.amount), price);
    const vTitle = m.title && m.title !== 'Default Title' ? m.title : null;
    const pTitle = m.product?.title || '';
    const fullTitle = vTitle ? `${pTitle} - ${vTitle}` : pTitle;
    const isJewel = false;

    mrpTotal += compare * qty;
    originalTotal += price * qty;
    const imgUrl = m.image?.url || '';

    items.push({
      id: /^\d+$/.test(vid) ? Number(vid) : vid,
      line_id: line.id,
      properties: {},
      quantity: qty,
      variant_id: /^\d+$/.test(vid) ? Number(vid) : vid,
      key: `${vid}:${line.id}`,
      title: fullTitle,
      product_title: pTitle,
      variant_title: vTitle,
      price,
      original_price: price,
      discounted_price: price,
      line_price: price * qty,
      original_line_price: price * qty,
      presentment_price: price / 100,
      total_discount: 0,
      discounts: [],
      sku: m.sku || '',
      grams: 0,
      vendor: m.product?.vendor || 'Carlington India',
      taxable: true,
      product_id: /^\d+$/.test(pid) ? Number(pid) : pid,
      product_has_only_default_variant: !vTitle,
      gift_card: false,
      final_price: price,
      final_line_price: price * qty,
      url: `/products/${m.product?.handle}?variant=${vid}`,
      featured_image: {
        alt: pTitle,
        aspect_ratio: (m.image?.width || 1) / (m.image?.height || 1),
        height: m.image?.height || 1000,
        url: imgUrl,
        width: m.image?.width || 1000,
      },
      image: imgUrl,
      handle: m.product?.handle || '',
      requires_shipping: true,
      product_type: m.product?.productType || '',
      compare_at_price: compare,
      is_jewellery: isJewel,
    });
  }

  const totalPrice = amountToPaise(cart?.cost?.totalAmount?.amount);
  const subtotal = amountToPaise(cart?.cost?.subtotalAmount?.amount) || originalTotal;
  const totalDiscount = Math.max(0, subtotal - totalPrice);
  const bogoFreeCount = Math.floor(jewelPrices.length / 2);

  return {
    token: gidToNumericId(cart?.id),
    shopifyCartId: cart?.id,
    checkoutUrl: cart?.checkoutUrl || '/cart',
    note: cart?.note || null,
    attributes: {},
    original_total_price: subtotal,
    total_price: totalPrice || subtotal,
    total_discount: totalDiscount,
    bogo_discount: 0,
    bogo_free_count: bogoFreeCount,
    jewel_count: jewelPrices.length,
    mrp_total_price: mrpTotal,
    total_weight: totalWeight,
    item_count: Number(cart?.totalQuantity || 0),
    items,
    requires_shipping: true,
    currency: cart?.cost?.totalAmount?.currencyCode || 'INR',
    items_subtotal_price: subtotal,
    cart_level_discount_applications: [],
    discount_codes: (cart?.discountCodes || []).map((d: any) => ({
      code: d.code,
      applicable: Boolean(d.applicable),
    })),
  };
}

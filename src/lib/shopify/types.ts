export interface CatalogImage {
  id?: number;
  src: string;
  width?: number;
  height?: number;
  alt?: string | null;
}

export interface CatalogVariant {
  id: number | string;
  gid?: string;
  title: string;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
  sku?: string;
  requires_shipping?: boolean;
  taxable?: boolean;
  featured_image?: { src: string; alt?: string | null; width?: number; height?: number } | null;
  available?: boolean;
  price: string;
  grams?: number;
  compare_at_price?: string | null;
}

export interface CatalogProduct {
  id: number | string;
  gid?: string;
  title: string;
  handle: string;
  body_html?: string;
  published_at?: string;
  created_at?: string;
  vendor?: string;
  product_type?: string;
  tags?: string[];
  variants: CatalogVariant[];
  images: CatalogImage[];
  options?: Array<{ name: string; position?: number; values?: string[] }>;
}

export interface CatalogCollection {
  id: number | string;
  title: string;
  handle: string;
  description?: string;
  products_count?: number;
  image?: { src: string; alt?: string | null } | null;
}

export interface CartLineItem {
  id: number | string;
  line_id?: string;
  properties: Record<string, string>;
  quantity: number;
  variant_id: number | string;
  key: string;
  title: string;
  product_title: string;
  variant_title: string | null;
  price: number;
  original_price: number;
  discounted_price: number;
  line_price: number;
  original_line_price: number;
  presentment_price: number;
  total_discount: number;
  discounts: unknown[];
  sku: string;
  grams: number;
  vendor: string;
  taxable: boolean;
  product_id: number | string;
  product_has_only_default_variant: boolean;
  gift_card: boolean;
  final_price: number;
  final_line_price: number;
  url: string;
  featured_image: {
    alt: string;
    aspect_ratio: number;
    height: number;
    url: string;
    width: number;
  };
  image: string;
  handle: string;
  requires_shipping: boolean;
  product_type: string;
  compare_at_price: number;
  is_jewellery: boolean;
}

export interface CartState {
  token: string;
  shopifyCartId?: string;
  checkoutUrl?: string;
  note: string | null;
  attributes: Record<string, string>;
  original_total_price: number;
  total_price: number;
  total_discount: number;
  bogo_discount: number;
  bogo_free_count: number;
  jewel_count: number;
  mrp_total_price: number;
  total_weight: number;
  item_count: number;
  items: CartLineItem[];
  requires_shipping: boolean;
  currency: string;
  items_subtotal_price: number;
  cart_level_discount_applications: unknown[];
  discount_codes: Array<{ code: string; applicable: boolean }>;
}

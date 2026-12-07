import { cookies } from 'next/headers';
import { getCart, LOCAL_CART_COOKIE, SHOPIFY_CART_COOKIE } from './cart-store';

export async function getServerCart() {
  const store = await cookies();
  const localSid = store.get(LOCAL_CART_COOKIE)?.value;
  const shopifyCartId = store.get(SHOPIFY_CART_COOKIE)?.value;
  const { cart } = await getCart({ localSid, shopifyCartId });
  return cart;
}

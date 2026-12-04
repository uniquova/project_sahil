'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = parseInt(process.env.PORT || '3000', 10);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.pdf': 'application/pdf',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function readJsonSafe(relPath, fallback) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    return fallback;
  }
}

function readTextSafe(relPath, fallback = '') {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return fallback;
  return fs.readFileSync(full, 'utf8');
}

// Load catalog & templates on startup
const productsData = readJsonSafe('data/products.json', { products: [] }).products || [];
const collectionsData = readJsonSafe('data/collections.json', { collections: [] }).collections || [];
const collectionProducts = readJsonSafe('data/collection_products.json', {});
const productCards = readJsonSafe('data/product_cards.json', {});

const productByHandle = new Map();
const productById = new Map();
const variantById = new Map();

for (const p of productsData) {
  productByHandle.set(p.handle, p);
  productById.set(String(p.id), p);
  for (const v of p.variants || []) {
    variantById.set(String(v.id), { product: p, variant: v });
  }
}

const collectionByHandle = new Map();
for (const c of collectionsData) {
  collectionByHandle.set(c.handle, c);
}

const jewelleryHandles = new Set(collectionProducts['carlington-jewellery'] || []);

const tplCartDrawerEmpty = readTextSafe('templates/cart-drawer-empty.html');
const tplCartDrawerFilled = readTextSafe('templates/cart-drawer-filled.html');
const tplSearchResults = readTextSafe('templates/search-results.html');
const tplSearchSuggest = readTextSafe('templates/search-suggest.html');
const tplProductRecs = readTextSafe('templates/product-recommendations.html');

// Cart storage
const CARTS_FILE = path.join(ROOT, 'data', '.carts.json');
const carts = new Map();
try {
  if (fs.existsSync(CARTS_FILE)) {
    const saved = JSON.parse(fs.readFileSync(CARTS_FILE, 'utf8'));
    for (const [k, v] of Object.entries(saved)) carts.set(k, v);
  }
} catch {}

let saveTimer = null;
function scheduleSaveCarts() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const obj = {};
      for (const [k, v] of carts.entries()) obj[k] = v;
      fs.writeFileSync(CARTS_FILE, JSON.stringify(obj), 'utf8');
    } catch {}
  }, 300);
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toPaise(val) {
  if (val == null || val === '') return 0;
  const n = Math.round(parseFloat(String(val)) * 100);
  return Number.isFinite(n) ? n : 0;
}

function formatINR(paise) {
  const num = (Number(paise || 0) / 100);
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseCookies(req) {
  const out = {};
  const hdr = req.headers.cookie || '';
  for (const part of hdr.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function getOrCreateCart(req, res) {
  const cookies = parseCookies(req);
  let sid = cookies.watch_cart_sid;
  if (!sid || !carts.has(sid)) {
    if (!sid) sid = crypto.randomBytes(16).toString('hex');
    if (!carts.has(sid)) {
      carts.set(sid, { token: sid, items: {}, note: '', attributes: {}, discount: '' });
    }
    res.setHeader('Set-Cookie', `watch_cart_sid=${encodeURIComponent(sid)}; Path=/; Max-Age=2592000; SameSite=Lax`);
  }
  return carts.get(sid);
}

function isJewelleryProduct(product) {
  if (!product) return false;
  if (jewelleryHandles.has(product.handle)) return true;
  const t = (product.product_type || '').toLowerCase();
  return ['bracelets', 'earrings', 'necklace', 'necklaces', 'rings', 'jewellery'].some((w) => t.includes(w));
}

function localImgPath(src) {
  if (!src) return '';
  return src
    .replace(/^https?:\/\/www\.carlington\.in\/cdn\//i, '/cdn/')
    .replace(/^\/\/www\.carlington\.in\/cdn\//i, '/cdn/')
    .replace(/^https?:\/\/cdn\.shopify\.com\/s\/files\/1\/0749\/8740\/5623\//i, '/cdn/shop/')
    .split('?')[0];
}

function buildCartState(sessionCart) {
  const items = [];
  let originalTotal = 0;
  let mrpTotal = 0;
  let totalWeight = 0;
  let itemCount = 0;
  const jewelUnitPrices = [];

  for (const [vid, entry] of Object.entries(sessionCart.items)) {
    const found = variantById.get(String(vid));
    if (!found || entry.quantity <= 0) continue;
    const { product, variant } = found;
    const qty = entry.quantity;
    const price = toPaise(variant.price);
    const compare = Math.max(toPaise(variant.compare_at_price), price);
    const imgObj = (product.images && product.images[0]) || null;
    const imgUrl = localImgPath((variant.featured_image && variant.featured_image.src) || (imgObj && imgObj.src) || '');
    const vTitle = variant.title && variant.title !== 'Default Title' ? variant.title : null;
    const fullTitle = vTitle ? `${product.title} - ${vTitle}` : product.title;
    const key = `${vid}:local`;

    originalTotal += price * qty;
    mrpTotal += compare * qty;
    totalWeight += (variant.grams || 0) * qty;
    itemCount += qty;

    const isJewel = isJewelleryProduct(product);
    if (isJewel) {
      for (let i = 0; i < qty; i++) jewelUnitPrices.push(price);
    }

    items.push({
      id: Number(vid),
      properties: entry.properties || {},
      quantity: qty,
      variant_id: Number(vid),
      key,
      title: fullTitle,
      product_title: product.title,
      variant_title: vTitle,
      price,
      original_price: price,
      discounted_price: price,
      line_price: price * qty,
      original_line_price: price * qty,
      presentment_price: price / 100,
      total_discount: 0,
      discounts: [],
      sku: variant.sku || '',
      grams: variant.grams || 0,
      vendor: product.vendor || 'Carlington India',
      taxable: true,
      product_id: product.id,
      product_has_only_default_variant: (product.variants || []).length <= 1 && !vTitle,
      gift_card: false,
      final_price: price,
      final_line_price: price * qty,
      url: `/products/${product.handle}?variant=${vid}`,
      featured_image: imgObj
        ? { alt: product.title, aspect_ratio: (imgObj.width || 1) / (imgObj.height || 1), height: imgObj.height || 1000, url: imgUrl, width: imgObj.width || 1000 }
        : { alt: product.title, aspect_ratio: 1, height: 1000, url: imgUrl, width: 1000 },
      image: imgUrl,
      handle: product.handle,
      requires_shipping: true,
      product_type: product.product_type || '',
      compare_at_price: compare,
      is_jewellery: isJewel,
    });
  }

  // BOGO calculation for jewellery
  let bogoFreeCount = Math.floor(jewelUnitPrices.length / 2);
  let bogoDiscount = 0;
  if (bogoFreeCount > 0) {
    jewelUnitPrices.sort((a, b) => a - b);
    for (let i = 0; i < bogoFreeCount; i++) bogoDiscount += jewelUnitPrices[i];
  }

  // Optional demo coupon handling
  const discountCodes = [];
  let couponDiscount = 0;
  const code = (sessionCart.discount || '').trim().toUpperCase();
  if (code) {
    if (code === 'CARLINGTON10' || code === 'WELCOME10') {
      couponDiscount = Math.round((originalTotal - bogoDiscount) * 0.1);
      discountCodes.push({ code, applicable: true });
    } else {
      discountCodes.push({ code, applicable: false });
    }
  }

  const totalDiscount = bogoDiscount + couponDiscount;
  const totalPrice = Math.max(0, originalTotal - totalDiscount);

  return {
    token: sessionCart.token,
    note: sessionCart.note || null,
    attributes: sessionCart.attributes || {},
    original_total_price: originalTotal,
    total_price: totalPrice,
    total_discount: totalDiscount,
    bogo_discount: bogoDiscount,
    bogo_free_count: bogoFreeCount,
    jewel_count: jewelUnitPrices.length,
    mrp_total_price: mrpTotal,
    total_weight: totalWeight,
    item_count: itemCount,
    items,
    requires_shipping: true,
    currency: 'INR',
    items_subtotal_price: originalTotal,
    cart_level_discount_applications: [],
    discount_codes: discountCodes,
  };
}

function renderCartDrawerSection(cartState) {
  if (!cartState.items.length) {
    return tplCartDrawerEmpty || '<div id="shopify-section-sections--28692627554615__cart-drawer"></div>';
  }

  // Build line items HTML matching cart_drawer_filled.html
  const linesHtml = cartState.items
    .map((item) => {
      const badge = item.is_jewellery ? '<span class="cd-line-badge">Buy 1 Get 1</span>' : '';
      const imgTag = item.image
        ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.product_title)}" width="160" height="240" loading="lazy" class="line-item__media rounded-xs">`
        : '';
      const vHtml = item.variant_title ? `<p class="text-sm text-subdued">${escapeHtml(item.variant_title)}</p>` : '';
      return `<line-item class="line-item"><div class="line-item__media-wrapper"><a href="${escapeHtml(item.url)}" class="cd-line-image-link" tabindex="-1" aria-hidden="true">${imgTag}</a>${badge}<pill-loader class="pill-loader"></pill-loader>
    </div><div class="line-item__info">
    <div class="v-stack gap-0.5"><a href="${escapeHtml(item.url)}" class="bold">
          <span class="reversed-link hover:show">${escapeHtml(item.product_title)}</span>
        </a>${vHtml}<price-list class="price-list"><sale-price class="text-subdued">
      <span class="sr-only">Sale price</span>${formatINR(item.price)}</sale-price></price-list></div><div class="text-sm text-subdued sm:hidden"><line-item-quantity class="h-stack justify-center gap-3"><div class="cd-qty">
  <button type="button" class="cd-qty__btn" data-cd-qty-step="-1" aria-label="Decrease quantity"><svg role="presentation" focusable="false" width="10" height="2" class="icon icon-minus" viewBox="0 0 10 2"><path d="M0 0H10V2H0V0Z" fill="currentColor"></path></svg></button>
  <input class="cd-qty__input" type="text" is="quantity-input" inputmode="numeric" size="2" max="239" data-line-key="${escapeHtml(item.key)}" aria-label="Change quantity" value="${item.quantity}">
  <button type="button" class="cd-qty__btn" data-cd-qty-step="1" aria-label="Increase quantity"><svg role="presentation" focusable="false" stroke-width="2" width="10" height="10" class="icon icon-plus" viewBox="0 0 12 12"><path d="M6 0V12" fill="none" stroke="currentColor"></path><path d="M0 6L12 6" fill="none" stroke="currentColor"></path></svg></button>
</div>
<span class="text-xs"><a href="/cart/change?id=${encodeURIComponent(item.key)}&quantity=0" class="link">Remove</a></span>
        </line-item-quantity></div></div><div class="line-item__actions text-subdued hidden sm:block">
      <line-item-quantity class="v-stack gap-2"><div class="cd-qty">
  <button type="button" class="cd-qty__btn" data-cd-qty-step="-1" aria-label="Decrease quantity"><svg role="presentation" focusable="false" width="10" height="2" class="icon icon-minus" viewBox="0 0 10 2"><path d="M0 0H10V2H0V0Z" fill="currentColor"></path></svg></button>
  <input class="cd-qty__input" type="text" is="quantity-input" inputmode="numeric" size="2" max="239" data-line-key="${escapeHtml(item.key)}" aria-label="Change quantity" value="${item.quantity}">
  <button type="button" class="cd-qty__btn" data-cd-qty-step="1" aria-label="Increase quantity"><svg role="presentation" focusable="false" stroke-width="2" width="10" height="10" class="icon icon-plus" viewBox="0 0 12 12"><path d="M6 0V12" fill="none" stroke="currentColor"></path><path d="M0 6L12 6" fill="none" stroke="currentColor"></path></svg></button>
</div>
<span class="text-xs text-center"><a href="/cart/change?id=${encodeURIComponent(item.key)}&quantity=0" class="link">Remove</a></span>
      </line-item-quantity>
    </div></line-item>`;
    })
    .join('\n');

  let html = tplCartDrawerFilled;
  // Update cart count bubble
  html = html.replace(/<cart-count class="count-bubble count-bubble--md">\d+<\/cart-count>/, `<cart-count class="count-bubble count-bubble--md">${cartState.item_count}</cart-count>`);

  // Update BOGO banner
  const jCount = cartState.jewel_count;
  const freeCount = cartState.bogo_free_count;
  const progress = jCount === 0 ? 0 : jCount === 1 ? 50 : 100;
  const bogoMsg =
    jCount === 0
      ? 'Add 2 jewellery items for Buy 1 Get 1 FREE'
      : jCount === 1
      ? 'You are 1 jewellery item away from Buy 1 Get 1 FREE'
      : `Congrats! Buy 1 Get 1 FREE unlocked (${freeCount} free item${freeCount > 1 ? 's' : ''})`;
  html = html.replace(/data-cd-free="\d+"/, `data-cd-free="${freeCount}"`);
  html = html.replace(/<p class="cd-bogo__message[^"]*" role="status">.*?<\/p>/, `<p class="cd-bogo__message " role="status">${escapeHtml(bogoMsg)}</p>`);
  html = html.replace(/style="--cd-progress: \d+%"/, `style="--cd-progress: ${progress}%"`);

  // Replace line items inside .cart-drawer__line-items
  html = html.replace(
    /(<div class="cart-drawer__line-items cd-panel cd-lines">\s*<span class="cd-busy-bar" aria-hidden="true"><\/span>)[\s\S]*?(<\/div><cart-related-products)/,
    `$1${linesHtml}\n</div><cart-related-products`
  );

  // Update price summary
  const priceDiscount = Math.max(0, cartState.mrp_total_price - cartState.original_total_price);
  const totalSavings = Math.max(0, cartState.mrp_total_price - cartState.total_price);
  const mrpStrike = cartState.mrp_total_price > cartState.total_price ? `<span class="cd-summary__old">${formatINR(cartState.mrp_total_price)}</span>` : '';
  const summaryHtml = `<div class="cd-panel" data-cd-refresh="summary">
              <details class="cd-summary" data-cd-key="summary">
                <summary>
                  <span>Price Summary</span>${mrpStrike}<span class="cd-summary__head-total">${formatINR(cartState.total_price)}</span>
                  <span class="cd-summary__chevron" aria-hidden="true"><svg role="presentation" focusable="false" width="10" height="7" class="icon icon-chevron-bottom" viewBox="0 0 10 7"><path d="m1 1 4 4 4-4" fill="none" stroke="currentColor" stroke-width="2"></path></svg></span>
                </summary>
                <div class="cd-summary__rows">
                  <div class="cd-summary__row"><span>Item MRP</span><span>${formatINR(cartState.mrp_total_price)}</span></div>
                  ${priceDiscount > 0 ? `<div class="cd-summary__row"><span>Price discount</span><span class="cd-summary__minus">-${formatINR(priceDiscount)}</span></div>` : ''}
                  ${cartState.bogo_discount > 0 ? `<div class="cd-summary__row"><span>Buy 1 Get 1 FREE</span><span class="cd-summary__minus">-${formatINR(cartState.bogo_discount)}</span></div>` : ''}
                  <div class="cd-summary__row"><span>Shipping</span><span>Free</span></div>
                  ${totalSavings > 0 ? `<div class="cd-summary__row cd-summary__row--savings"><span>Total savings</span><span>-${formatINR(totalSavings)}</span></div>` : ''}
                  <div class="cd-summary__row cd-summary__row--total"><span>Grand total</span><span>${formatINR(cartState.total_price)}</span></div>
                  <p class="cd-summary__tax">Inclusive of all taxes</p>
                </div>
              </details>${totalSavings > 0 ? `<p class="cd-saved">🎉 You saved ${formatINR(totalSavings)} on this order</p>` : ''}</div>`;

  html = html.replace(/<div class="cd-panel" data-cd-refresh="summary">[\s\S]*?<\/details>(?:<p class="cd-saved">[\s\S]*?<\/p>)?<\/div>/, summaryHtml);

  // Update footer amount and enable checkout button
  html = html.replace(/<span class="cd-footer__amount">.*?<\/span>/, `<span class="cd-footer__amount">${formatINR(cartState.total_price)}</span>`);
  html = html.replace(/class="button disabled" disabled onclick="onCheckoutClick\(this\)"/, 'class="button" onclick="onCheckoutClick(this)"');

  return html;
}

function renderCartPageHtml(cartState) {
  const baseHtml = readTextSafe('cart/index.html');
  if (!cartState.items.length) return baseHtml;

  const rowsHtml = cartState.items
    .map((item) => {
      const imgTag = item.image
        ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.product_title)}" width="96" height="144" class="line-item__media rounded-xs">`
        : '';
      return `<tr>
        <td>
          <div class="line-item">
            <div class="line-item__media-wrapper"><a href="${escapeHtml(item.url)}">${imgTag}</a></div>
            <div class="line-item__info">
              <div class="v-stack gap-0.5">
                <a href="${escapeHtml(item.url)}" class="bold"><span class="reversed-link hover:show">${escapeHtml(item.product_title)}</span></a>
                ${item.variant_title ? `<p class="text-sm text-subdued">${escapeHtml(item.variant_title)}</p>` : ''}
                <price-list class="price-list"><sale-price class="text-subdued">${formatINR(item.price)}</sale-price></price-list>
              </div>
            </div>
          </div>
        </td>
        <td class="hidden sm:table-cell text-center">
          <line-item-quantity class="v-stack gap-2">
            <input class="quantity-input" type="text" is="quantity-input" inputmode="numeric" max="239" data-line-key="${escapeHtml(item.key)}" aria-label="Change quantity" value="${item.quantity}">
            <span class="text-xs"><a href="/cart/change?id=${encodeURIComponent(item.key)}&quantity=0" class="link">Remove</a></span>
          </line-item-quantity>
        </td>
        <td class="hidden sm:table-cell text-end text-subdued">${formatINR(item.final_line_price)}</td>
      </tr>`;
    })
    .join('\n');

  const mainSection = `<section id="shopify-section-template--28692630438199__main" class="shopify-section shopify-section--main-cart"><div class="container">
    <div class="page-spacer">
      <div class="cart">
        <div class="cart-header">
          <h1 class="h2">Cart</h1>
          <a href="/collections/all" class="text-subdued link">Continue shopping</a>
        </div>
        <div class="cart-order">
          <div class="cart-order__summary">
            <table class="order-summary">
              <thead><tr><th>Product</th><th class="hidden sm:table-cell text-center">Quantity</th><th class="hidden sm:table-cell text-end">Total</th></tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
          <div class="cart-order__recap v-stack gap-6">
            <div class="cart-recap bg-secondary v-stack gap-6">
              <div class="v-stack gap-1">
                <div class="h-stack gap-4 justify-between"><span class="h5">Total</span><span class="h5">${formatINR(cartState.total_price)}</span></div>
                ${cartState.total_discount > 0 ? `<p class="text-sm text-subdued">Total savings: ${formatINR(cartState.total_discount)}</p>` : ''}
                <p class="text-sm text-subdued">Taxes included and shipping calculated at checkout</p>
              </div>
              <button type="button" class="button button--xl w-full" onclick="alert('This is a local offline mirror of Carlington.in — live checkout is disabled in offline preview.')">Checkout</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div></section>`;

  return baseHtml.replace(
    /<section id="shopify-section-template--28692630438199__main"[\s\S]*?<\/section>/,
    mainSection
  );
}

function buildFallbackProductCard(p, sectionId = 'template--28692630470967__main') {
  const v = (p.variants && p.variants[0]) || {};
  const price = toPaise(v.price);
  const compare = toPaise(v.compare_at_price);
  const save = compare > price ? compare - price : 0;
  const imgSrc = localImgPath((p.images && p.images[0] && p.images[0].src) || '');
  const img2Src = localImgPath((p.images && p.images[1] && p.images[1].src) || '');
  const badgeSale = save > 0 ? `<on-sale-badge discount-mode="saving" class="badge badge--on-sale">Save ${formatINR(save)}</on-sale-badge>` : '';
  const badgeBogo = isJewelleryProduct(p) ? '<span class="badge badge--primary">Buy 1 Get 1</span>' : '';
  const img2 = img2Src ? `<img src="${escapeHtml(img2Src)}" alt="${escapeHtml(p.title)}" loading="lazy" class="product-card__image product-card__image--secondary object-fill">` : '';
  const compareHtml = compare > price ? `<compare-at-price class="text-subdued line-through"><span class="sr-only">Regular price</span>${formatINR(compare)}</compare-at-price>` : '';

  return `<product-card handle="${escapeHtml(p.handle)}" class="product-card product-card--blends bg-custom text-custom" style="--background: 255 255 255; --text-color: 26 26 26;">
    <div class="product-card__badge-list">${badgeBogo}${badgeSale}</div>
    <div class="product-card__figure">
      <a href="/products/${escapeHtml(p.handle)}" data-instant>
        <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(p.title)}" loading="lazy" class="product-card__image product-card__image--primary aspect-natural">
        ${img2}
      </a>
    </div>
    <div class="product-card__info">
      <div class="v-stack gap-0.5 w-full">
        <span class="product-card__title"><a href="/products/${escapeHtml(p.handle)}" class="bold" data-instant>${escapeHtml(p.title)}</a></span>
        <price-list class="price-list">
          <sale-price class="${save > 0 ? 'text-on-sale' : 'text-subdued'}"><span class="sr-only">Sale price</span>${formatINR(price)}</sale-price>
          ${compareHtml}
        </price-list>
      </div>
      <div class="product-card__quick-buy">
        <form method="post" action="/cart/add" id="product_form_${p.id}" accept-charset="UTF-8" class="shopify-product-form" enctype="multipart/form-data" is="product-form">
          <input type="hidden" name="form_type" value="product" /><input type="hidden" name="utf8" value="✓" /><input type="hidden" name="id" value="${v.id || ''}">
          <div class="pointer-coarse:hidden" style="display: block;"><button type="submit" class="button" is="custom-button">Add To Cart</button></div>
          <input type="hidden" name="product-id" value="${p.id}" /><input type="hidden" name="section-id" value="${escapeHtml(sectionId)}" />
        </form>
      </div>
    </div>
  </product-card>`;
}

function getProductCardHtml(handle, sectionId) {
  let card = productCards[handle];
  if (card) {
    if (sectionId) {
      card = card.replace(/name="section-id"\s+value="[^"]*"/, `name="section-id" value="${escapeHtml(sectionId)}"`);
    }
    return card;
  }
  const p = productByHandle.get(handle);
  return p ? buildFallbackProductCard(p, sectionId) : '';
}

function productPrice(p) {
  const v = (p.variants && p.variants[0]) || {};
  return toPaise(v.price);
}

function isProductInStock(p) {
  return (p.variants || []).some((v) => v.available !== false);
}

function filterAndSortProducts(handles, urlObj) {
  const params = urlObj.searchParams;
  let items = handles.map((h) => productByHandle.get(h)).filter(Boolean);

  if (params.get('filter.v.availability') === '1') {
    items = items.filter(isProductInStock);
  }
  const minP = params.get('filter.v.price.gte');
  if (minP !== null && minP !== '') {
    const minPaise = toPaise(minP);
    items = items.filter((p) => productPrice(p) >= minPaise);
  }
  const maxP = params.get('filter.v.price.lte');
  if (maxP !== null && maxP !== '') {
    const maxPaise = toPaise(maxP);
    items = items.filter((p) => productPrice(p) <= maxPaise);
  }
  const types = params.getAll('filter.p.product_type');
  if (types.length) {
    const typeSet = new Set(types.map((t) => t.toLowerCase()));
    items = items.filter((p) => typeSet.has((p.product_type || '').toLowerCase()));
  }

  const sortBy = params.get('sort_by') || '';
  if (sortBy === 'price-ascending') {
    items.sort((a, b) => productPrice(a) - productPrice(b));
  } else if (sortBy === 'price-descending') {
    items.sort((a, b) => productPrice(b) - productPrice(a));
  } else if (sortBy === 'title-ascending') {
    items.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  } else if (sortBy === 'title-descending') {
    items.sort((a, b) => (b.title || '').localeCompare(a.title || ''));
  } else if (sortBy === 'created-descending') {
    items.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  } else if (sortBy === 'created-ascending') {
    items.sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
  }
  return items;
}

function buildPaginationNav(basePath, params, page, totalPages) {
  if (totalPages <= 1) return '';
  const mkHref = (pg) => {
    const sp = new URLSearchParams(params);
    sp.delete('section_id');
    sp.set('page', String(pg));
    return `${basePath}?${sp.toString()}`;
  };
  const prev =
    page > 1
      ? `<a class="pagination__item group" is="facet-link" rel="prev" aria-label="Go to page ${page - 1}" href="${escapeHtml(mkHref(page - 1))}"><span class="animated-arrow animated-arrow--reverse"></span></a>`
      : `<span class="pagination__item pagination__item--disabled"><span class="animated-arrow animated-arrow--reverse"></span></span>`;
  const next =
    page < totalPages
      ? `<a class="pagination__item group" is="facet-link" rel="next" aria-label="Go to page ${page + 1}" href="${escapeHtml(mkHref(page + 1))}"><span class="animated-arrow"></span></a>`
      : `<span class="pagination__item pagination__item--disabled"><span class="animated-arrow"></span></span>`;
  return `<nav class="collection__pagination pagination" role="navigation" aria-label="Pagination navigation">${prev}<span class="pagination__current">${page}&nbsp;&nbsp;/&nbsp;&nbsp;${totalPages}</span>${next}</nav>`;
}

function extractSection(html, sectionId) {
  const marker = `id="shopify-section-${sectionId}"`;
  const start = html.indexOf(marker);
  if (start === -1) return null;
  const tagStart = html.lastIndexOf('<', start);
  const tagNameMatch = html.slice(tagStart + 1, tagStart + 15).match(/^([a-zA-Z0-9-]+)/);
  const tagName = tagNameMatch ? tagNameMatch[1] : 'section';
  const closeTag = `</${tagName}>`;

  let depth = 0;
  let pos = tagStart;
  const openRx = new RegExp(`<${tagName}\\b|</${tagName}>`, 'g');
  openRx.lastIndex = tagStart;
  let m;
  while ((m = openRx.exec(html)) !== null) {
    if (m[0].startsWith('</')) {
      depth--;
      if (depth === 0) {
        return html.slice(tagStart, m.index + closeTag.length);
      }
    } else {
      depth++;
    }
    pos = m.index;
  }
  return html.slice(tagStart);
}

function searchProducts(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const p of productsData) {
    const hay = `${p.title} ${p.handle} ${p.product_type} ${p.vendor} ${(p.tags || []).join(' ')} ${(p.variants || []).map((v) => v.sku).join(' ')}`.toLowerCase();
    let ok = true;
    let score = 0;
    for (const t of terms) {
      if (!hay.includes(t)) {
        ok = false;
        break;
      }
      if ((p.title || '').toLowerCase().includes(t)) score += 3;
      else score += 1;
    }
    if (ok) scored.push({ p, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((x) => x.p);
}

function renderSearchSuggest(query, sectionId) {
  const matches = searchProducts(query).slice(0, 10);
  const itemsHtml = matches
    .map((p) => {
      const v = (p.variants && p.variants[0]) || {};
      const price = toPaise(v.price);
      const compare = toPaise(v.compare_at_price);
      const img = localImgPath((p.images && p.images[0] && p.images[0].src) || '');
      return `<a href="/products/${escapeHtml(p.handle)}" data-instant class="predictive-search-result group">
        ${img ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(p.title)}" width="120" height="120" class="predictive-search-result__image">` : ''}
        <div class="v-stack gap-1 sm:gap-1.5">
          <span class="bold"><span class="reversed-link">${escapeHtml(p.title)}</span></span>
          <price-list class="price-list">
            <sale-price class="${compare > price ? 'text-on-sale' : 'text-subdued'}">${formatINR(price)}</sale-price>
            ${compare > price ? `<compare-at-price class="text-subdued line-through">${formatINR(compare)}</compare-at-price>` : ''}
          </price-list>
        </div>
      </a>`;
    })
    .join('\n');

  const resultsSlot = `<div slot="results"><span class="sr-only" role="status">${matches.length} results for &quot;${escapeHtml(query)}&quot;</span>
    ${
      matches.length
        ? `<x-tabs class="predictive-search__tabs">
            <template><style>[role="tablist"]::-webkit-scrollbar{display:none;}:host{--predictive-search-column-width:0px;}</style><slot role="tablist" part="tab-list" name="title"></slot><slot part="tab-panels" name="content"></slot></template>
            <div class="predictive-search__tab-item" slot="title"><button type="button" class="h5">Products</button></div>
            <div class="predictive-search__tab-content v-stack gap-4 sm:gap-6" slot="content">${itemsHtml}</div>
          </x-tabs>`
        : `<p class="text-subdued text-center">No results could be found.</p>`
    }</div>`;

  let out = tplSearchSuggest || `<div id="shopify-section-${escapeHtml(sectionId || 'sections--28692627554615__search-drawer')}"><predictive-search>${resultsSlot}</predictive-search></div>`;
  out = out.replace(/<div slot="results">[\s\S]*?<\/div>\s*(?=<div slot="loading">)/, resultsSlot + '\n\n      ');
  return out;
}

function renderRecommendations(productId, limit, sectionId) {
  const target = productById.get(String(productId));
  const targetType = target ? (target.product_type || '').toLowerCase() : '';
  let pool = productsData.filter((p) => String(p.id) !== String(productId) && (p.product_type || '').toLowerCase() === targetType);
  if (pool.length < limit) {
    const seen = new Set(pool.map((x) => x.id));
    seen.add(Number(productId));
    for (const p of productsData) {
      if (!seen.has(p.id)) {
        pool.push(p);
        seen.add(p.id);
        if (pool.length >= limit) break;
      }
    }
  }
  const chosen = pool.slice(0, limit);
  const cardsHtml = chosen.map((p) => getProductCardHtml(p.handle, sectionId)).join('');
  let out = tplProductRecs;
  out = out.replace(/template--28692631093559__related-products/g, sectionId || 'template--28692631093559__related-products');
  out = out.replace(/<product-list class="product-list">[\s\S]*?<\/product-list>/, `<product-list class="product-list">${cardsHtml}</product-list>`);
  return out;
}

function parseBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const rawBuf = Buffer.concat(chunks);
      const raw = rawBuf.toString('utf8');
      const rawCt = req.headers['content-type'] || '';
      const ct = rawCt.toLowerCase();
      if (ct.includes('application/json')) {
        try {
          return resolve(JSON.parse(raw || '{}'));
        } catch {
          return resolve({});
        }
      }
      if (ct.includes('application/x-www-form-urlencoded')) {
        const sp = new URLSearchParams(raw);
        const obj = {};
        for (const [k, v] of sp.entries()) obj[k] = v;
        return resolve(obj);
      }
      if (ct.includes('multipart/form-data')) {
        const bMatch = rawCt.match(/boundary=([^\s;]+)/i);
        const obj = {};
        if (bMatch) {
          const boundary = '--' + bMatch[1].replace(/^"|"$/g, '');
          const parts = raw.split(boundary);
          for (const part of parts) {
            const nameMatch = part.match(/name="([^"]+)"/);
            if (!nameMatch) continue;
            let sep = part.indexOf('\r\n\r\n');
            let offset = 4;
            if (sep === -1) {
              sep = part.indexOf('\n\n');
              offset = 2;
            }
            if (sep === -1) continue;
            const val = part.slice(sep + offset).replace(/\r?\n$/, '');
            obj[nameMatch[1]] = val;
          }
        }
        return resolve(obj);
      }
      try {
        return resolve(JSON.parse(raw || '{}'));
      } catch {
        return resolve({});
      }
    });
  });
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function sendHtml(res, status, html) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(html);
}

function buildProductJs(p) {
  const variants = (p.variants || []).map((v) => {
    const price = toPaise(v.price);
    const compare = v.compare_at_price ? toPaise(v.compare_at_price) : null;
    return {
      id: v.id,
      title: v.title || 'Default Title',
      option1: v.option1,
      option2: v.option2,
      option3: v.option3,
      sku: v.sku || '',
      requires_shipping: v.requires_shipping !== false,
      taxable: v.taxable !== false,
      featured_image: v.featured_image ? { ...v.featured_image, src: localImgPath(v.featured_image.src) } : null,
      available: v.available !== false,
      name: `${p.title}${v.title && v.title !== 'Default Title' ? ' - ' + v.title : ''}`,
      public_title: v.title && v.title !== 'Default Title' ? v.title : null,
      options: [v.option1, v.option2, v.option3].filter(Boolean),
      price,
      weight: v.grams || 0,
      compare_at_price: compare,
      inventory_management: 'shopify',
      barcode: null,
    };
  });
  const prices = variants.map((v) => v.price);
  const compares = variants.map((v) => v.compare_at_price || v.price);
  const imgs = (p.images || []).map((i) => localImgPath(i.src));
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    description: p.body_html || '',
    published_at: p.published_at,
    created_at: p.created_at,
    vendor: p.vendor || 'Carlington India',
    type: p.product_type || '',
    tags: p.tags || [],
    price: prices.length ? Math.min(...prices) : 0,
    price_min: prices.length ? Math.min(...prices) : 0,
    price_max: prices.length ? Math.max(...prices) : 0,
    available: variants.some((v) => v.available),
    price_varies: new Set(prices).size > 1,
    compare_at_price: compares.length ? Math.max(...compares) : null,
    compare_at_price_min: compares.length ? Math.min(...compares) : 0,
    compare_at_price_max: compares.length ? Math.max(...compares) : 0,
    compare_at_price_varies: new Set(compares).size > 1,
    variants,
    images: imgs,
    featured_image: imgs[0] || '',
    options: (p.options || []).map((o) => o.name),
    url: `/products/${p.handle}`,
  };
}

function renderRequestedSections(sectionsParam, cartState) {
  const out = {};
  if (!sectionsParam) return out;
  const ids = Array.isArray(sectionsParam) ? sectionsParam : String(sectionsParam).split(',').map((s) => s.trim()).filter(Boolean);
  for (const id of ids) {
    if (id.includes('cart-drawer')) {
      out[id] = renderCartDrawerSection(cartState);
    } else if (id === 'variant-added') {
      out[id] = '<div id="shopify-section-variant-added" class="shopify-section"></div>';
    }
  }
  return out;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    // 1. Static CDN assets
    if (pathname.startsWith('/cdn/') || pathname === '/favicon.ico') {
      const rel = pathname === '/favicon.ico' ? 'cdn/shop/files/Carlington_logo1_new_black.png' : pathname.slice(1);
      const safePath = path.normalize(path.join(ROOT, rel));
      if (!safePath.startsWith(ROOT) || !fs.existsSync(safePath) || !fs.statSync(safePath).isFile()) {
        res.writeHead(404);
        return res.end('Not found');
      }
      const ext = path.extname(safePath).toLowerCase();
      const mimeType = MIME[ext] || 'application/octet-stream';
      const stat = fs.statSync(safePath);
      const range = req.headers.range;
      if (range && stat.size > 0) {
        const m = range.match(/bytes=(\d*)-(\d*)/);
        if (m) {
          const start = m[1] ? parseInt(m[1], 10) : 0;
          const end = m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
          if (start <= end && start < stat.size) {
            res.writeHead(206, {
              'Content-Range': `bytes ${start}-${end}/${stat.size}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': end - start + 1,
              'Content-Type': mimeType,
              'Cache-Control': 'public, max-age=86400',
            });
            return fs.createReadStream(safePath, { start, end }).pipe(res);
          }
        }
      }
      res.writeHead(200, {
        'Content-Type': mimeType,
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400',
      });
      return fs.createReadStream(safePath).pipe(res);
    }

    // 2. Cart & Pincode JSON/Section endpoints
    if (pathname === '/api/pincode') {
      const pin = (reqUrl.searchParams.get('pincode') || '').trim();
      if (!/^[1-9][0-9]{5}$/.test(pin)) {
        return sendJson(res, 400, { error: 'invalid' });
      }
      return sendJson(res, 200, { serviceable: true, min_days: 3, days: 5, cod: true, pincode: pin });
    }

    if (pathname === '/cart.js') {
      const cart = getOrCreateCart(req, res);
      return sendJson(res, 200, buildCartState(cart));
    }

    if (pathname === '/cart/add.js' && req.method === 'POST') {
      const cart = getOrCreateCart(req, res);
      const body = await parseBody(req);
      const addedItems = [];
      if (Array.isArray(body.items)) {
        for (const it of body.items) {
          const vid = String(it.id);
          const qty = Math.max(1, parseInt(it.quantity || '1', 10) || 1);
          if (variantById.has(vid)) {
            cart.items[vid] = { quantity: (cart.items[vid]?.quantity || 0) + qty, properties: it.properties || {} };
            addedItems.push(vid);
          }
        }
      } else if (body.id) {
        const vid = String(body.id);
        const qty = Math.max(1, parseInt(body.quantity || '1', 10) || 1);
        if (variantById.has(vid)) {
          cart.items[vid] = { quantity: (cart.items[vid]?.quantity || 0) + qty, properties: {} };
          addedItems.push(vid);
        }
      }
      if (!addedItems.length) {
        return sendJson(res, 422, { status: 422, message: 'Variant not found', description: 'Selected product variant is unavailable.' });
      }
      scheduleSaveCarts();
      const state = buildCartState(cart);
      const lastItem = state.items.find((x) => String(x.variant_id) === addedItems[addedItems.length - 1]) || state.items[0];
      return sendJson(res, 200, {
        ...lastItem,
        items: state.items.filter((x) => addedItems.includes(String(x.variant_id))),
        sections: renderRequestedSections(body.sections || 'sections--28692627554615__cart-drawer,variant-added', state),
      });
    }

    if (pathname === '/cart/update.js' && req.method === 'POST') {
      const cart = getOrCreateCart(req, res);
      const body = await parseBody(req);
      if (body.updates && typeof body.updates === 'object') {
        for (const [k, q] of Object.entries(body.updates)) {
          const vid = String(k).split(':')[0];
          const qty = Math.max(0, parseInt(q, 10) || 0);
          if (qty === 0) delete cart.items[vid];
          else if (variantById.has(vid)) cart.items[vid] = { quantity: qty, properties: cart.items[vid]?.properties || {} };
        }
      }
      if (typeof body.note === 'string') cart.note = body.note;
      if (typeof body.discount === 'string') cart.discount = body.discount;
      scheduleSaveCarts();
      const state = buildCartState(cart);
      state.sections = renderRequestedSections(body.sections || 'sections--28692627554615__cart-drawer', state);
      return sendJson(res, 200, state);
    }

    if ((pathname === '/cart/change.js' || pathname === '/cart/change')) {
      const cart = getOrCreateCart(req, res);
      const body = req.method === 'POST' ? await parseBody(req) : Object.fromEntries(reqUrl.searchParams.entries());
      const rawId = String(body.id || '');
      const vid = rawId.split(':')[0];
      const lineIdx = body.line ? parseInt(body.line, 10) - 1 : -1;
      const qty = Math.max(0, parseInt(body.quantity ?? '0', 10) || 0);
      if (vid && cart.items[vid]) {
        if (qty === 0) delete cart.items[vid];
        else cart.items[vid].quantity = qty;
      } else if (lineIdx >= 0) {
        const keys = Object.keys(cart.items);
        if (keys[lineIdx]) {
          if (qty === 0) delete cart.items[keys[lineIdx]];
          else cart.items[keys[lineIdx]].quantity = qty;
        }
      }
      scheduleSaveCarts();
      const state = buildCartState(cart);
      if (pathname === '/cart/change') {
        res.writeHead(302, { Location: '/cart' });
        return res.end();
      }
      state.sections = renderRequestedSections(body.sections || 'sections--28692627554615__cart-drawer', state);
      return sendJson(res, 200, state);
    }

    if (pathname === '/cart/clear.js') {
      const cart = getOrCreateCart(req, res);
      cart.items = {};
      cart.discount = '';
      scheduleSaveCarts();
      return sendJson(res, 200, buildCartState(cart));
    }

    // 3. Dynamic Section / Search / Recommendations / Pickup
    if (pathname === '/' && reqUrl.searchParams.has('section_id')) {
      const secId = reqUrl.searchParams.get('section_id');
      if (secId.includes('cart-drawer')) {
        const cart = getOrCreateCart(req, res);
        return sendHtml(res, 200, renderCartDrawerSection(buildCartState(cart)));
      }
    }

    if (pathname === '/search/suggest') {
      const q = reqUrl.searchParams.get('q') || '';
      const secId = reqUrl.searchParams.get('section_id') || 'sections--28692627554615__search-drawer';
      return sendHtml(res, 200, renderSearchSuggest(q, secId));
    }

    if (pathname === '/recommendations/products') {
      const pid = reqUrl.searchParams.get('product_id') || '';
      const limit = parseInt(reqUrl.searchParams.get('limit') || '6', 10) || 6;
      const secId = reqUrl.searchParams.get('section_id') || 'template--28692631093559__related-products';
      return sendHtml(res, 200, renderRecommendations(pid, limit, secId));
    }

    if (pathname.startsWith('/variants/')) {
      const secId = reqUrl.searchParams.get('section_id');
      if (secId === 'pickup-availability') {
        return sendHtml(res, 200, '<pickup-availability></pickup-availability>');
      }
      const vid = pathname.split('/')[2];
      const found = variantById.get(vid);
      if (found) {
        res.writeHead(302, { Location: `/products/${found.product.handle}?variant=${vid}` });
        return res.end();
      }
    }

    // 4. Product JSON (.js) and Product Pages
    if (pathname.startsWith('/products/')) {
      const slug = pathname.slice('/products/'.length).replace(/\/$/, '');
      if (slug.endsWith('.js')) {
        const handle = slug.slice(0, -3);
        const prod = productByHandle.get(handle);
        if (!prod) return sendJson(res, 404, { status: 404, message: 'Product not found' });
        return sendJson(res, 200, buildProductJs(prod));
      }
      const file = path.join(ROOT, 'products', `${slug}.html`);
      if (fs.existsSync(file)) {
        let html = fs.readFileSync(file, 'utf8');
        const secId = reqUrl.searchParams.get('section_id');
        if (secId) {
          const sec = extractSection(html, secId);
          if (sec) return sendHtml(res, 200, sec);
        }
        return sendHtml(res, 200, html);
      }
    }

    // 5. Collections (exact pages + dynamic sort/filter)
    if (pathname === '/collections' || pathname === '/collections/') {
      return sendHtml(res, 200, readTextSafe('collections/index.html'));
    }

    if (pathname.startsWith('/collections/')) {
      const handle = pathname.slice('/collections/'.length).replace(/\/$/, '');
      const colDir = path.join(ROOT, 'collections', handle);
      const p1Path = path.join(colDir, 'page-1.html');
      if (fs.existsSync(p1Path)) {
        const hasFiltersOrSort =
          reqUrl.searchParams.has('sort_by') ||
          Array.from(reqUrl.searchParams.keys()).some((k) => k.startsWith('filter.'));
        const page = Math.max(1, parseInt(reqUrl.searchParams.get('page') || '1', 10) || 1);
        const secId = reqUrl.searchParams.get('section_id');

        if (!hasFiltersOrSort) {
          const pgPath = path.join(colDir, `page-${page}.html`);
          let html = fs.readFileSync(fs.existsSync(pgPath) ? pgPath : p1Path, 'utf8');
          if (secId) {
            const sec = extractSection(html, secId);
            if (sec) return sendHtml(res, 200, sec);
          }
          return sendHtml(res, 200, html);
        }

        // Dynamic filter/sort using exact collection handles & mirrored product-card HTML
        let html = fs.readFileSync(p1Path, 'utf8');
        const baseHandles =
          collectionProducts[handle] ||
          (handle === 'all' ? productsData.map((p) => p.handle) : []);
        const filtered = filterAndSortProducts(baseHandles, reqUrl);
        const pageSize = handle === 'all' ? 24 : 20;
        const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
        const safePage = Math.min(page, totalPages);
        const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
        const sectionId = secId || 'template--28692630470967__main';
        const cardsHtml = slice.map((p) => getProductCardHtml(p.handle, sectionId)).join('');

        html = html.replace(/<product-list[^>]*>[\s\S]*?<\/product-list>/, `<product-list class="product-list" role="region" aria-live="polite">${cardsHtml}</product-list>`);
        html = html.replace(/<p class="text-center">\d+ products<\/p>/, `<p class="text-center">${filtered.length} products</p>`);
        const pagNav = buildPaginationNav(`/collections/${handle}`, reqUrl.searchParams, safePage, totalPages);
        if (/<nav class="collection__pagination pagination"[\s\S]*?<\/nav>/.test(html)) {
          html = html.replace(/<nav class="collection__pagination pagination"[\s\S]*?<\/nav>/, pagNav);
        }

        if (secId) {
          const sec = extractSection(html, secId);
          if (sec) return sendHtml(res, 200, sec);
        }
        return sendHtml(res, 200, html);
      }
    }

    // 6. Search page
    if (pathname === '/search' || pathname === '/search/') {
      const q = (reqUrl.searchParams.get('q') || '').trim();
      const secId = reqUrl.searchParams.get('section_id');
      if (!q) {
        let html = readTextSafe('search/index.html');
        if (secId) {
          const sec = extractSection(html, secId);
          if (sec) return sendHtml(res, 200, sec);
        }
        return sendHtml(res, 200, html);
      }

      const matches = searchProducts(q);
      const filtered = filterAndSortProducts(matches.map((p) => p.handle), reqUrl);
      const page = Math.max(1, parseInt(reqUrl.searchParams.get('page') || '1', 10) || 1);
      const pageSize = 24;
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      const safePage = Math.min(page, totalPages);
      const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
      const sectionId = secId || 'template--28692631191863__main';
      const cardsHtml = slice.map((p) => getProductCardHtml(p.handle, sectionId)).join('');

      let html = tplSearchResults || readTextSafe('search/index.html');
      html = html.replace(/<h1 class="h2 text-center">.*?<\/h1>/, `<h1 class="h2 text-center">${filtered.length} results for &quot;${escapeHtml(q)}&quot;</h1>`);
      html = html.replace(/(<input type="search" name="q" value=")[^"]*(")/, `$1${escapeHtml(q)}$2`);
      html = html.replace(/<product-list[^>]*>[\s\S]*?<\/product-list>/, `<product-list class="product-list" role="region" aria-live="polite">${cardsHtml}</product-list>`);
      const pagNav = buildPaginationNav('/search', reqUrl.searchParams, safePage, totalPages);
      if (/<nav class="collection__pagination pagination"[\s\S]*?<\/nav>/.test(html)) {
        html = html.replace(/<nav class="collection__pagination pagination"[\s\S]*?<\/nav>/, pagNav);
      }
      if (secId) {
        const sec = extractSection(html, secId);
        if (sec) return sendHtml(res, 200, sec);
      }
      return sendHtml(res, 200, html);
    }

    // 7. Standard pages, policies, blogs, cart, account, root
    if (pathname === '/' || pathname === '') {
      return sendHtml(res, 200, readTextSafe('index.html'));
    }
    if (pathname === '/cart' || pathname === '/cart/') {
      const cart = getOrCreateCart(req, res);
      return sendHtml(res, 200, renderCartPageHtml(buildCartState(cart)));
    }
    if (pathname === '/account' || pathname.startsWith('/account/')) {
      return sendHtml(res, 200, readTextSafe('account/index.html'));
    }
    for (const prefix of ['pages', 'policies', 'blogs']) {
      if (pathname.startsWith(`/${prefix}/`)) {
        const slug = pathname.slice(prefix.length + 2).replace(/\/$/, '');
        const file = path.join(ROOT, prefix, `${slug}.html`);
        if (fs.existsSync(file)) {
          return sendHtml(res, 200, fs.readFileSync(file, 'utf8'));
        }
      }
    }

    // Fallback 404
    const notFound = readTextSafe('404.html', '<h1>404 Not Found</h1>');
    return sendHtml(res, 404, notFound);
  } catch (err) {
    console.error('Server error:', err);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal server error');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Carlington mirror running at http://127.0.0.1:${PORT}/`);
});

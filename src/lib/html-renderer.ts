import fs from 'fs';
import path from 'path';
import { CONTENT_DIR, getCatalog, localImagePath } from './catalog';
import { amountToPaise } from './shopify/mappers';
import type { CartState, CatalogCollection, CatalogProduct } from './shopify/types';

export function readContentFile(relPath: string): string | null {
  const full = path.join(CONTENT_DIR, relPath);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  return fs.readFileSync(full, 'utf8');
}

export function escapeHtml(s: string | null | undefined): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatINR(paise: number): string {
  const num = Number(paise || 0) / 100;
  return '₹ ' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function extractMetadataFromHtml(html: string): { title: string; description: string } {
  const tMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const dMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']\s*\/?>/i);
  const decode = (s: string) =>
    s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
  return {
    title: tMatch ? decode(tMatch[1]) : 'CARLINGTON® Official Store',
    description: dMatch ? decode(dMatch[1]) : 'CARLINGTON® Official Store | Watches for Men, Women & Kids',
  };
}

export function extractPageTypeFromHtml(html: string): string {
  const m = html.match(/pageType:\s*["']([^"']+)["']/);
  return m ? m[1] : 'index';
}

export function extractBodyHtml(fullHtml: string): string {
  const bodyStart = fullHtml.indexOf('<body');
  if (bodyStart === -1) return fullHtml;
  const tagClose = fullHtml.indexOf('>', bodyStart);
  const bodyEnd = fullHtml.lastIndexOf('</body>');
  if (tagClose === -1 || bodyEnd === -1) return fullHtml;

  const pageType = extractPageTypeFromHtml(fullHtml);
  const headSection = fullHtml.slice(0, bodyStart);
  const ldScripts = (headSection.match(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) || []).join('\n');
  const hulkScripts = (
    headSection.match(
      /<script[^>]*>[\s\S]*?(?:hulkFormBuilder|formbuilder_customer|form-builder-script\.js)[\s\S]*?<\/script>|<script[^>]*src=["'][^"']*form-builder-script\.js[^"']*["'][^>]*><\/script>/gi
    ) || []
  ).join('\n');
  const pageTypeScript = `<script>if(window.themeVariables&&window.themeVariables.settings){window.themeVariables.settings.pageType=${JSON.stringify(pageType)};}</script>`;

  return `${pageTypeScript}\n${ldScripts}\n${hulkScripts}\n${fullHtml.slice(tagClose + 1, bodyEnd)}`;
}

export function renderCartDrawerSection(cartState: CartState): string {
  if (!cartState.items.length) {
    return (
      readContentFile('templates/cart-drawer-empty.html') ||
      '<div id="shopify-section-sections--28692627554615__cart-drawer"></div>'
    );
  }

  let tpl = readContentFile('templates/cart-drawer-filled.html') || '';
  const linesHtml = cartState.items
    .map((item) => {
      const imgTag = item.image
        ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.product_title)}" width="160" height="240" loading="lazy" class="line-item__media rounded-xs">`
        : '';
      const vHtml = item.variant_title ? `<p class="text-sm text-subdued">${escapeHtml(item.variant_title)}</p>` : '';
      return `<line-item class="line-item"><div class="line-item__media-wrapper"><a href="${escapeHtml(item.url)}" class="cd-line-image-link" tabindex="-1" aria-hidden="true">${imgTag}</a><pill-loader class="pill-loader"></pill-loader>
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

  tpl = tpl.replace(/<cart-count class="count-bubble count-bubble--md">\d+<\/cart-count>/, `<cart-count class="count-bubble count-bubble--md">${cartState.item_count}</cart-count>`);

  tpl = tpl.replace(
    /(<div class="cart-drawer__line-items cd-panel cd-lines">\s*<span class="cd-busy-bar" aria-hidden="true"><\/span>)[\s\S]*?(<\/div><cart-related-products)/,
    `$1${linesHtml}\n</div><cart-related-products`
  );

  const priceDiscount = Math.max(0, cartState.mrp_total_price - cartState.original_total_price);
  const couponDiscount = Math.max(0, cartState.total_discount);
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
                  ${couponDiscount > 0 ? `<div class="cd-summary__row"><span>Coupon discount</span><span class="cd-summary__minus">-${formatINR(couponDiscount)}</span></div>` : ''}
                  <div class="cd-summary__row"><span>Shipping</span><span>Free</span></div>
                  ${totalSavings > 0 ? `<div class="cd-summary__row cd-summary__row--savings"><span>Total savings</span><span>-${formatINR(totalSavings)}</span></div>` : ''}
                  <div class="cd-summary__row cd-summary__row--total"><span>Grand total</span><span>${formatINR(cartState.total_price)}</span></div>
                  <p class="cd-summary__tax">Inclusive of all taxes</p>
                </div>
              </details>${totalSavings > 0 ? `<p class="cd-saved">🎉 You saved ${formatINR(totalSavings)} on this order</p>` : ''}</div>`;

  tpl = tpl.replace(/<div class="cd-panel" data-cd-refresh="summary">[\s\S]*?<\/details>(?:<p class="cd-saved">[\s\S]*?<\/p>)?<\/div>/, summaryHtml);
  tpl = tpl.replace(/<span class="cd-footer__amount">.*?<\/span>/, `<span class="cd-footer__amount">${formatINR(cartState.total_price)}</span>`);

  const checkoutTarget = cartState.checkoutUrl && cartState.checkoutUrl !== '/cart' ? cartState.checkoutUrl : '/cart';
  tpl = tpl.replace(
    /class="button disabled" disabled onclick="onCheckoutClick\(this\)"/,
    `class="button" onclick="window.location.href=${JSON.stringify(checkoutTarget).replace(/"/g, '&quot;')}"`
  );

  return tpl;
}

export function injectCartStateIntoHtml(html: string, cartState: CartState): string {
  if (!cartState.items.length) return html;
  const drawerHtml = renderCartDrawerSection(cartState);
  let out = html.replace(
    /<div id="shopify-section-sections--28692627554615__cart-drawer"[\s\S]*?<\/cart-drawer>\s*<\/div>/,
    drawerHtml
  );
  out = out.replace(/<cart-count class="header__cart-count[^"]*">\d+<\/cart-count>/g, `<cart-count class="header__cart-count count-bubble count-bubble--sm">${cartState.item_count}</cart-count>`);
  return out;
}

export function renderCartPageHtml(cartState: CartState): string {
  const baseHtml = readContentFile('cart/index.html') || '';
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

  const hasLiveCheckout = Boolean(cartState.checkoutUrl && cartState.checkoutUrl.startsWith('http'));
  const checkoutAttr = hasLiveCheckout
    ? `onclick="window.location.href=${JSON.stringify(cartState.checkoutUrl).replace(/"/g, '&quot;')}"`
    : `onclick="alert('Add your Shopify Storefront API key in .env.local to redirect straight to live Shopify checkout.')"`;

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
              <button type="button" class="button button--xl w-full" ${checkoutAttr}>Checkout</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div></section>`;

  const withCart = baseHtml.replace(
    /<section id="shopify-section-template--28692630438199__main"[\s\S]*?<\/section>/,
    mainSection
  );
  return injectCartStateIntoHtml(withCart, cartState);
}

export function renderProductCardHtml(p: CatalogProduct, sectionId = 'template--28692630470967__main'): string {
  const { productCards } = getCatalog();
  const cached = productCards[p.handle];
  if (cached) {
    return cached.replace(/name="section-id"\s+value="[^"]*"/, `name="section-id" value="${escapeHtml(sectionId)}"`);
  }

  const v = p.variants?.[0];
  const price = v ? amountToPaise(v.price) : 0;
  const compare = v?.compare_at_price ? amountToPaise(v.compare_at_price) : 0;
  const save = compare > price ? compare - price : 0;
  const imgSrc = localImagePath(p.images?.[0]?.src || '');
  const img2Src = localImagePath(p.images?.[1]?.src || '');
  const badgeSale = save > 0 ? `<on-sale-badge discount-mode="saving" class="badge badge--on-sale">Save ${formatINR(save)}</on-sale-badge>` : '';
  const img2 = img2Src ? `<img src="${escapeHtml(img2Src)}" alt="${escapeHtml(p.title)}" loading="lazy" class="product-card__image product-card__image--secondary object-fill">` : '';
  const compareHtml = compare > price ? `<compare-at-price class="text-subdued line-through"><span class="sr-only">Regular price</span>${formatINR(compare)}</compare-at-price>` : '';

  return `<product-card handle="${escapeHtml(p.handle)}" class="product-card product-card--blends bg-custom text-custom" style="--background: 255 255 255; --text-color: 26 26 26;">
    <div class="product-card__badge-list">${badgeSale}</div>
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
        <form method="post" action="/cart/add" id="product_form_${escapeHtml(String(p.id))}" accept-charset="UTF-8" class="shopify-product-form" enctype="multipart/form-data" is="product-form">
          <input type="hidden" name="form_type" value="product" /><input type="hidden" name="utf8" value="✓" /><input type="hidden" name="id" value="${escapeHtml(String(v?.id || ''))}">
          <div class="pointer-coarse:hidden" style="display: block;"><button type="submit" class="button" is="custom-button">Add To Cart</button></div>
          <input type="hidden" name="product-id" value="${escapeHtml(String(p.id))}" /><input type="hidden" name="section-id" value="${escapeHtml(sectionId)}" />
        </form>
      </div>
    </div>
  </product-card>`;
}

export function buildPaginationNav(basePath: string, params: URLSearchParams, page: number, totalPages: number): string {
  if (totalPages <= 1) return '';
  const mkHref = (pg: number) => {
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

export function extractSectionFromHtml(html: string, sectionId: string): string | null {
  const marker = `id="shopify-section-${sectionId}"`;
  const start = html.indexOf(marker);
  if (start === -1) return null;
  const tagStart = html.lastIndexOf('<', start);
  const tagNameMatch = html.slice(tagStart + 1, tagStart + 15).match(/^([a-zA-Z0-9-]+)/);
  const tagName = tagNameMatch ? tagNameMatch[1] : 'section';
  const closeTag = `</${tagName}>`;

  let depth = 0;
  const openRx = new RegExp(`<${tagName}\\b|</${tagName}>`, 'g');
  openRx.lastIndex = tagStart;
  let m: RegExpExecArray | null;
  while ((m = openRx.exec(html)) !== null) {
    if (m[0].startsWith('</')) {
      depth--;
      if (depth === 0) return html.slice(tagStart, m.index + closeTag.length);
    } else {
      depth++;
    }
  }
  return html.slice(tagStart);
}

export function renderSearchSuggestHtml(query: string, sectionId: string, products: CatalogProduct[], collections: CatalogCollection[] = []): string {
  const itemsHtml = products
    .slice(0, 10)
    .map((p) => {
      const v = p.variants?.[0];
      const price = v ? amountToPaise(v.price) : 0;
      const compare = v?.compare_at_price ? amountToPaise(v.compare_at_price) : 0;
      const img = localImagePath(p.images?.[0]?.src || '');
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

  const colsTab = collections.length
    ? `<div class="predictive-search__tab-item" slot="title"><button type="button" class="h5">Collections</button></div>
       <div class="predictive-search__tab-content v-stack gap-3" slot="content">
         ${collections
           .slice(0, 6)
           .map((c) => `<a href="/collections/${escapeHtml(c.handle)}" class="bold"><span class="reversed-link">${escapeHtml(c.title)}</span></a>`)
           .join('')}
       </div>`
    : '';

  const resultsSlot = `<div slot="results"><span class="sr-only" role="status">${products.length} results for &quot;${escapeHtml(query)}&quot;</span>
    ${
      products.length || collections.length
        ? `<x-tabs class="predictive-search__tabs">
            <template><style>[role="tablist"]::-webkit-scrollbar{display:none;}:host{--predictive-search-column-width:0px;}</style><slot role="tablist" part="tab-list" name="title"></slot><slot part="tab-panels" name="content"></slot></template>
            <div class="predictive-search__tab-item" slot="title"><button type="button" class="h5">Products</button></div>
            <div class="predictive-search__tab-content v-stack gap-4 sm:gap-6" slot="content">${itemsHtml}</div>
            ${colsTab}
          </x-tabs>`
        : `<p class="text-subdued text-center">No results could be found.</p>`
    }</div>`;

  let out =
    readContentFile('templates/search-suggest.html') ||
    `<div id="shopify-section-${escapeHtml(sectionId || 'sections--28692627554615__search-drawer')}"><predictive-search>${resultsSlot}</predictive-search></div>`;
  out = out.replace(/<div slot="results">[\s\S]*?<\/div>\s*(?=<div slot="loading">)/, resultsSlot + '\n\n      ');
  return out;
}

export function renderRecommendationsHtml(
  products: CatalogProduct[],
  sectionId = 'template--28692631093559__related-products'
): string {
  const cardsHtml = products.map((p) => renderProductCardHtml(p, sectionId)).join('');
  let out = readContentFile('templates/product-recommendations.html') || '';
  out = out.replace(/template--28692631093559__related-products/g, sectionId);
  out = out.replace(/<reveal-items\b(?:"[^"]*"|'[^']*'|[^>])*>/, '<div style="opacity:1">');
  out = out.replace(/<\/reveal-items>/, '</div>');
  out = out.replace(/<product-list class="product-list">[\s\S]*?<\/product-list>/, `<product-list class="product-list">${cardsHtml}</product-list>`);
  return out;
}

export function renderCdeBestsellersSection(products: CatalogProduct[]): string {
  const payload = products.slice(0, 12).map((p) => {
    const v = p.variants?.[0];
    const price = v ? amountToPaise(v.price) : 0;
    const compare = v?.compare_at_price ? amountToPaise(v.compare_at_price) : 0;
    const imgObj = p.images?.[0];
    const src = localImagePath(imgObj?.src || '');
    return {
      id: p.id,
      title: p.title,
      url: `/products/${p.handle}`,
      img: src,
      srcset: src ? `${src}?width=200 200w, ${src}?width=400 400w` : '',
      h: imgObj?.height || 400,
      alt: p.title,
      price: formatINR(price),
      compare: compare > price ? formatINR(compare) : '',
      save: compare > price ? formatINR(compare - price) : '',
      single: (p.variants || []).length <= 1,
      variant: v?.id || '',
    };
  });
  return `<div id="shopify-section-cart-drawer-bestsellers"><script type="application/json" data-cde-json>${JSON.stringify(payload)}</script></div>`;
}

export function renderDynamicProductPageHtml(product: CatalogProduct): string {
  const base = readContentFile('products/carlington-edurance-series-digital-analog-watch-9105.html') || '';
  if (!base) return '';
  const v = product.variants?.[0];
  const price = v ? amountToPaise(v.price) : 0;
  const compare = v?.compare_at_price ? amountToPaise(v.compare_at_price) : 0;
  const imgUrl = localImagePath(product.images?.[0]?.src || '');
  let html = base;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(product.title)}</title>`);
  html = html.replace(/<h1 class="product-info__title[^"]*">[\s\S]*?<\/h1>/i, `<h1 class="product-info__title h2">${escapeHtml(product.title)}</h1>`);
  if (product.body_html) {
    html = html.replace(/<div class="product-info__description[^"]*"><div class="prose">[\s\S]*?<\/div><\/div>/i, `<div class="product-info__description"><div class="prose">${product.body_html}</div></div>`);
  }
  html = html.replace(/(<sale-price class="[^"]*"><span class="sr-only">Sale price<\/span>)[\s\S]*?(<\/sale-price>)/i, `$1${formatINR(price)}$2`);
  if (compare > price) {
    html = html.replace(/(<compare-at-price class="[^"]*"><span class="sr-only">Regular price<\/span>)[\s\S]*?(<\/compare-at-price>)/i, `$1${formatINR(compare)}$2`);
  }
  html = html.replace(/name="id"\s+value="[^"]*"/g, `name="id" value="${escapeHtml(String(v?.id || ''))}"`);
  html = html.replace(/name="product-id"\s+value="[^"]*"/g, `name="product-id" value="${escapeHtml(String(product.id))}"`);
  html = html.replace(/(<product-recommendations[^>]*\bproduct=")[^"]*(")/i, `$1${escapeHtml(String(product.id))}$2`);
  if (imgUrl) {
    html = html.replace(
      /(<div class="product-gallery__media[^"]*"[^>]*>\s*<img[^>]*src=")[^"]*(")/i,
      `$1${escapeHtml(imgUrl)}$2`
    );
  }
  return html;
}

export function hydrateCollectionPageHtml(
  handle: string,
  baseHtml: string,
  products: CatalogProduct[],
  params: URLSearchParams,
  pageSize: number
): string {
  const totalCount = products.length;
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = products.slice((safePage - 1) * pageSize, safePage * pageSize);
  const secId = params.get('section_id') || 'template--28692630470967__main';
  const cardsHtml = slice.map((p) => renderProductCardHtml(p, secId)).join('');

  let html = baseHtml;
  html = html.replace(/<product-list[^>]*>[\s\S]*?<\/product-list>/, `<product-list class="product-list" role="region" aria-live="polite">${cardsHtml}</product-list>`);
  html = html.replace(/<p class="text-center">\d+ products<\/p>/, `<p class="text-center">${totalCount} products</p>`);
  const pagNav = buildPaginationNav(`/collections/${handle}`, params, safePage, totalPages);
  if (/<nav class="collection__pagination pagination"[\s\S]*?<\/nav>/.test(html)) {
    html = html.replace(/<nav class="collection__pagination pagination"[\s\S]*?<\/nav>/, pagNav);
  }
  return html;
}

export function hydrateSearchPageHtml(query: string, products: CatalogProduct[], params: URLSearchParams): string {
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const pageSize = 24;
  const totalPages = Math.max(1, Math.ceil(products.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = products.slice((safePage - 1) * pageSize, safePage * pageSize);
  const secId = params.get('section_id') || 'template--28692631191863__main';
  const cardsHtml = slice.map((p) => renderProductCardHtml(p, secId)).join('');

  let html = readContentFile('templates/search-results.html') || readContentFile('search/index.html') || '';
  html = html.replace(/<h1 class="h2 text-center">.*?<\/h1>/, `<h1 class="h2 text-center">${products.length} results for &quot;${escapeHtml(query)}&quot;</h1>`);
  html = html.replace(/(<input type="search" name="q" value=")[^"]*(")/, `$1${escapeHtml(query)}$2`);
  html = html.replace(/<product-list[^>]*>[\s\S]*?<\/product-list>/, `<product-list class="product-list" role="region" aria-live="polite">${cardsHtml}</product-list>`);
  const pagNav = buildPaginationNav('/search', params, safePage, totalPages);
  if (/<nav class="collection__pagination pagination"[\s\S]*?<\/nav>/.test(html)) {
    html = html.replace(/<nav class="collection__pagination pagination"[\s\S]*?<\/nav>/, pagNav);
  }
  return html;
}

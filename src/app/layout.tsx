import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'CARLINGTON® Official Store | Watches for Men, Women & Kids',
  description: 'CARLINGTON® Official Store | Watches for Men, Women & Kids',
  icons: {
    icon: '/cdn/shop/files/Carlington_logo1_new_black.png?v=1694769935&width=96',
    apple: '/cdn/shop/files/Carlington_logo1_new_black.png?v=1694769935&width=180',
  },
};

const INIT_SCRIPT = `
document.documentElement.classList.replace('no-js', 'js');

window.themeVariables = {
  settings: {
    showPageTransition: false,
    headingApparition: "none",
    pageType: "index",
    moneyFormat: "₹ {{amount}}",
    moneyWithCurrencyFormat: "₹{{amount}}",
    currencyCodeEnabled: false,
    cartType: "drawer",
    showDiscount: true,
    discountMode: "saving"
  },
  strings: {
    accessibilityClose: "Close",
    accessibilityNext: "Next",
    accessibilityPrevious: "Previous",
    addToCartButton: "Add to Cart",
    soldOutButton: "Sold out",
    preOrderButton: "Pre-order",
    unavailableButton: "Unavailable",
    closeGallery: "Close gallery",
    zoomGallery: "Zoom",
    errorGallery: "Image cannot be loaded",
    soldOutBadge: "Sold out",
    discountBadge: "Save @@",
    sku: "SKU:",
    searchNoResults: "No results could be found.",
    addOrderNote: "Add order note",
    editOrderNote: "Edit order note",
    shippingEstimatorNoResults: "Sorry, we do not ship to your address.",
    shippingEstimatorOneResult: "There is one shipping rate for your address:",
    shippingEstimatorMultipleResults: "There are several shipping rates for your address:",
    shippingEstimatorError: "One or more error occurred while retrieving shipping rates:"
  },
  breakpoints: {
    'sm': 'screen and (min-width: 700px)',
    'md': 'screen and (min-width: 1000px)',
    'lg': 'screen and (min-width: 1150px)',
    'xl': 'screen and (min-width: 1400px)',
    'sm-max': 'screen and (max-width: 699px)',
    'md-max': 'screen and (max-width: 999px)',
    'lg-max': 'screen and (max-width: 1149px)',
    'xl-max': 'screen and (max-width: 1399px)'
  }
};
document.documentElement.classList.add('native-share--' + (navigator.share ? 'enabled' : 'disabled'));

window.Shopify = window.Shopify || {};
window.Shopify.shop = ${JSON.stringify(process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN || 'carlington-india.myshopify.com')};
window.Shopify.locale = "en";
window.Shopify.currency = {"active":"INR","rate":"1.0"};
window.Shopify.country = "IN";
window.Shopify.theme = {"name":"Live Theme_3rd Dec 2026_v1.0","id":192667877687,"schema_name":"Impact","schema_version":"4.2.0","theme_store_id":null,"role":"main"};
window.Shopify.cdnHost = "/cdn";
window.Shopify.routes = window.Shopify.routes || {};
window.Shopify.routes.root = "/";

window.addEventListener('load', function() {
  if (window.__carlingtonWidgetLoaded) return;
  window.__carlingtonWidgetLoaded = true;
  var s = document.createElement('script');
  s.type = 'text/javascript';
  s.async = true;
  s.src = '/cdn/widgets/whatsapp-widget.js';
  document.head.appendChild(s);
});
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className="no-js" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/cdn/fonts/barlow/barlow_n7.691d1d11f150e857dcbc1c10ef03d825bc378d81.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/cdn/fonts/barlow/barlow_n5.a193a1990790eba0cc5cca569d23799830e90f07.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href="/cdn/shop/theme-inline.css" />
        <link rel="stylesheet" href="/cdn/shop/t/46/assets/theme.css?v=179298319058993324921796274812" />
        <script dangerouslySetInnerHTML={{ __html: INIT_SCRIPT }} />
        <script
          type="module"
          src="/cdn/shop/t/46/assets/vendor.min.js?v=19330323356122838161796274812"
        />
        <script
          type="module"
          src="/cdn/shop/t/46/assets/theme.js?v=152913263510756854921796279850"
        />
        <script
          type="module"
          src="/cdn/shop/t/46/assets/sections.js?v=96018216041193302311796279850"
        />
      </head>
      <body className=" " suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

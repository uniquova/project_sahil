import React from 'react';

interface StorefrontViewProps {
  bodyHtml: string;
}

export default function StorefrontView({ bodyHtml }: StorefrontViewProps) {
  return (
    <div
      id="shopify-storefront-root"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: bodyHtml }}
    />
  );
}

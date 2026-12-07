import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { verifyShopifyWebhookHmac } from '@/lib/shopify/client';
import { getShopifyConfig } from '@/lib/shopify/config';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const hmac = request.headers.get('x-shopify-hmac-sha256');
  const topic = request.headers.get('x-shopify-topic') || 'unknown';
  const { webhookSecret } = getShopifyConfig();

  if (webhookSecret && !verifyShopifyWebhookHmac(rawBody, hmac)) {
    return NextResponse.json({ error: 'Invalid webhook HMAC signature' }, { status: 401 });
  }

  revalidatePath('/');
  revalidatePath('/collections/[handle]', 'page');
  revalidatePath('/products/[handle]', 'page');

  return NextResponse.json({
    received: true,
    topic,
    verified: Boolean(webhookSecret),
  });
}

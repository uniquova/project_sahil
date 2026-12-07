import { NextRequest, NextResponse } from 'next/server';
import { getProductJsPayload } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ handle: string }> }
) {
  const { handle } = await context.params;
  const payload = await getProductJsPayload(handle);
  if (!payload) {
    return NextResponse.json({ status: 404, message: 'Product not found' }, { status: 404 });
  }
  return NextResponse.json(payload);
}

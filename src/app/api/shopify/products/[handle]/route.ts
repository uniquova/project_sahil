import { NextRequest, NextResponse } from 'next/server';
import { getProductByHandle } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ handle: string }> }
) {
  try {
    const { handle } = await context.params;
    const result = await getProductByHandle(handle);
    if (!result.product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch product' },
      { status: 500 }
    );
  }
}

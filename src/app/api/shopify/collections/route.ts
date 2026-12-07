import { NextResponse } from 'next/server';
import { listCollections } from '@/lib/storefront-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const result = await listCollections();
    return NextResponse.json({
      source: result.source,
      count: result.collections.length,
      collections: result.collections,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch collections' },
      { status: 500 }
    );
  }
}

import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { DATA_DIR } from '@/lib/catalog';
import { parseFlexibleBody } from '@/lib/http-helpers';
import { shopifyAdminFetch } from '@/lib/shopify/client';
import { isAdminConfigured } from '@/lib/shopify/config';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await parseFlexibleBody(request);
    const entry = {
      ...body,
      submittedAt: new Date().toISOString(),
    };

    if (isAdminConfigured() && body.email) {
      // Ready-to-use Shopify Admin GraphQL note/customer sync when SHOPIFY_ADMIN_ACCESS_TOKEN is provided
      const mutation = /* GraphQL */ `
        mutation WarrantyNote($input: CustomerInput!) {
          customerCreate(input: $input) {
            customer {
              id
              email
            }
            userErrors {
              field
              message
            }
          }
        }
      `;
      try {
        const result = await shopifyAdminFetch({
          query: mutation,
          variables: {
            input: {
              email: String(body.email),
              firstName: String(body.name || 'Customer'),
              note: `Warranty Registration: ${JSON.stringify(entry)}`,
              tags: ['warranty-registered'],
            },
          },
        });
        return NextResponse.json({ ok: true, mode: 'shopify-admin', result });
      } catch (e) {
        return NextResponse.json(
          { ok: false, error: e instanceof Error ? e.message : 'Admin sync failed' },
          { status: 502 }
        );
      }
    }

    const logFile = path.join(DATA_DIR, '.warranties.json');
    const existing = fs.existsSync(logFile) ? (JSON.parse(fs.readFileSync(logFile, 'utf8')) as unknown[]) : [];
    existing.push(entry);
    fs.writeFileSync(logFile, JSON.stringify(existing, null, 2), 'utf8');

    return NextResponse.json({ ok: true, mode: 'local-mirror', entry });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to process warranty submission' },
      { status: 500 }
    );
  }
}

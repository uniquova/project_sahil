import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const pin = (request.nextUrl.searchParams.get('pincode') || '').trim();
  if (!/^[1-9][0-9]{5}$/.test(pin)) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  return NextResponse.json({
    serviceable: true,
    min_days: 3,
    days: 5,
    cod: true,
    pincode: pin,
  });
}

import { NextResponse } from 'next/server';
import { triggerSweep } from '@/lib/lazy/sweep';

export async function POST() {
  const result = await triggerSweep();
  return NextResponse.json(result);
}

export async function GET() {
  const result = await triggerSweep();
  return NextResponse.json(result);
}

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Logo, Peshtoq } from '@/components/art';
import { isBrandKey } from '@/lib/theme';

export const metadata: Metadata = { robots: { index: false } };

/** Botdagi rasm manbasi: shu sahifaning 1280x720 surati apps/api/assets va public/img ga saqlanadi. */
export default async function Banner({ params }: { params: Promise<{ brand: string }> }) {
  const { brand } = await params;
  if (!isBrandKey(brand)) notFound();
  return <div className="banner" data-b={brand}><Logo brand={brand} /><Peshtoq brand={brand} /></div>;
}

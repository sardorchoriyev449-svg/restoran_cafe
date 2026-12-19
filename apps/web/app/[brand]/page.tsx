import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { Site } from '@/components/site';
import { tashkentHour } from '@/lib/format';
import { getData } from '@/lib/server';
import { FIELD, isBrandKey } from '@/lib/theme';

export const dynamic = 'force-dynamic';
interface Props { params: Promise<{ brand: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { brand } = await params;
  if (!isBrandKey(brand)) return {};
  const b = (await getData()).brands.find((x) => x.key === brand)!;
  return { title: `${b.name}: menyu va buyurtma`, description: `${b.about} ${b.address}.`, openGraph: { images: [`/img/${b.key}.jpg`] } };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { brand } = await params;
  return { themeColor: isBrandKey(brand) ? FIELD[brand] : FIELD.vohas };
}

export default async function Page({ params }: Props) {
  const { brand } = await params;
  if (!isBrandKey(brand)) notFound();
  return <Site data={await getData()} hour={tashkentHour()} />;
}

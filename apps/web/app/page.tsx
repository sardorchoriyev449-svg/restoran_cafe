import { Site } from '@/components/site';
import { tashkentHour } from '@/lib/format';
import { getData } from '@/lib/server';

export const dynamic = 'force-dynamic';

export default async function Home() {
  return <Site data={await getData()} hour={tashkentHour()} />;
}

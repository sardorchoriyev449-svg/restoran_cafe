import type { ReactNode } from 'react';
import { tel } from '@/lib/format';
import type { Brand } from '@/lib/types';

const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener">{children}</a>;

export function Facts({ brand: b }: { brand: Brand }) {
  return (
    <ul className="facts">
      <li>{b.address}</li>
      {b.hours && <li>{`Har kuni ${b.hours[0]}:00 dan ${b.hours[1]}:00 gacha`}</li>}
      {b.phone && <li><a href={`tel:${b.phone}`}>{tel(b.phone)}</a></li>}
      {b.map && <li><Out href={b.map}>Xaritada ochish</Out></li>}
      <li><Out href={`https://instagram.com/${b.instagram}`}>{`Instagram: ${b.instagram}`}</Out></li>
      {b.telegram && <li><Out href={`https://t.me/${b.telegram}`}>{`Telegram: ${b.telegram}`}</Out></li>}
    </ul>
  );
}

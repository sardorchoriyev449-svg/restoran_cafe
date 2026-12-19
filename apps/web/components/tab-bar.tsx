import type { ReactNode } from 'react';
import type { Tab } from './hooks';

const ICONS: Record<Tab, ReactNode> = {
  menyu: <path d="M7 3v6a2.500 2.500 0 0 1-5 0V3M4.500 3v18M20 21V3c-3.500 1-5 4.500-5 8.500 0 1.500.8 2.500 2.300 2.500H20" transform="translate(1)" />,
  savat: <path d="M3 10h18l-1.800 9.200a1.800 1.800 0 0 1-1.800 1.500H6.600a1.800 1.800 0 0 1-1.800-1.500zM7.500 10l3-6.500M16.500 10l-3-6.500M9.500 14v3.500M14.500 14v3.500" />,
  buyurtmalar: <path d="M5 3l2.300 1.500L9.700 3 12 4.500 14.300 3l2.400 1.500L19 3v18l-2.300-1.500L14.300 21 12 19.500 9.700 21l-2.400-1.500L5 21zM9 9.500h6M9 14h6" />,
  stol: <path d="M3 9h18M12 9v10M8 19.500h8M4 13v6.500M4 15.500h3.500v4M20 13v6.500M20 15.500h-3.500v4M9 5.500h6" />,
  profil: <path d="M12 12a4.300 4.300 0 1 0 0-8.600 4.300 4.300 0 0 0 0 8.600zM3.500 20.800c.8-4 4.200-5.800 8.500-5.800s7.700 1.800 8.500 5.800z" />,
};
const LABEL: Record<Tab, string> = { menyu: 'Menyu', savat: 'Savat', buyurtmalar: 'Buyurtmalar', stol: 'Stol', profil: 'Profil' };

export function TabBar({ tab, go, count }: { tab: Tab; go(t: Tab): void; count: number }) {
  return (
    <nav className="tabs" aria-label="Asosiy bo‘limlar"><div>
      {(Object.keys(LABEL) as Tab[]).map((t) => (
        <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => go(t)}>
          <span className="ico"><svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[t]}</svg>{t === 'savat' && count > 0 && <b key={count}>{count}</b>}</span>
          {LABEL[t]}
        </button>
      ))}
    </div></nav>
  );
}

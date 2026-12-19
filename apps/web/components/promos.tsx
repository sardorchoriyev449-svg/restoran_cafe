'use client';
import { useEffect, useRef, useState } from 'react';
import { money, prettyDate } from '@/lib/format';
import { photoOf } from '@/lib/theme';
import type { Banner, BrandKey, Item } from '@/lib/types';
import { Ornament } from './art';

export const KIND: Record<Banner['kind'], string> = { aksiya: 'Aksiya', yangi: 'Yangi', elon: 'E’lon' };

/** Aksiya va yangiliklar: barmoq bilan suriladi, tegilmasa 6 soniyada o'zi almashadi. */
export function Promos({ list, items, brand, open }: { list: Banner[]; items: Item[]; brand: BrandKey; open(id: string): void }) {
  const row = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), touched = useRef(false), many = list.length > 1;
  const show = (n: number) => { const c = row.current?.children[n] as HTMLElement | undefined; if (c) row.current!.scrollTo({ left: c.offsetLeft - row.current!.offsetLeft, behavior: 'smooth' }); };
  useEffect(() => {
    if (!many || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      const r = row.current;
      if (!r || touched.current || document.hidden) return;
      const end = r.scrollLeft + r.clientWidth >= r.scrollWidth - 8;
      r.scrollTo({ left: end ? 0 : r.scrollLeft + (r.children[1] as HTMLElement).offsetLeft - (r.children[0] as HTMLElement).offsetLeft, behavior: 'smooth' });
    }, 6000);
    return () => clearInterval(t);
  }, [many]);
  const scrolled = () => { const r = row.current!, w = (r.children[1] as HTMLElement | undefined)?.offsetLeft ?? 1; setAt(Math.round(r.scrollLeft / Math.max(1, w - (r.children[0] as HTMLElement).offsetLeft))); };
  const stop = () => { touched.current = true; };

  return (
    <section className={many ? 'promos many' : 'promos'} aria-label="Aksiya va yangiliklar" onPointerDown={stop} onFocus={stop}>
      <div className="row" ref={row} onScroll={many ? scrolled : undefined}>
        {list.map((b) => {
          const item = items.find((i) => i.id === b.item_id), src = b.photo ? `/photos/${b.photo}` : item && photoOf(item, items);
          const body = (
            <>
              <span className="t">
                <em className={b.kind}>{KIND[b.kind]}</em>
                <strong>{b.title}</strong>
                {b.note && <span>{b.note}</span>}
                <small>{item && <span>{money(item.price)}</span>}{b.until && <span>{`${prettyDate(b.until)}gacha`}</span>}</small>
              </span>
              <span className="p">{src ? <img src={src} alt="" /> : <Ornament brand={brand} />}</span>
            </>
          );
          return item ? <button type="button" key={b.id} aria-haspopup="dialog" onClick={() => open(item.id)}>{body}</button> : <div key={b.id}>{body}</div>;
        })}
      </div>
      {many && <div className="dots">{list.map((b, n) => <button key={b.id} type="button" aria-label={`${n + 1}-banner`} aria-current={n === at} onClick={() => show(n)} />)}</div>}
    </section>
  );
}

'use client';
import { useRef } from 'react';
import { money } from '@/lib/format';
import { photoOf } from '@/lib/theme';
import type { Brand, Item } from '@/lib/types';
import { Ornament } from './art';

export function SearchBox({ value, onChange }: { value: string; onChange(v: string): void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="find" role="search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500" /><path d="m16 16 4.500 4.500" /></svg>
      <input ref={input} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} maxLength={60} aria-label="Taom qidirish" placeholder="Taom qidirish"
        value={value} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') onChange(''); }} />
      {value && <button type="button" aria-label="Qidiruvni tozalash" onClick={() => { onChange(''); input.current?.focus(); }}>×</button>}
    </div>
  );
}

/** Shu taom boshqa kafeda ham bo'lsa: bosilganda o'sha kafe va taom ochiladi. */
export function Elsewhere({ list, all, brands, open }: { list: Item[]; all: Item[]; brands: Brand[]; open(i: Item): void }) {
  if (!list.length) return null;
  return (
    <section className="else">
      <h2 className="sec">Boshqa kafelarda</h2>
      <ul>{list.slice(0, 8).map((i) => {
        const src = photoOf(i, all.filter((x) => x.brand === i.brand));
        return <li key={i.id}><button type="button" onClick={() => open(i)}>{src ? <img src={src} alt="" loading="lazy" /> : <Ornament brand={i.brand} />}<span><b>{i.name}</b><small>{brands.find((b) => b.key === i.brand)!.name}</small></span><em>{money(i.price)}</em></button></li>;
      })}</ul>
    </section>
  );
}

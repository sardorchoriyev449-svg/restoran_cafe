'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { store } from '@/lib/client';
import type { Brand, BrandKey } from '@/lib/types';
import { Logo } from '../art';

export type Fail = (e: unknown) => void;

/** Birinchi bosishda so'raydi, ikkinchisida bajaradi. */
export function Sure({ children, ask, onYes }: { children: ReactNode; ask: string; onYes(): void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return <button type="button" className={armed ? 'btn bad armed' : 'btn bad'} onClick={() => { if (armed) onYes(); setArmed(!armed); }}>{armed ? ask : children}</button>;
}

export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange(v: boolean): void }) {
  return <button type="button" className="sw" role="switch" aria-checked={on} onClick={() => onChange(!on)}><i />{label}</button>;
}

export function CafePick({ brands, value, onPick }: { brands: Brand[]; value: BrandKey; onPick(k: BrandKey): void }) {
  return (
    <div className="pick" role="group" aria-label="Kafe">
      {brands.map((b) => <button key={b.key} data-b={b.key} aria-pressed={b.key === value} onClick={() => onPick(b.key)}><Logo brand={b.key} plain /></button>)}
    </div>
  );
}

/** Oxirgi tanlangan kafe eslab qolinadi. */
export function useSaved<T extends string>(key: string, first: T) {
  const [v, setV] = useState<T>(first);
  useEffect(() => setV(store.get<T>(key, first)), [key, first]);
  return [v, (x: T) => { setV(x); store.set(key, x); }] as const;
}

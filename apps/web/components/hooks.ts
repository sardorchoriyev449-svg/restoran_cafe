'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { store } from '@/lib/client';
import type { Brand, BrandKey, Cart, Item } from '@/lib/types';

export const TABS = ['menyu', 'savat', 'buyurtmalar', 'stol', 'profil'] as const;
export type Tab = (typeof TABS)[number];

/** Pastki panel bo'limi. Manzilda (#savat) turadi, shuning uchun telefonning "orqaga" tugmasi ham ishlaydi. */
export function useTab() {
  const [tab, setTab] = useState<Tab>('menyu');
  useEffect(() => {
    const read = () => setTab(TABS.find((t) => '#' + t === location.hash) ?? 'menyu');
    read();
    addEventListener('popstate', read);
    addEventListener('hashchange', read);
    return () => { removeEventListener('popstate', read); removeEventListener('hashchange', read); };
  }, []);
  const go = useCallback((t: Tab) => {
    history.pushState(null, '', t === 'menyu' ? location.pathname : '#' + t);
    setTab(t);
    scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  return { tab, go };
}

/** Ochilgan taom manzilda turadi (#taom-…): "orqaga" oynani yopadi, havolani birovga yuborsa ham bo'ladi. */
export function useDish() {
  const [id, setId] = useState<string | null>(null), pushed = useRef(false);
  useEffect(() => {
    const read = () => { const m = location.hash.match(/^#taom-(\w+)$/); if (!m) pushed.current = false; setId(m?.[1] ?? null); };
    read();
    addEventListener('popstate', read);
    addEventListener('hashchange', read);
    return () => { removeEventListener('popstate', read); removeEventListener('hashchange', read); };
  }, []);
  const open = useCallback((x: string) => { history.pushState(null, '', '#taom-' + x); pushed.current = true; setId(x); }, []);
  const swap = useCallback((x: string) => { history.replaceState(null, '', '#taom-' + x); setId(x); }, []);
  const close = useCallback(() => {
    if (!location.hash.startsWith('#taom-')) return;
    if (pushed.current) history.back();
    else { history.replaceState(null, '', location.pathname); setId(null); }
  }, []);
  return { id, open, swap, close };
}

export function useCart(brand: Brand, items: Item[]) {
  const key = 'cart:' + brand.key;
  const [cart, setCart] = useState<Cart>({});
  useEffect(() => setCart(store.get<Cart>(key, {})), [key]);
  const save = (c: Cart) => { setCart(c); store.set(key, c); };
  // Tugagan yoki menyudan olingan taomlar savatda ko'rinmaydi
  const chosen = brand.open ? items.filter((i) => cart[i.id] > 0 && !i.stop) : [];
  return {
    cart, chosen,
    count: chosen.reduce((s, i) => s + cart[i.id], 0),
    total: chosen.reduce((s, i) => s + i.price * cart[i.id], 0),
    clear: () => save({}),
    change(id: string, by: number) {
      const { [id]: n = 0, ...rest } = cart, m = Math.min(50, n + by);
      save(m > 0 ? { ...cart, [id]: m } : rest);
    },
  };
}

const HALF_TURN = 500; // nishon aylanishining yarmi, globals.css dagi .coin bilan bir xil

/** Kafe almashganda nishon bir marta aylanadi, logotip orqa tomoni ko'ringan paytda o'zgaradi. */
export function useSpin(brand: BrandKey) {
  const [face, setFace] = useState(brand), [turns, setTurns] = useState(0), last = useRef(brand);
  useEffect(() => {
    if (last.current === brand) return;
    last.current = brand;
    setTurns((t) => t + 1);
    const t = setTimeout(() => setFace(brand), HALF_TURN);
    return () => clearTimeout(t);
  }, [brand]);
  return { face, turns };
}

/** Shu qurilmadan berilgan buyurtmalar kalitlari. */
export const myTokens = {
  all: () => store.get<string[]>('orders', []),
  add: (t: string) => store.set('orders', [t, ...myTokens.all()].slice(0, 20)),
};

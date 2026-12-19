'use client';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { isWorking, tashkentHour } from '@/lib/format';
import { search } from '@/lib/search';
import { brandOf } from '@/lib/theme';
import type { BrandKey, Item, Placed, SiteData } from '@/lib/types';
import { Lines, Logo, Medal, Ornament, Peshtoq } from './art';
import { NeedAuth } from './auth';
import { BookingForm } from './booking-form';
import { CartView } from './cart-view';
import { DishDialog } from './dish-dialog';
import { Facts } from './facts';
import { myTokens, useCart, useDish, useSpin, useTab, type Tab } from './hooks';
import { ALL, Categories, Dishes } from './menu-view';
import { OrdersView } from './orders-view';
import { ProfileView } from './profile-view';
import { Promos } from './promos';
import { Elsewhere, SearchBox } from './search';
import { TabBar } from './tab-bar';
import { useTelegram } from './telegram';

const TITLE: Record<Tab, string> = { menyu: 'Menyu', savat: 'Savat', buyurtmalar: 'Buyurtmalar', stol: 'Stol band qilish', profil: 'Profil' };

const STALE = 3 * 60_000;

/** Menyu sahifa bilan keladi. Xatodan keyin yoki sahifaga uzoq vaqtdan so'ng qaytilganda yangisi olinadi, yozilganlar joyida qoladi. */
function useFresh(first: { data: SiteData; hour: number }) {
  const [now, setNow] = useState(first);
  const refresh = useCallback(() => api<SiteData>('/api/data').then((data) => setNow({ data, hour: tashkentHour() }), () => {}), []);
  useEffect(() => {
    let at = Date.now();
    const seen = () => { if (document.visibilityState === 'visible' && Date.now() - at > STALE) { at = Date.now(); void refresh(); } };
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, [refresh]);
  return { ...now, refresh };
}

export function Site(first: { data: SiteData; hour: number }) {
  const { data, hour, refresh } = useFresh(first);
  const tg = useTelegram(), key = brandOf(usePathname());
  const b = data.brands.find((x) => x.key === key)!;
  const items = useMemo(() => data.items.filter((i) => i.brand === key), [data.items, key]);
  const cats = [...new Set(items.map((i) => i.cat))];
  const banners = data.banners.filter((x) => !x.brand || x.brand === key);
  const { tab, go } = useTab();
  const { cart, chosen, count, total, change, clear } = useCart(b, items);
  const dish = useDish(), shown = items.find((i) => i.id === dish.id);
  const { face, turns } = useSpin(key);
  const [picked, setCat] = useState(ALL), cat = cats.includes(picked) ? picked : ALL;
  const [fresh, setFresh] = useState<string | null>(null);
  const [query, setQuery] = useState(''), asked = query.trim().length > 0;
  const hits = useMemo(() => search(data.items, query), [data.items, query]);
  const found = hits.filter((i) => i.brand === key), others = hits.filter((i) => i.brand !== key);
  const main = useRef<HTMLElement>(null);
  // Ro'yxat qisqarganda mijoz sahifa o'rtasida qolib ketmasin: natija boshidan ko'rinadi
  const toStart = () => requestAnimationFrame(() => { const m = main.current; if (m && m.getBoundingClientRect().top < 120) m.scrollIntoView({ block: 'start', behavior: 'instant' }); });
  const find = (q: string) => { setQuery(q); toStart(); };
  const choose = (c: string) => { setCat(c); setQuery(''); toStart(); };

  const tap = (id: string, by: number) => { change(id, by); tg?.HapticFeedback?.impactOccurred('light'); };
  // Sahifa qayta yuklanmaydi: faqat manzil, rang va mazmun almashadi
  const pick = (k: BrandKey) => {
    if (k === key) return;
    history.pushState(null, '', `/${k}${tab === 'menyu' ? '' : '#' + tab}`);
    setCat(ALL);
    scrollTo({ top: 0 });
    tg?.HapticFeedback?.impactOccurred('medium');
  };
  const openElsewhere = (i: Item) => { pick(i.brand); dish.open(i.id); };
  const placed = (p: Placed) => { myTokens.add(p.token); setFresh(p.token); go('buyurtmalar'); };
  useEffect(() => { document.title = `${b.name}: ${TITLE[tab].toLowerCase()}`; }, [b.name, tab]);

  const state = !b.open ? b.closedNote
    : !b.hours ? b.about
      : isWorking(b.hours, hour) ? `Hozir ochiq, ${b.hours[1]}:00 gacha` : `Hozir yopiq, ${b.hours[0]}:00 da ochiladi`;
  const cafes = (
    <div className="pick" role="group" aria-label="Restoranni tanlang">
      {data.brands.map((x) => <button key={x.key} aria-pressed={x.key === key} onClick={() => pick(x.key)}><Logo brand={x.key} plain /></button>)}
    </div>
  );

  return (
    <div className="page" data-b={key}>
      <Lines brand={key} />
      {tab === 'menyu' ? (
        <>
          <header className="banner-top">
            <div className="txt">
              <Medal brand={face} turns={turns} />
              <div className="swap" key={key}><h1>{b.title}</h1><p>{state}</p></div>
            </div>
            <Peshtoq brand={key} />
          </header>
          <div className="bar shop"><div className="wrap">{cafes}<SearchBox value={query} onChange={find} /><Categories key={key} cats={cats} cat={asked ? '' : cat} pick={choose} /></div></div>
        </>
      ) : (
        <>
          <header className="head"><div className="wrap"><h1>{TITLE[tab]}</h1><Logo brand={key} /></div></header>
          <Ornament brand={key} className="band" />
          {(tab === 'savat' || tab === 'stol') && <div className="bar"><div className="wrap">{cafes}</div></div>}
        </>
      )}

      <main ref={main} className="wrap swap" key={`${tab}-${key}`}>
        {tab === 'menyu' && !asked && cat === ALL && banners.length > 0 && <Promos list={banners} items={items} brand={key} open={dish.open} />}
        {tab === 'menyu' && asked && <p className="said" role="status">{found.length ? `${b.name}: ${found.length} ta taom topildi` : `${b.name} menyusida “${query.trim()}” topilmadi.`}{!hits.length && <button type="button" className="btn" onClick={() => find('')}>Hamma taomlarni ko‘rish</button>}</p>}
        {tab === 'menyu' && <Dishes brand={b} items={items} cat={cat} found={asked ? found : undefined} cart={cart} change={tap} open={dish.open} />}
        {tab === 'menyu' && asked && <Elsewhere list={others} all={data.items} brands={data.brands} open={openElsewhere} />}
        {tab === 'savat' && <CartView brand={b} hour={hour} items={items} chosen={chosen} cart={cart} total={total} change={tap}
          onPlaced={(p) => { clear(); placed(p); }} onError={refresh} toMenu={() => go('menyu')} />}
        {tab === 'buyurtmalar' && <OrdersView bot={data.bot} fresh={fresh} toMenu={() => go('menyu')} />}
        {tab === 'stol' && (
          <div className="book">
            {b.open ? <NeedAuth why="Stol band qilish uchun kiring"><BookingForm brand={b} today={data.today} onPlaced={placed} /></NeedAuth> : <div className="empty"><h2>{b.closedNote}</h2><p>Hozircha stol band qilish yopiq.</p></div>}
            <section data-b={key}><Logo brand={key} /><Facts brand={b} /></section>
          </div>
        )}
        {tab === 'profil' && <ProfileView data={data} />}
      </main>

      {tab === 'menyu' && shown && <DishDialog item={shown} items={items} brand={b} cart={cart} change={tap} onClose={dish.close} onSwap={dish.swap} />}
      <TabBar tab={tab} go={go} count={count} />
    </div>
  );
}

'use client';
import { useCallback, useEffect, useRef, useState, type SubmitEvent } from 'react';
import { api, ApiError } from '@/lib/client';
import type { AdminMenu, AdminOrder } from '@/lib/types';
import { useTelegram } from '../telegram';
import { Banners } from './banners';
import { Cafes } from './cafes';
import { MenuEditor } from './menu-editor';
import { Orders } from './orders';
import { Report } from './report';

const TABS = { orders: 'Buyurtmalar', menu: 'Menyu', banners: 'Bannerlar', cafes: 'Kafelar', report: 'Hisobot' } as const;
type Tab = keyof typeof TABS;

/** Yangi buyurtma tushganda ikki marta qisqa ovoz. */
function beep() {
  try {
    const a = new AudioContext();
    for (const t of [0, 0.25]) {
      const o = a.createOscillator(), g = a.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, a.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + t + 0.2);
      o.connect(g).connect(a.destination);
      o.start(a.currentTime + t);
      o.stop(a.currentTime + t + 0.2);
    }
    setTimeout(() => void a.close(), 1000);
  } catch { /* ovoz bloklangan */ }
}

export function Admin() {
  const tg = useTelegram();
  const [state, setState] = useState<'wait' | 'login' | 'in'>('wait');
  const [tab, setTab] = useState<Tab>('orders');
  const [menu, setMenu] = useState<AdminMenu | null>(null), [orders, setOrders] = useState<AdminOrder[]>([]);
  const [error, setError] = useState('');
  const last = useRef<number | null>(null);

  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) setState('login');
    else setError((e as Error).message);
  }, []);
  const loadMenu = useCallback(() => api<AdminMenu>('/api/admin/menu').then(setMenu, fail), [fail]);
  const loadOrders = useCallback(() => api<AdminOrder[]>('/api/admin/orders').then((l) => {
    const top = l[0]?.id ?? 0;
    if (last.current !== null && top > last.current) beep();
    last.current = top;
    setOrders(l);
    setError('');
    setState('in');
  }, fail), [fail]);

  // Birinchi ulanish: server hali tayyor bo'lmasa, o'zi qayta urinadi
  useEffect(() => {
    if (state !== 'wait') return;
    void loadOrders();
    const t = setInterval(loadOrders, 3000);
    return () => clearInterval(t);
  }, [state, loadOrders]);
  useEffect(() => {
    if (state !== 'in') return;
    const t = setInterval(loadOrders, 6000);
    return () => clearInterval(t);
  }, [state, loadOrders]);
  // Menyu bo'lim ochilganda yangilanadi; birinchi safar yuklanmasa, qayta urinadi
  const none = !menu, needs = tab !== 'orders' && tab !== 'report';
  useEffect(() => {
    if (state !== 'in' || !needs) return;
    void loadMenu();
    if (!none) return;
    const t = setInterval(loadMenu, 4000);
    return () => clearInterval(t);
  }, [state, tab, needs, none, loadMenu]);
  // Bot ichidan ochilganda admin parolsiz kiradi
  useEffect(() => {
    if (state === 'login' && tg?.initData) api('/api/admin/login', { initData: tg.initData }).then(loadOrders, () => {});
  }, [state, tg, loadOrders]);

  const fresh = orders.filter((o) => o.status === 'new').length;
  useEffect(() => { if (state === 'in') document.title = fresh ? `(${fresh}) yangi buyurtma` : 'Admin panel'; }, [fresh, state]);

  if (state === 'wait') return <div className="adm"><p className="note center" role="status">{error || 'Yuklanmoqda'}</p></div>;
  if (state === 'login') return <div className="adm"><Login onDone={loadOrders} /></div>;
  return (
    <div className="adm">
      <header className="adm-top"><div className="wrap">
        <nav aria-label="Admin bo‘limlari">
          {(Object.keys(TABS) as Tab[]).map((t) => (
            <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => { setTab(t); scrollTo({ top: 0, behavior: 'instant' }); }}>
              {TABS[t]}{t === 'orders' && fresh > 0 && <b>{fresh}</b>}
            </button>
          ))}
        </nav>
        <div className="links">
          <a href="/" target="_blank" rel="noopener">Sayt</a>
          <button onClick={() => api('/api/admin/logout', {}).then(() => { last.current = null; setState('login'); }, fail)}>Chiqish</button>
        </div>
      </div></header>
      <main className="wrap">
        {error && <p className="err" role="alert">{error}</p>}
        {needs && none && <p className="note center" role="status">Yuklanmoqda</p>}
        {tab === 'orders' && <Orders orders={orders} reload={loadOrders} fail={fail} />}
        {tab === 'menu' && menu && <MenuEditor menu={menu} reload={loadMenu} fail={fail} />}
        {tab === 'banners' && menu && <Banners menu={menu} reload={loadMenu} fail={fail} />}
        {tab === 'cafes' && menu && <Cafes brands={menu.brands} reload={loadMenu} fail={fail} />}
        {tab === 'report' && <Report fail={fail} />}
      </main>
    </div>
  );
}

function Login({ onDone }: { onDone(): void }) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password')).trim();
    setBusy(true);
    setError('');
    try { await api('/api/admin/login', { password }); onDone(); } catch (x) { setError((x as Error).message); }
    setBusy(false);
  }
  return (
    <form className="one login" onSubmit={submit}>
      <h1>Admin panel</h1>
      <label>Parol<input name="password" type="password" autoComplete="current-password" required autoFocus /></label>
      <p className="err" role="alert">{error}</p>
      <button className="btn" disabled={busy}>Kirish</button>
    </form>
  );
}

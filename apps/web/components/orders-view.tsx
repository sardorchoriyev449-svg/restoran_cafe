'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { money, prettyDate, prettyTime } from '@/lib/format';
import type { MyOrder } from '@/lib/types';
import { Logo } from './art';
import { NeedAuth, useAuth } from './auth';
import { myTokens } from './hooks';
import { useTelegram } from './telegram';

const STEPS: Record<MyOrder['kind'], MyOrder['status'][]> = { order: ['new', 'accepted', 'ready', 'done'], booking: ['new', 'accepted', 'done'] };

export function OrdersView({ bot, fresh, toMenu }: { bot: string | null; fresh: string | null; toMenu(): void }) {
  const tg = useTelegram(), { user } = useAuth();
  const [list, setList] = useState<MyOrder[] | null>(null), [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    const load = () => api<MyOrder[]>('/api/orders', { tokens: myTokens.all(), initData: tg?.initData ?? '' })
      .then((l) => { if (live) { setList(l); setError(''); } }, (e: Error) => { if (live) setError(e.message); });
    void load();
    const t = setInterval(load, 8000);
    return () => { live = false; clearInterval(t); };
  }, [tg, user]);

  if (!list) return <p className="note" role="status">{error || 'Yuklanmoqda'}</p>;
  if (!list.length) return <NeedAuth why="Buyurtmalarni ko‘rish uchun kiring"><div className="empty"><h2>Hali buyurtma yo‘q</h2><p>Buyurtma bersangiz, holatini shu yerda kuzatasiz.</p><button className="btn" onClick={toMenu}>Menyuga o‘tish</button></div></NeedAuth>;
  return (
    <div className="orders">
      {error && <p className="err" role="alert">{error}</p>}
      {list.map((o) => {
        const steps = STEPS[o.kind], at = steps.indexOf(o.status);
        return (
          <article key={o.id}>
            <header data-b={o.brand}><Logo brand={o.brand} /><span>{`№${o.id}`}</span></header>
            <div className="body">
              {o.token === fresh && o.status === 'new' && <p className="sent" role="status">{o.kind === 'order' ? 'Buyurtma yuborildi. Kafe tasdiqlashini kuting.' : 'So‘rov yuborildi. Kafe tasdiqlashini kuting.'}</p>}
              <div className="row"><b>{o.label}</b><time>{prettyTime(o.created)}</time></div>
              {o.status !== 'cancelled' && <div className="steps" aria-hidden="true">{steps.map((s, n) => <i key={s} className={n <= at ? 'on' : ''} />)}</div>}
              {o.kind === 'booking'
                ? <p>{`Stol: ${prettyDate(o.date!)}, soat ${o.time}, ${o.guests} kishi`}</p>
                : <><ul>{o.lines!.map((l, n) => <li key={n}><span>{`${l.n} × ${l.name}`}</span><span>{money(l.price * l.n)}</span></li>)}</ul>
                  {o.fee !== undefined && <div className="row"><span>Yetkazish</span><span>{o.fee ? money(o.fee) : 'Bepul'}</span></div>}
                  <div className="row"><span>{o.type === 'delivery' ? 'Yetkazib berish' : 'Olib ketish'}</span><b>{money(o.total)}</b></div></>}
              {!o.linked && bot && !['done', 'cancelled'].includes(o.status) && <a className="btn line" href={`https://t.me/${bot}?start=o_${o.token}`} target="_blank" rel="noopener">Telegramda xabar olish</a>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

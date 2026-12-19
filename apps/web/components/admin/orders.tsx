'use client';
import { useState } from 'react';
import { api } from '@/lib/client';
import { money, prettyDate, prettyTime, tel } from '@/lib/format';
import type { AdminOrder, Status } from '@/lib/types';
import { Logo } from '../art';
import { Sure, type Fail } from './parts';

const ACTION: Partial<Record<Status, string>> = { accepted: 'Qabul qilish', ready: 'Tayyor', done: 'Yakunlash' };

export function Orders({ orders, reload, fail }: { orders: AdminOrder[]; reload(): Promise<void>; fail: Fail }) {
  const [closed, setClosed] = useState(false), [busy, setBusy] = useState(0);
  const isClosed = (o: AdminOrder) => o.status === 'done' || o.status === 'cancelled';
  const list = orders.filter((o) => isClosed(o) === closed), active = orders.filter((o) => !isClosed(o)).length;
  const move = async (o: AdminOrder, to: Status) => {
    setBusy(o.id);
    await api(`/api/admin/orders/${o.id}`, { to }).then(reload, async (e) => { await reload(); fail(e); });
    setBusy(0);
  };
  return (
    <>
      <div className="chips">
        <button aria-pressed={!closed} onClick={() => setClosed(false)}>{`Faol: ${active}`}</button>
        <button aria-pressed={closed} onClick={() => setClosed(true)}>Yopilgan</button>
      </div>
      {!list.length && <p className="note center">{closed ? 'Yopilgan buyurtma yo‘q.' : 'Yangi buyurtma tushsa, shu yerda chiqadi va ovoz beradi.'}</p>}
      <div className="orders">
        {list.map((o) => {
          const d = o.data;
          return (
            <article key={o.id} className={o.status}>
              <header data-b={o.brand}><Logo brand={o.brand} /><span>{`№${o.id}`}</span></header>
              <div className="body">
                <div className="row"><b className="badge">{o.label}</b><time>{prettyTime(o.created)}</time></div>
                {o.kind === 'booking'
                  ? <p className="big">{`Stol: ${prettyDate(d.date!)}, soat ${d.time}, ${d.guests} kishi`}</p>
                  : <><ul>{d.lines!.map((l, n) => <li key={n}><span>{`${l.n} × ${l.name}`}</span><span>{money(l.price * l.n)}</span></li>)}</ul>
                    {d.fee !== undefined && <div className="row"><span>{`Yetkazish, ${d.km} km`}</span><span>{d.fee ? money(d.fee) : 'Bepul'}</span></div>}
                    <div className="row"><span>{`${d.type === 'delivery' ? 'Yetkazib berish' : 'Olib ketish'}, ${d.pay === 'card' ? 'karta' : 'naqd'}`}</span><b>{money(o.total)}</b></div></>}
                <div className="who">
                  <p>{o.name}</p><a href={`tel:${o.phone}`}>{tel(o.phone)}</a>
                  {d.address && <p>{d.address}</p>}
                  {d.geo && <p><a href={`https://www.google.com/maps?q=${d.geo.lat},${d.geo.lng}`} target="_blank" rel="noopener">Google xarita</a> <a href={`https://yandex.uz/maps/?pt=${d.geo.lng},${d.geo.lat}&z=17`} target="_blank" rel="noopener">Yandex xarita</a></p>}
                  {d.comment && <p className="say">{d.comment}</p>}
                </div>
                {o.next.length > 0 && (
                  <fieldset className="acts" disabled={busy === o.id}>
                    {o.next.filter((s) => s !== 'cancelled').map((s) => <button key={s} className="btn" onClick={() => move(o, s)}>{ACTION[s]}</button>)}
                    {o.next.includes('cancelled') && <Sure ask="Rostdan bekormi?" onYes={() => move(o, 'cancelled')}>Bekor qilish</Sure>}
                  </fieldset>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

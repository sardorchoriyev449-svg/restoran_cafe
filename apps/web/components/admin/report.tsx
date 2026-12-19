'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { money, prettyDate } from '@/lib/format';
import { BRAND_KEYS } from '@/lib/theme';
import type { Stats } from '@/lib/types';
import { Logo } from '../art';
import type { Fail } from './parts';

const PERIOD = [[1, 'Bugun'], [7, '7 kun'], [30, '30 kun']] as const;
const NAME = { vohas: 'Vohas', naqsh: 'Naqsh', gosht: 'Gosht' };

export function Report({ fail }: { fail: Fail }) {
  const [days, setDays] = useState(1), [s, setS] = useState<Stats | null>(null);
  useEffect(() => {
    let live = true;
    api<Stats>(`/api/admin/stats?days=${days}`).then((x) => { if (live) setS(x); }, fail);
    return () => { live = false; };
  }, [days, fail]);
  return (
    <>
      <div className="chips">{PERIOD.map(([n, t]) => <button key={n} aria-pressed={n === days} onClick={() => setDays(n)}>{t}</button>)}</div>
      {s && <>
        <div className="totals">
          {BRAND_KEYS.map((k) => {
            const of = (kind: string) => s.totals.find((t) => t.brand === k && t.kind === kind);
            return <section key={k} data-b={k}><Logo brand={k} /><b>{money(of('order')?.sum ?? 0)}</b><p>{`${of('order')?.n ?? 0} ta buyurtma, ${of('booking')?.n ?? 0} ta stol`}</p></section>;
          })}
        </div>
        <div className="tables">
          <section><h2>Ko‘p sotilgan taomlar</h2>
            {s.top.length ? <table><thead><tr><th>Taom</th><th>Kafe</th><th>Soni</th><th>Summa</th></tr></thead>
              <tbody>{s.top.map((t) => <tr key={t.brand + t.name}><td>{t.name}</td><td>{NAME[t.brand]}</td><td>{t.n}</td><td>{money(t.sum)}</td></tr>)}</tbody></table> : <p className="note">Bu davrda buyurtma yo‘q.</p>}
          </section>
          {days > 1 && s.daily.length > 0 && <section><h2>Kunlar bo‘yicha</h2>
            <table><thead><tr><th>Kun</th><th>Kafe</th><th>Buyurtma</th><th>Summa</th></tr></thead>
              <tbody>{s.daily.map((d) => <tr key={d.day + d.brand}><td>{prettyDate(d.day)}</td><td>{NAME[d.brand]}</td><td>{d.orders}</td><td>{money(d.sum)}</td></tr>)}</tbody></table>
          </section>}
        </div>
        <p className="note">Bekor qilingan buyurtmalar hisobga kirmaydi. Tushumga yetkazish narxi ham kiradi.</p>
      </>}
    </>
  );
}

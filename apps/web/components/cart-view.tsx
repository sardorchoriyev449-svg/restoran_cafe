'use client';
import { useEffect, useState, type SubmitEvent } from 'react';
import { api, ApiError, newAttempt } from '@/lib/client';
import { farText } from '@/lib/geo';
import { isWorking, money } from '@/lib/format';
import { photoOf } from '@/lib/theme';
import type { Brand, Cart, Geo, Item, Placed, Quote } from '@/lib/types';
import { NeedAuth, useAuth } from './auth';
import { GeoField } from './geo-field';
import { PersonFields, useMe } from './person-fields';
import { Stepper } from './stepper';
import { useTelegram } from './telegram';

interface Props {
  brand: Brand; hour: number; items: Item[]; chosen: Item[]; cart: Cart; total: number;
  change(id: string, by: number): void; onPlaced(p: Placed): void; onError(): void; toMenu(): void;
}

export function CartView(p: Props) {
  if (!p.chosen.length) {
    return <div className="empty"><h2>Savat bo‘sh</h2><p>{p.brand.open ? `${p.brand.name} menyusidan taom tanlang.` : p.brand.closedNote}</p><button className="btn" onClick={p.toMenu}>Menyuga o‘tish</button></div>;
  }
  return <Checkout {...p} />;
}

function Checkout({ brand, hour, items, chosen, cart, total, change, onPlaced, onError }: Props) {
  const tg = useTelegram(), { me, set, setGeo, save } = useMe(), { user, setUser } = useAuth();
  const [want, setType] = useState<'pickup' | 'delivery'>('pickup'), type = brand.delivery ? want : 'pickup';
  const [attempt] = useState(newAttempt);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);

  const { geo } = me, [quote, setQuote] = useState<Partial<Quote> & { geo?: Geo; sum?: number }>({});
  const away = type === 'delivery', { fee, km, far, free } = quote;
  const checking = away && !!geo && quote.geo !== geo; // masofa hali tekshirilmagan
  const waiting = checking || (away && !!geo && quote.sum !== total); // yetkazish narxi eski summaga hisoblangan
  useEffect(() => {
    if (!away || !geo) return setQuote({});
    let live = true;
    api<Partial<Quote>>('/api/delivery', { brand: brand.key, geo, sum: total }).then((q) => { if (live) setQuote({ ...q, geo, sum: total }); }, () => { if (live) setQuote({ geo, sum: total }); });
    return () => { live = false; };
  }, [away, geo, brand, total]);

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    setBusy(true);
    try {
      const placed = await api<Placed>('/api/order', {
        ...body, attempt, seen: { sum: total, ...(away && fee !== undefined && { fee }) }, brand: brand.key, initData: tg?.initData ?? '', ...(type === 'delivery' && { geo: me.geo }), items: chosen.map((i) => ({ id: i.id, n: cart[i.id] })),
      });
      save();
      tg?.HapticFeedback?.notificationOccurred('success');
      onPlaced(placed);
    } catch (x) {
      // Kirish muddati tugagan: yozilganlar saqlanadi, kirish formasi ochiladi
      if (x instanceof ApiError && x.status === 401) { save(); setUser(null); } else setError((x as Error).message);
      setBusy(false);
      onError();
    }
  }

  return (
    <div className="cart">
      <ul className="lines">
        {chosen.map((i) => {
          const src = photoOf(i, items);
          return <li key={i.id}>{src ? <img src={src} alt="" /> : <span className="ph" />}<div><h2>{i.name}</h2><p>{money(i.price * cart[i.id])}</p></div><Stepper item={i} n={cart[i.id]} change={change} /></li>;
        })}
      </ul>
      <div>
      {!user && <div className="sum"><span>Jami</span><span>{money(total)}</span></div>}
      <NeedAuth why="Buyurtma berish uchun kiring">
      <form className="one" onSubmit={submit}>
        <div className="seg">
          <label><input type="radio" name="type" value="pickup" checked={type === 'pickup'} onChange={() => setType('pickup')} /><span>Olib ketish</span></label>
          {brand.delivery && <label><input type="radio" name="type" value="delivery" checked={type === 'delivery'} onChange={() => setType('delivery')} /><span>Yetkazib berish</span></label>}
        </div>
        <PersonFields me={me} set={set} />
        {type === 'delivery' && (
          <>
            <GeoField brand={brand} geo={me.geo} setGeo={setGeo} far={far && !checking ? farText(brand.name, quote as Quote) : undefined} />
            <label>{me.geo ? 'Uy, kvartira, mo‘ljal' : 'Manzil'}
              <input name="address" autoComplete="street-address" required={!me.geo} minLength={me.geo ? undefined : 5} maxLength={200} placeholder="Ko‘cha, uy, mo‘ljal" value={me.address} onChange={set('address')} />
              {fee === undefined && !far && <small>{brand.geo && brand.tariff && !geo ? 'Joyni kartadan belgilasangiz, yetkazish narxi shu yerda chiqadi.' : 'Yetkazish narxini xodim qo‘ng‘iroq qilib aytadi.'}</small>}
            </label>
          </>
        )}
        <div className="seg">
          <label><input type="radio" name="pay" value="cash" defaultChecked /><span>Naqd</span></label>
          <label><input type="radio" name="pay" value="card" /><span>Karta</span></label>
        </div>
        <label>Izoh<textarea name="comment" rows={2} maxLength={300} /></label>
        {brand.hours && !isWorking(brand.hours, hour) && <p>{`Kafe hozir yopiq. Buyurtmani ${brand.hours[0]}:00 dan keyin tasdiqlaymiz.`}</p>}
        <div className="bill">
          {fee !== undefined && !far && <>
            <p><span>Taomlar</span><span>{money(total)}</span></p>
            <p><span>{`Yetkazish, ${km} km`}</span><span>{fee ? money(fee) : 'Bepul'}</span></p>
            {!!free && fee > 0 && <small>{`Yana ${money(free - total)}lik buyurtma qilsangiz, yetkazish bepul.`}</small>}
          </>}
          <div className="sum"><span>Jami</span><span>{money(total + (far ? 0 : fee ?? 0))}</span></div>
        </div>
        <p className="err" role="alert">{error}</p>
        <button className="btn" disabled={busy || far || waiting}>{far ? 'Bu joyga yetkazib bo‘lmaydi' : 'Buyurtma berish'}</button>
      </form>
      </NeedAuth>
      </div>
    </div>
  );
}

'use client';
import { useEffect, useRef } from 'react';
import { money } from '@/lib/format';
import { photoOf } from '@/lib/theme';
import type { Brand, Cart, Item } from '@/lib/types';
import { Ornament } from './art';
import { Stepper } from './stepper';

interface Props { item: Item; items: Item[]; brand: Brand; cart: Cart; change(id: string, by: number): void; onClose(): void; onSwap(id: string): void }

/** Taom haqida to'liq ma'lumot. Admin to'ldirmagan qatorlar ko'rinmaydi. */
export function DishDialog({ item: i, items, brand, cart, change, onClose, onSwap }: Props) {
  const dialog = useRef<HTMLDialogElement>(null), src = photoOf(i, items), n = cart[i.id] ?? 0;
  const more = items.filter((x) => x.cat === i.cat && x.id !== i.id).slice(0, 6);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = ''; };
  }, []);
  useEffect(() => { dialog.current?.querySelector('.scroll')?.scrollTo(0, 0); }, [i.id]);

  const facts = [
    ['Kafe', brand.name], ['Bo‘lim', i.cat], ['Hajmi', i.weight], ['Kaloriya', i.kcal !== null && `${i.kcal} kkal`],
    ['Tayyorlanishi', i.minutes !== null && `${i.minutes} daqiqa`], ['Olish', brand.delivery ? 'Olib ketish yoki yetkazib berish' : 'Olib ketish'],
    ['Ish vaqti', brand.hours && `${brand.hours[0]}:00 dan ${brand.hours[1]}:00 gacha`],
  ].filter((f): f is [string, string] => !!f[1]);

  return (
    <dialog className="dish-full" ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} aria-label={i.name}>
      <div className="scroll">
        <div className="img">{src ? <img src={src} alt={i.name} /> : <Ornament brand={i.brand} />}</div>
        <div className="txt">
          <h2>{i.name}</h2>
          {i.descr && <p className="lead">{i.descr}</p>}
          {i.about && <><h3>Batafsil</h3><p>{i.about}</p></>}
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {!!i.sample && <p className="note">Namuna taom: rasm va narx hali tasdiqlanmagan.</p>}
          {more.length > 0 && (
            <><h3>Shu bo‘limdan</h3>
              <div className="more">{more.map((x) => {
                const pic = photoOf(x, items);
                return <button key={x.id} type="button" onClick={() => onSwap(x.id)}>{pic ? <img src={pic} alt="" loading="lazy" /> : <Ornament brand={x.brand} />}<b>{x.name}</b><span>{money(x.price)}</span></button>;
              })}</div></>
          )}
        </div>
      </div>
      <footer>
        <div><small>{n > 1 ? `${n} ta` : 'Narxi'}</small><b>{money(i.price * Math.max(1, n))}</b></div>
        {i.stop ? <span className="shut">Tugagan</span> : !brand.open ? <span className="shut">{brand.closedNote}</span>
          : n ? <Stepper item={i} n={n} change={change} /> : <button type="button" className="btn" onClick={() => change(i.id, 1)}>Savatga qo‘shish</button>}
      </footer>
      <button type="button" className="x" aria-label="Yopish" onClick={onClose}>×</button>
    </dialog>
  );
}

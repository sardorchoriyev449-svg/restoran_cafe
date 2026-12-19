'use client';
import { useState } from 'react';
import { money } from '@/lib/format';
import { photoOf } from '@/lib/theme';
import type { Brand, Cart, Item } from '@/lib/types';
import { Ornament } from './art';
import { Stepper } from './stepper';

export const ALL = 'Hammasi';

export function Categories({ cats, cat, pick }: { cats: string[]; cat: string; pick(c: string): void }) {
  return (
    <div className="cats" role="group" aria-label="Kategoriyalar">
      {[ALL, ...cats].map((c) => (
        <button key={c} aria-pressed={c === cat} onClick={(e) => { pick(c); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}>{c}</button>
      ))}
    </div>
  );
}

/** "Hammasi" da har bir kategoriya o'z nomi bilan alohida turadi. `found` berilsa, faqat qidiruvda topilganlar chiqadi. */
export function Dishes({ brand, items, cat, found, cart, change, open }: { brand: Brand; items: Item[]; cat: string; found?: Item[]; cart: Cart; change(id: string, by: number): void; open(id: string): void }) {
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const list = found ?? (cat === ALL ? items : items.filter((i) => i.cat === cat));
  const groups: [string, Item[]][] = found ? [['', found]] : [...new Set(list.map((i) => i.cat))].map((c) => [c, list.filter((i) => i.cat === c)]);
  if (!found && !list.length) return <p className="note">Menyu tez orada to‘ldiriladi.</p>;
  return (
    <>
      {!brand.open && <p className="closed" role="status"><b>{brand.closedNote}</b> {`${brand.name} hozir buyurtma olmayapti, menyuni ko‘rib turishingiz mumkin.`}</p>}
      {groups.map(([name, part]) => (
      <section key={name} className="group" aria-label={name || undefined}>
      {name && <h2 className="sec">{name}</h2>}
      <div className="grid">
        {part.map((i) => {
          const src = photoOf(i, items);
          return (
            <article className={i.stop ? 'dish off' : 'dish'} key={i.id}>
              <div className="img">{src && !broken[src] ? <img src={src} alt={i.name} loading="lazy" onError={() => setBroken((b) => ({ ...b, [src]: true }))} /> : <Ornament brand={i.brand} />}</div>
              <div className="info">
                <h3><button type="button" className="open" aria-haspopup="dialog" onClick={() => open(i.id)}>{i.name}</button></h3>
                {i.descr && <p>{i.descr}</p>}
                <div className="buy"><b>{money(i.price)}</b>
                  {i.stop ? <span>Tugagan</span> : !brand.open ? <span className="shut">Yopiq</span>
                    : cart[i.id] ? <Stepper item={i} n={cart[i.id]} change={change} />
                      : <button className="add" onClick={() => change(i.id, 1)} aria-label={`${i.name}: savatga qo‘shish`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      </section>
      ))}
      {list.some((i) => i.sample) && <p className="note">Namuna menyu: taomlar, rasmlar va narxlar hali tasdiqlanmagan.</p>}
    </>
  );
}

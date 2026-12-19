'use client';
import { useRef, useState, type SubmitEvent } from 'react';
import { api } from '@/lib/client';
import { money } from '@/lib/format';
import { photoOf } from '@/lib/theme';
import type { AdminMenu, BrandKey, Item } from '@/lib/types';
import { CafePick, Sure, Switch, useSaved, type Fail } from './parts';
import { PhotoInput, useJob, usePhoto } from './photo';

export function MenuEditor({ menu, reload, fail }: { menu: AdminMenu; reload(): Promise<void>; fail: Fail }) {
  const [brand, setBrand] = useSaved<BrandKey>('admin:kafe', 'naqsh');
  const [editing, setEditing] = useState<string | null>(null); // taom id si yoki "new"
  const items = menu.items.filter((i) => i.brand === brand), cats = [...new Set(items.map((i) => i.cat))];
  const stop = (i: Item, v: boolean) => api(`/api/admin/items/${i.id}`, { stop: v }).then(reload, fail);
  const form = (item?: Item) => <ItemForm key={item?.id ?? 'new'} item={item} all={items} brand={brand} cats={cats} reload={reload} close={() => setEditing(null)} />;
  return (
    <>
      <div className="bar-row">
        <CafePick brands={menu.brands} value={brand} onPick={(k) => { setBrand(k); setEditing(null); }} />
        <button className="btn" onClick={() => setEditing(editing === 'new' ? null : 'new')}>Taom qo‘shish</button>
      </div>
      {editing === 'new' && <div className="card">{form()}</div>}
      {cats.map((c) => (
        <section key={c}><h2>{c}</h2><ul className="rows">
          {items.filter((i) => i.cat === c).map((i) => {
            const src = photoOf(i, items);
            return (
              <li key={i.id} className={i.stop ? 'off' : ''}>
                {src ? <img src={src} alt="" loading="lazy" /> : <span className="ph" />}
                <div className="t"><b>{i.name}</b><span>{money(i.price)}{i.sample ? ' (namuna)' : ''}</span></div>
                <Switch on={!i.stop} label={i.stop ? 'Tugagan' : 'Bor'} onChange={(v) => stop(i, !v)} />
                <button className="btn alt" aria-expanded={editing === i.id} onClick={() => setEditing(editing === i.id ? null : i.id)}>{editing === i.id ? 'Yopish' : 'Tahrirlash'}</button>
                {editing === i.id && form(i)}
              </li>
            );
          })}
        </ul></section>
      ))}
    </>
  );
}

function ItemForm({ item, all, brand, cats, reload, close }: { item?: Item; all: Item[]; brand: BrandKey; cats: string[]; reload(): Promise<void>; close(): void }) {
  const { error, setError, busy, run } = useJob(reload, close), { photo, choose } = usePhoto(setError);
  const id = useRef(item?.id); // taom saqlanib, rasmi o'tmay qolsa, qayta bosilganda ikkinchi taom ochilmaydi
  const src = photo?.url ?? (item ? photoOf(item, all) : null);
  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { file, price, ...f } = Object.fromEntries(new FormData(e.currentTarget));
    void run(async () => {
      const saved = await api<Item>(id.current ? `/api/admin/items/${id.current}` : '/api/admin/items', { ...f, brand, price: Number(String(price).replace(/\D/g, '')) });
      id.current = saved.id;
      if (photo) await api(`/api/admin/items/${saved.id}/photo`, photo.blob);
    });
  };
  return (
    <form className="item" onSubmit={submit}>
      <PhotoInput src={src} choose={choose} />
      <div className="fields">
        <label>Nomi<input name="name" required minLength={2} maxLength={60} defaultValue={item?.name} /></label>
        <label>Narxi, so‘m<input name="price" required inputMode="numeric" placeholder="35000" defaultValue={item?.price} /></label>
        <label>Kategoriya<input name="cat" required minLength={2} maxLength={40} list="cats" placeholder="Tanlang yoki yangisini yozing" defaultValue={item?.cat} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></label>
        <label className="full">Qisqa tavsifi<input name="descr" maxLength={150} placeholder="Kartochkada ko‘rinadi" defaultValue={item?.descr} /></label>
        <label className="full">Batafsil<textarea name="about" rows={3} maxLength={600} placeholder="Tarkibi, qanday tayyorlanishi, allergiya haqida ogohlantirish" defaultValue={item?.about} /></label>
        <label>Hajmi<input name="weight" maxLength={30} placeholder="350 g" defaultValue={item?.weight} /></label>
        <label>Kaloriya, kkal<input name="kcal" inputMode="numeric" defaultValue={item?.kcal ?? ''} /></label>
        <label>Tayyorlanishi, daqiqa<input name="minutes" inputMode="numeric" defaultValue={item?.minutes ?? ''} /></label>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <fieldset className="acts" disabled={busy}>
        <button className="btn">{item ? 'Saqlash' : 'Qo‘shish'}</button>
        {item && <Sure ask="Rostdan o‘chirilsinmi?" onYes={() => run(() => api(`/api/admin/items/${item.id}/delete`, {}))}>O‘chirish</Sure>}
      </fieldset>
    </form>
  );
}

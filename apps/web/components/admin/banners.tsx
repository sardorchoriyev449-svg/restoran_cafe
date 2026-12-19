'use client';
import { useRef, useState, type SubmitEvent } from 'react';
import { api } from '@/lib/client';
import { money, prettyDate } from '@/lib/format';
import { photoOf } from '@/lib/theme';
import type { AdminMenu, Banner, BrandKey, Item } from '@/lib/types';
import { KIND } from '../promos';
import { CafePick, Sure, Switch, useSaved, type Fail } from './parts';
import { PhotoInput, useJob, usePhoto } from './photo';

const photo = (b: Banner, items: Item[]) => { const i = items.find((x) => x.id === b.item_id); return b.photo ? `/photos/${b.photo}` : i ? photoOf(i, items) : null; };

export function Banners({ menu, reload, fail }: { menu: AdminMenu; reload(): Promise<void>; fail: Fail }) {
  const [brand, setBrand] = useSaved<BrandKey>('admin:kafe', 'naqsh'), [editing, setEditing] = useState<number | 'new' | null>(null);
  const items = menu.items.filter((i) => i.brand === brand), list = menu.banners.filter((b) => !b.brand || b.brand === brand);
  const form = (b?: Banner) => <BannerForm key={b?.id ?? 'new'} b={b} brand={brand} items={items} reload={reload} close={() => setEditing(null)} />;
  return (
    <>
      <div className="bar-row">
        <CafePick brands={menu.brands} value={brand} onPick={(k) => { setBrand(k); setEditing(null); }} />
        <button className="btn" onClick={() => setEditing(editing === 'new' ? null : 'new')}>Banner qo‘shish</button>
      </div>
      {editing === 'new' && <div className="card">{form()}</div>}
      {!list.length && editing !== 'new' && <p className="note center">Banner yo‘q. Aksiya yoki yangi taomni shu yerdan e’lon qiling, u menyu tepasida chiqadi.</p>}
      <ul className="rows banners">
        {list.map((b) => {
          const src = photo(b, items);
          return (
            <li key={b.id} className={b.active && !b.expired ? '' : 'off'}>
              {src ? <img src={src} alt="" loading="lazy" /> : <span className="ph" />}
              <div className="t"><b>{b.title}</b><span>{[KIND[b.kind], !b.brand && 'uchala kafe', b.expired ? 'muddati tugagan' : b.until && `${prettyDate(b.until)}gacha`].filter(Boolean).join(', ')}</span></div>
              <Switch on={!!b.active} label={b.active ? 'Yoqilgan' : 'O‘chiq'} onChange={(v) => api(`/api/admin/banners/${b.id}`, { active: v }).then(reload, fail)} />
              <button className="btn alt" aria-expanded={editing === b.id} onClick={() => setEditing(editing === b.id ? null : b.id)}>{editing === b.id ? 'Yopish' : 'Tahrirlash'}</button>
              {editing === b.id && form(b)}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function BannerForm({ b, brand, items, reload, close }: { b?: Banner; brand: BrandKey; items: Item[]; reload(): Promise<void>; close(): void }) {
  const { error, setError, busy, run } = useJob(reload, close), { photo: own, choose } = usePhoto(setError);
  const [item, setItem] = useState(b?.item_id ?? ''), [title, setTitle] = useState(b?.title ?? ''), [all, setAll] = useState(b ? !b.brand : false);
  const id = useRef(b?.id); // banner saqlanib, rasmi o'tmay qolsa, qayta bosilganda ikkinchisi ochilmaydi
  const picked = items.find((i) => i.id === item);
  const src = own?.url ?? (b?.photo ? `/photos/${b.photo}` : picked ? photoOf(picked, items) : null);
  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { file, ...f } = Object.fromEntries(new FormData(e.currentTarget));
    void run(async () => {
      const saved = await api<Banner>(id.current ? `/api/admin/banners/${id.current}` : '/api/admin/banners', { ...f, brand: all && !item ? null : brand });
      id.current = saved.id;
      if (own) await api(`/api/admin/banners/${saved.id}/photo`, own.blob);
    });
  };
  return (
    <form className="item" onSubmit={submit}>
      <PhotoInput src={src} choose={choose} />
      <div className="fields">
        <label>Turi<select name="kind" defaultValue={b?.kind ?? 'aksiya'}>{(Object.keys(KIND) as Banner['kind'][]).map((k) => <option key={k} value={k}>{KIND[k]}</option>)}</select></label>
        <label>Taom (bosilganda ochiladi)
          <select name="item" value={item} onChange={(e) => { const i = items.find((x) => x.id === e.target.value); setItem(e.target.value); if (i && !title) setTitle(i.name); }}>
            <option value="">Taomsiz</option>
            {items.map((i) => <option key={i.id} value={i.id}>{`${i.name}, ${money(i.price)}`}</option>)}
          </select>
        </label>
        <label className="full">Sarlavha<input name="title" required minLength={2} maxLength={50} placeholder="Masalan, 2 ta lavashga limonad bepul" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="full">Izoh<input name="note" maxLength={90} placeholder="Shartlari yoki qisqa tavsif" defaultValue={b?.note} /></label>
        <label>Oxirgi kuni<input name="until" type="date" defaultValue={b?.until ?? ''} /><small>Keyin o‘zi yo‘qoladi. Bo‘sh bo‘lsa, muddatsiz.</small></label>
        {!item && <Switch on={all} label="Uchala kafeda ko‘rsatish" onChange={setAll} />}
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <fieldset className="acts" disabled={busy}>
        <button className="btn">{b ? 'Saqlash' : 'Joylash'}</button>
        {b && <Sure ask="Rostdan o‘chirilsinmi?" onYes={() => run(() => api(`/api/admin/banners/${b.id}/delete`, {}))}>O‘chirish</Sure>}
      </fieldset>
    </form>
  );
}

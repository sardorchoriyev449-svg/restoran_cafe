'use client';
import { useState, type SubmitEvent } from 'react';
import { api } from '@/lib/client';
import { tel } from '@/lib/format';
import { TERMIZ } from '@/lib/geo';
import type { Brand } from '@/lib/types';
import { Logo } from '../art';
import { Picker } from '../geo-field';
import { GeoMap } from '../geo-map';
import { Switch, type Fail } from './parts';

export function Cafes({ brands, reload, fail }: { brands: Brand[]; reload(): Promise<void>; fail: Fail }) {
  return <div className="cafes">{brands.map((b) => <Cafe key={b.key} b={b} reload={reload} fail={fail} />)}</div>;
}

function Cafe({ b, reload, fail }: { b: Brand; reload(): Promise<void>; fail: Fail }) {
  const [delivery, setDelivery] = useState(b.delivery), [geo, setGeo] = useState(b.geo), [map, setMap] = useState(false), [saved, setSaved] = useState(false), [error, setError] = useState('');
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    try { await api(`/api/admin/brands/${b.key}`, { ...Object.fromEntries(new FormData(e.currentTarget)), delivery, geo }); await reload(); setSaved(true); } catch (x) { setError((x as Error).message); }
  }
  return (
    <section className="card">
      <header data-b={b.key}><Logo brand={b.key} /></header>
      <Switch on={b.open} label={b.open ? 'Buyurtma qabul qilyapti' : 'Buyurtma qabul qilmayapti'} onChange={(v) => api(`/api/admin/brands/${b.key}`, { open: v }).then(reload, fail)} />
      <form onSubmit={submit} onChange={() => setSaved(false)}>
        <div className="full"><Switch on={delivery} label={delivery ? 'Yetkazib beradi' : 'Yetkazib bermaydi'} onChange={(v) => { setDelivery(v); setSaved(false); }} /></div>
        <label className="full">Telefon<input name="phone" type="tel" placeholder="90 123 45 67" defaultValue={b.phone ? tel(b.phone) : ''} /></label>
        <label>Ochilish soati<input name="from" type="number" inputMode="numeric" min={0} max={23} placeholder="9" defaultValue={b.hours?.[0]} /></label>
        <label>Yopilish soati<input name="to" type="number" inputMode="numeric" min={1} max={24} placeholder="23" defaultValue={b.hours?.[1]} /></label>
        <label className="full">Manzil<input name="address" maxLength={160} defaultValue={b.address} /></label>
        <label className="full">Xarita havolasi<input name="map" type="url" placeholder="https://maps.app.goo.gl/..." defaultValue={b.map ?? ''} /></label>
        <label className="full">Bannerdagi shior<input name="title" maxLength={80} defaultValue={b.title} /></label>
        <label className="full">Yopiq paytdagi yozuv<input name="closedNote" maxLength={80} defaultValue={b.closedNote} /></label>
        <div className="full place">
          <b>Yetkazish narxi</b>
          {geo ? <GeoMap at={geo} className="preview" /> : <p className="say">Kafe nuqtasi belgilanmagan. Belgilanmaguncha narx hisoblanmaydi, mijozga “xodim aytadi” deb yoziladi.</p>}
          <button type="button" className="btn alt" onClick={() => setMap(true)}>{geo ? 'Kafe nuqtasini o‘zgartirish' : 'Kafe nuqtasini belgilash'}</button>
        </div>
        <label>Asosiy narx, so‘m<input name="base" inputMode="numeric" placeholder="10000" defaultValue={b.tariff?.base} /></label>
        <label>Necha km gacha<input name="km" inputMode="numeric" placeholder="3" defaultValue={b.tariff?.km} /></label>
        <label>Keyingi har km, so‘m<input name="per" inputMode="numeric" placeholder="2000" defaultValue={b.tariff?.per} /></label>
        <label>Eng uzoq masofa, km<input name="max" inputMode="numeric" placeholder="15" defaultValue={b.tariff?.max} /></label>
        <label className="full">Shu summadan bepul, so‘m<input name="free" inputMode="numeric" placeholder="Bo‘sh qolsa, bepul yetkazish yo‘q" defaultValue={b.tariff?.free ?? ''} /></label>
        {error && <p className="err full" role="alert">{error}</p>}
        <button className="btn full">{saved ? 'Saqlandi' : 'Saqlash'}</button>
      </form>
      {map && <Picker start={geo ?? TERMIZ} title={b.name} onClose={() => setMap(false)} onPick={(g) => { setGeo(g); setSaved(false); setMap(false); }} />}
    </section>
  );
}

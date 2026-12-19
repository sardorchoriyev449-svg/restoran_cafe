'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { accText, failText, farText, inZone, isExact, locate, roughText, type Fix } from '@/lib/geo';
import type { Brand, Geo, Quote } from '@/lib/types';
import { GeoMap } from './geo-map';
import { useTelegram } from './telegram';

const CHECK = 'Nishon uyingizda turmasa, kartada o‘zgartiring.';

/** Yetkazish joyi: avtomatik aniqlanadi yoki kartadan tanlanadi. */
export function GeoField({ brand, geo, setGeo, far }: { brand: Brand; geo?: Geo; setGeo(g?: Geo): void; far?: string }) {
  const tg = useTelegram();
  const [busy, setBusy] = useState(false), [hint, setHint] = useState(''), [open, setOpen] = useState(false);
  const [rough, setRough] = useState<Fix>(); // taxminiy nuqta buyurtmaga yozilmaydi, faqat kartani ochishga yaraydi

  async function find(asked: boolean) {
    setBusy(true);
    setHint('');
    try {
      const f = await locate(tg);
      if (isExact(f)) {
        setRough(undefined);
        setGeo(f.at);
        setHint(`${f.acc ? `Aniqligi ${accText(f.acc)}. ` : ''}${CHECK}`);
      } else {
        setRough(f);
        if (asked) setOpen(true);
        else setHint(`Qurilmangiz joyingizni aniq topa olmadi, xatosi ${accText(f.acc)} gacha. Joyni kartadan tanlang.`);
      }
    } catch (e) { setHint(failText(e)); }
    setBusy(false);
  }
  // "Yetkazib berish" tanlanganda joylashuv o'zi so'raladi; oldin saqlangan bo'lsa, o'shasi qoladi
  useEffect(() => { if (!geo) void find(false); }, []);

  const centre = { lat: brand.zone.lat, lng: brand.zone.lng };
  const start = rough ? (inZone(rough.at, brand.zone) ? rough.at : centre) : geo && !far ? geo : centre;
  return (
    <div className="geo">
      {geo && <GeoMap at={geo} zone={brand.zone} className="preview" />}
      {far && <p className="err" role="alert">{`${far} Boshqa joyni belgilang yoki olib ketishni tanlang.`}</p>}
      <div className="two">
        <button type="button" className="btn alt" onClick={() => find(true)} disabled={busy}>{busy ? 'Aniqlanmoqda' : 'Joyimni aniqlash'}</button>
        <button type="button" className="btn alt" onClick={() => setOpen(true)}>{geo ? 'Kartada o‘zgartirish' : 'Kartadan tanlash'}</button>
      </div>
      {(hint || geo) && <p className="hint" role="status">{hint || CHECK}</p>}
      {open && <Picker start={start} hint={rough && roughText(rough)} brand={brand} onClose={() => { setOpen(false); setRough(undefined); }} onPick={(g) => { setGeo(g); setRough(undefined); setHint(''); setOpen(false); }} />}
    </div>
  );
}

/** `brand` berilsa, har surilganda masofa tekshiriladi va uzoq joyni tanlab bo'lmaydi. */
export function Picker({ start, hint = '', title = 'Yetkazish joyi', brand, onPick, onClose }: { start: Geo; hint?: string; title?: string; brand?: Brand; onPick(g: Geo): void; onClose(): void }) {
  const tg = useTelegram(), dialog = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(start), [note, setNote] = useState(hint), [far, setFar] = useState('');
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  const key = brand?.key, name = brand?.name;
  useEffect(() => {
    if (!key || !name) return;
    let live = true;
    const t = setTimeout(() => api<Partial<Quote>>('/api/delivery', { brand: key, geo: at }).then((q) => { if (live) setFar(q.far ? farText(name, q as Quote) : ''); }, () => {}), 200);
    return () => { live = false; clearTimeout(t); };
  }, [at, key, name]);
  const mine = () => { setNote('Aniqlanmoqda'); locate(tg).then((f) => {
    const exact = isExact(f);
    if (exact || !brand || inZone(f.at, brand.zone)) setAt(f.at);
    setNote(exact ? '' : roughText(f));
  }, (e) => setNote(failText(e))); };
  return (
    <dialog className="picker" ref={dialog} onClose={onClose} aria-label={title}>
      <header>{title}: kartani suring<button type="button" aria-label="Yopish" onClick={onClose}>×</button></header>
      <GeoMap at={at} zone={brand?.zone} onMove={setAt} />
      <footer className="geo">
        {note && <p className="hint" role="status">{note}</p>}
        {far && <p className="err" role="alert">{far}</p>}
        <div className="two">
          <button type="button" className="btn alt" onClick={mine}>Mening joyim</button>
          <button type="button" className="btn" disabled={!!far} onClick={() => onPick(at)}>Shu yerni tanlash</button>
        </div>
      </footer>
    </dialog>
  );
}

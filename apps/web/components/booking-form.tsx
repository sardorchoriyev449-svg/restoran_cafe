'use client';
import { useEffect, useState, type SubmitEvent } from 'react';
import { api, ApiError, newAttempt } from '@/lib/client';
import type { Brand, Placed } from '@/lib/types';
import { useAuth } from './auth';
import { PersonFields, useMe } from './person-fields';
import { useTelegram } from './telegram';

export function BookingForm({ brand, today, onPlaced }: { brand: Brand; today: string; onPlaced: (p: Placed) => void }) {
  const tg = useTelegram(), { me, set, save } = useMe(), { setUser } = useAuth();
  const [min, setMin] = useState(today), [date, setDate] = useState(today), [time, setTime] = useState('');
  const [slots, setSlots] = useState<string[] | null>(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [attempt] = useState(newAttempt);
  const plus = (days: number) => new Date(Date.parse(today) + days * 864e5).toISOString().slice(0, 10);

  useEffect(() => {
    let live = true;
    setSlots(null);
    setError('');
    api<string[]>(`/api/slots?brand=${brand.key}&date=${date}`).then((l) => {
      if (!live) return;
      // Kech bo'lib, bugunga vaqt qolmagan bo'lsa, ertadan boshlanadi
      if (!l.length && date === today) { setMin(plus(1)); setDate(plus(1)); return; }
      setSlots(l);
      setTime(l.includes('19:00') ? '19:00' : (l[0] ?? ''));
    }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [brand.key, date]);

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, body = Object.fromEntries(new FormData(form));
    setError('');
    setBusy(true);
    try {
      const placed = await api<Placed>('/api/booking', { ...body, attempt, brand: brand.key, initData: tg?.initData ?? '' });
      save();
      (form.elements.namedItem('comment') as HTMLTextAreaElement).value = '';
      tg?.HapticFeedback?.notificationOccurred('success');
      onPlaced(placed);
    } catch (x) { if (x instanceof ApiError && x.status === 401) setUser(null); setError((x as Error).message); }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <PersonFields me={me} set={set} />
      <label>Sana<input name="date" type="date" required min={min} max={plus(60)} value={date} onChange={(e) => setDate(e.target.value || min)} /></label>
      <label>Vaqt
        <select name="time" required value={time} onChange={(e) => setTime(e.target.value)}>
          {slots?.length ? slots.map((t) => <option key={t}>{t}</option>) : <option value="">{slots ? 'Vaqt qolmagan' : 'Yuklanmoqda'}</option>}
        </select>
      </label>
      <label className="full">Necha kishi<input name="guests" type="number" inputMode="numeric" required min={1} max={200} defaultValue={2} /></label>
      <label className="full">Izoh<textarea name="comment" rows={2} maxLength={300} placeholder="Masalan, tug‘ilgan kun" /></label>
      <p className="err full" role="alert">{error}</p>
      <button className="btn on-field full" disabled={busy}>So‘rov yuborish</button>
    </form>
  );
}

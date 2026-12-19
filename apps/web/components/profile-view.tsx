'use client';
import { useState, type SubmitEvent } from 'react';
import { api } from '@/lib/client';
import { tel } from '@/lib/format';
import type { Account, SiteData } from '@/lib/types';
import { Logo } from './art';
import { NeedAuth, useAuth } from './auth';
import { Facts } from './facts';
import { useMe } from './person-fields';
import { useTelegram } from './telegram';

export function ProfileView({ data }: { data: SiteData }) {
  return (
    <div className="profile">
      <NeedAuth why="Profilga kirish"><Mine /></NeedAuth>
      <div className="places">
        {data.brands.map((b) => <section key={b.key} data-b={b.key}><Logo brand={b.key} /><Facts brand={b} /></section>)}
        {data.bot && <a className="btn" href={`https://t.me/${data.bot}`} target="_blank" rel="noopener">Telegram botni ochish</a>}
      </div>
    </div>
  );
}

function Mine() {
  const tg = useTelegram(), { user, setUser, logout } = useAuth(), { me, set, save } = useMe();
  const [saved, setSaved] = useState(false), [error, setError] = useState('');
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    try {
      setUser(await api<Account>('/api/auth/name', { name: me.name, initData: tg?.initData ?? '' }));
      save();
      setSaved(true);
    } catch (x) { setError((x as Error).message); }
  }
  return (
    <form className="one" onChange={() => setSaved(false)} onSubmit={submit}>
      <label>Ismingiz<input name="name" autoComplete="name" required minLength={2} maxLength={60} value={me.name} onChange={set('name')} /></label>
      {user!.phone
        ? <label>Telefon<input value={tel(user!.phone)} readOnly /><small>Kirish uchun ishlatiladi.</small></label>
        : <label>Telefon<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="90 123 45 67" value={me.phone} onChange={set('phone')} /></label>}
      <label>Manzil<input name="address" autoComplete="street-address" maxLength={200} placeholder="Ko‘cha, uy, mo‘ljal" value={me.address} onChange={set('address')} /><small>Shu qurilmada saqlanadi va buyurtmada o‘zi to‘ladi.</small></label>
      <p className="err" role="alert">{error}</p>
      <button className="btn">{saved ? 'Saqlandi' : 'Saqlash'}</button>
      {!tg && <button type="button" className="btn line" onClick={() => logout().catch((x: Error) => setError(x.message))}>Hisobdan chiqish</button>}
    </form>
  );
}

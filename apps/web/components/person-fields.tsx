'use client';
import { useEffect, useState, type ChangeEvent } from 'react';
import { store } from '@/lib/client';
import { tel } from '@/lib/format';
import type { Geo } from '@/lib/types';
import { useAuth } from './auth';

export interface Me { name: string; phone: string; address: string; geo?: Geo }
const EMPTY: Me = { name: '', phone: '', address: '' };

/** Ism va telefon hisobdan olinadi, oxirgi buyurtmadagi ma'lumot shu qurilmada eslab qolinadi. */
export function useMe() {
  const { user } = useAuth();
  const [me, setMe] = useState<Me>(EMPTY);
  useEffect(() => {
    const saved = store.get<Me>('me', EMPTY);
    setMe((old) => ({
      name: old.name || saved.name || user?.name || '',
      phone: old.phone || saved.phone || (user?.phone ? tel(user.phone) : ''),
      address: old.address || saved.address,
      geo: old.geo ?? saved.geo,
    }));
  }, [user]);
  const set = (k: 'name' | 'phone' | 'address') => (e: ChangeEvent<HTMLInputElement>) => { const v = e.target.value; setMe((old) => ({ ...old, [k]: v })); };
  const setGeo = (geo?: Geo) => setMe((old) => ({ ...old, geo }));
  return { me, set, setGeo, save: () => store.set('me', me) };
}

export function PersonFields({ me, set }: Pick<ReturnType<typeof useMe>, 'me' | 'set'>) {
  return (
    <>
      <label>Ismingiz<input name="name" autoComplete="name" required minLength={2} maxLength={60} value={me.name} onChange={set('name')} /></label>
      <label>Telefon<input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="90 123 45 67" value={me.phone} onChange={set('phone')} /></label>
    </>
  );
}

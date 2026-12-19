'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type SubmitEvent } from 'react';
import { api, store } from '@/lib/client';
import type { Account } from '@/lib/types';
import { inTelegram, useTelegram } from './telegram';

interface Auth { user: Account | null | undefined; bot: string | null; setUser(u: Account | null): void; logout(): Promise<void> }
const Ctx = createContext<Auth>({ user: undefined, bot: null, setUser: () => {}, logout: async () => {} });
/** user: undefined hali aniqlanmagan, null kirmagan. */
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const tg = useTelegram(), [user, setUser] = useState<Account | null | undefined>(undefined), [bot, setBot] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const ask = () => api<{ user: Account | null; bot: string | null }>('/api/auth/me', { initData: tg?.initData ?? '' })
      .then((r) => { if (live) { setUser(r.user); setBot(r.bot); } }, () => { if (live) setUser((u) => u ?? null); });
    // Telegram ichida kirish formasi bir lahza chiqib ketmasligi uchun kutubxona yuklanishi kutiladi
    const t = setTimeout(ask, !tg && inTelegram() ? 4000 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [tg]);
  const logout = useCallback(async () => {
    await api('/api/auth/logout', {});
    // Umumiy telefonda keyingi odam ko'rmasligi uchun
    for (const k of ['me', 'orders']) store.del(k);
    setUser(null);
  }, []);
  return <Ctx value={{ user, bot, setUser, logout }}>{children}</Ctx>;
}

/** Ichidagi forma faqat kirgan mijozga ko'rinadi. */
export function NeedAuth({ why, children }: { why: string; children: ReactNode }) {
  const { user } = useAuth();
  if (user === undefined) return <p className="note" role="status">Yuklanmoqda</p>;
  return user ? children : <AuthForm why={why} />;
}

type Mode = 'register' | 'login' | 'reset';
const GO: Record<Mode, string> = { register: 'Ro‘yxatdan o‘tish', login: 'Kirish', reset: 'Parolni saqlash va kirish' };

export function AuthForm({ why }: { why: string }) {
  const { bot, setUser } = useAuth();
  const [mode, setMode] = useState<Mode>('register'), [phone, setPhone] = useState('');
  const [show, setShow] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  // Bu qurilmada oldin kirilgan bo'lsa, darrov "Kirish" ochiladi
  useEffect(() => { const p = store.get('phone', ''); if (p) { setPhone(p); setMode('login'); } }, []);
  const go = (m: Mode) => { setMode(m); setError(''); };

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setError('');
    setBusy(true);
    try {
      const u = await api<Account>(`/api/auth/${mode}`, body);
      if (u.phone) store.set('phone', u.phone);
      setUser(u);
    } catch (x) { setError((x as Error).message); setBusy(false); }
  }

  return (
    <form className="one auth" onSubmit={submit}>
      <h2>{mode === 'reset' ? 'Parolni tiklash' : why}</h2>
      {mode !== 'reset' ? (
        <div className="seg" role="group" aria-label="Kirish turi">
          {(['register', 'login'] as const).map((m) => <button key={m} type="button" aria-pressed={m === mode} onClick={() => go(m)}>{GO[m]}</button>)}
        </div>
      ) : bot ? (
        <div className="how">
          <p>Botni oching va «Raqamimni yuborish» tugmasini bosing. Bot 6 xonali kod beradi, uni pastga yozing.</p>
          <a className="btn line" href={`https://t.me/${bot}?start=kod`} target="_blank" rel="noopener">Botdan kod olish</a>
        </div>
      ) : <p>Hozir kod yuborib bo‘lmaydi. Kafega qo‘ng‘iroq qiling.</p>}
      {mode === 'register' && <label>Ismingiz<input name="name" autoComplete="name" required minLength={2} maxLength={60} /></label>}
      <label>Telefon<input name="phone" type="tel" inputMode="tel" autoComplete="username" required placeholder="90 123 45 67" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      {mode === 'reset' && <label>Botdagi kod<input name="code" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={7} placeholder="123456" /></label>}
      <div className="pass">
        <label>{mode === 'reset' ? 'Yangi parol' : 'Parol'}
          <input name="password" type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'login' ? undefined : 6} maxLength={100} placeholder={mode === 'login' ? undefined : 'Kamida 6 ta belgi'} />
        </label>
        <button type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Yashirish' : 'Ko‘rsatish'}</button>
      </div>
      <p className="err" role="alert">{error}</p>
      <button className="btn" disabled={busy}>{GO[mode]}</button>
      {mode === 'login' && <button type="button" className="link" onClick={() => go('reset')}>Parolni unutdingizmi?</button>}
      {mode === 'reset' && <button type="button" className="link" onClick={() => go('login')}>Orqaga</button>}
    </form>
  );
}

'use client';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { brandOf, FIELD } from '@/lib/theme';

export interface WebApp {
  initData: string;
  initDataUnsafe?: { user?: { first_name?: string; last_name?: string } };
  ready(): void;
  expand(): void;
  isVersionAtLeast?(v: string): boolean;
  LocationManager?: {
    isInited: boolean; isLocationAvailable: boolean;
    init(cb?: () => void): void;
    getLocation(cb: (l: { latitude: number; longitude: number; horizontal_accuracy?: number | null } | null) => void): void;
  };
  setHeaderColor?(c: string): void;
  HapticFeedback?: { impactOccurred(s: string): void; notificationOccurred(s: string): void };
}
declare global { interface Window { Telegram?: { WebApp?: WebApp } } }

const Ctx = createContext<WebApp | null>(null);
export const useTelegram = () => useContext(Ctx);

/** Manzildagi belgi bo'lim almashganda yo'qoladi, lekin kutubxona uni sessiyada saqlaydi: sahifa yangilansa ham Telegram taniladi. */
export const inTelegram = () => {
  if (location.hash.includes('tgWebAppData')) return true;
  try { return !!sessionStorage.getItem('__telegram__initParams')?.includes('tgWebAppData'); } catch { return false; }
};

/** Telegram kutubxonasi faqat sayt Telegram ichida ochilganda yuklanadi. */
export function TelegramProvider({ children }: { children: ReactNode }) {
  const [tg, setTg] = useState<WebApp | null>(null);
  const path = usePathname();

  useEffect(() => {
    if (!inTelegram()) return;
    const s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-web-app.js';
    s.onload = () => {
      const app = window.Telegram?.WebApp;
      if (!app) return;
      app.ready();
      app.expand();
      setTg(app);
    };
    document.head.append(s);
  }, []);

  useEffect(() => {
    if (!tg) return;
    try { tg.setHeaderColor?.(FIELD[brandOf(path)]); } catch { /* eski Telegram */ }
  }, [tg, path]);

  return <Ctx value={tg}>{children}</Ctx>;
}

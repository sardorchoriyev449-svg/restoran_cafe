'use client';
import { useState, type ChangeEvent } from 'react';

/** Telefon rasmi 5–10 MB bo'ladi: yuborishdan oldin 1200 px JPEG ga kichraytiriladi. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => { throw new Error('Bu rasmni ochib bo‘lmadi. JPG yoki PNG tanlang'); });
  const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((done, no) => c.toBlob((b) => (b ? done(b) : no(new Error('Rasm tayyorlanmadi'))), 'image/jpeg', 0.85));
}

/** Formadagi rasm: tanlanganda darrov ko'rinadi, forma saqlanganda yuboriladi. */
export function usePhoto(setError: (m: string) => void) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try { const blob = await shrink(file); setPhoto({ blob, url: URL.createObjectURL(blob) }); } catch (x) { setError((x as Error).message); }
  };
  return { photo, choose };
}

export function PhotoInput({ src, choose }: { src: string | null; choose(e: ChangeEvent<HTMLInputElement>): void }) {
  return <label className="photo">{src ? <img src={src} alt="" /> : <span>Rasm yo‘q</span>}<em>{src ? 'Rasmni almashtirish' : 'Rasm tanlash'}</em><input type="file" name="file" accept="image/*" onChange={choose} /></label>;
}

/** Saqlash yoki o'chirish: xato bo'lsa formada ko'rinadi, bo'lmasa ro'yxat yangilanib, forma yopiladi. */
export function useJob(reload: () => Promise<void>, close: () => void) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try { await job(); await reload(); close(); } catch (x) { setError((x as Error).message); setBusy(false); }
  };
  return { error, setError, busy, run };
}

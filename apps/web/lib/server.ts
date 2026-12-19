import type { SiteData } from './types';

const URL = `${process.env.API_URL || 'http://127.0.0.1:4000'}/api/data`;

/** API qayta ishga tushayotgan bo'lsa, xato o'rniga 10 soniyagacha kutiladi. */
async function load(tries = 20): Promise<Response> {
  // signal bo'lmasa React birinchi urinish xatosini eslab qolib, har safar shuni qaytaradi
  try { return await fetch(URL, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); } catch (e) {
    if (!tries) throw e;
    await new Promise((r) => setTimeout(r, 500));
    return load(tries - 1);
  }
}

/** Faqat serverda: menyu har ochilganda NestJS dan yangi olinadi. */
export async function getData(): Promise<SiteData> {
  const r = await load();
  if (!r.ok) throw new Error(`API javobi: ${r.status}`);
  return r.json();
}

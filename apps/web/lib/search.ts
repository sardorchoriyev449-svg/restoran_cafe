import type { Item } from './types';

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
  ф: 'f', х: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'k', ғ: 'g', ҳ: 'h',
};
/** Ruscha yoki so'zlashuvdagi nomi boshqacha taomlar. */
const ALIAS: Record<string, string> = { plov: 'osh', palov: 'osh', shurpa: 'shorva', hleb: 'non', chay: 'choy', napitki: 'ichimlik', rolli: 'roll' };

/** Lotin, kirill, tutuq belgisi, x/h va q/k farqi yo'qoladi: "Лағмон", "lagmon" va "lag‘mon" bir xil bo'ladi. */
const fold = (s: string) => s.toLowerCase().replace(/[а-яёўқғҳ]/g, (c) => CYR[c] ?? c).replace(/['’‘ʻʼ`´]/g, '').replace(/x/g, 'h').replace(/q/g, 'k').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (s: string) => fold(s).split(' ').filter(Boolean);

/** Bitta harf xato, ortiqcha yoki tushib qolgan bo'lsa ham mos keladi. */
function close(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}

/** Hamma so'zi mos kelgan taomlar: avval nomi, keyin bo'limi, keyin tavsifi bo'yicha. Topilmasa, imlo xatosi bilan qayta qidiradi. */
export function search(items: Item[], query: string): Item[] {
  const ask = words(query).map((w) => ALIAS[w] ?? w);
  if (!ask.length) return [];
  const pass = (rank: (w: string, i: Item) => number) => items
    .map((i) => ({ i, n: ask.reduce((s, w) => s + rank(w, i), 0) })).filter((x) => x.n < Infinity).sort((a, b) => a.n - b.n).map((x) => x.i);
  const exact = pass((w, i) => {
    const name = words(i.name);
    return name.some((x) => x.startsWith(w)) ? 0 : w.length > 3 && fold(i.name).includes(w) ? 1 : words(i.cat).some((x) => x.startsWith(w)) ? 2
      : w.length > 2 && words(`${i.descr} ${i.about}`).some((x) => x.startsWith(w)) ? 3 : Infinity;
  });
  return exact.length ? exact : pass((w, i) => (w.length > 3 && words(`${i.name} ${i.cat}`).some((x) => [-1, 0, 1].some((d) => close(w, x.slice(0, w.length + d)))) ? 0 : Infinity));
}

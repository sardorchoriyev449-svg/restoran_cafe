// Logotiplar va milliy naqshlar (SVG). Vohas: girih, Naqsh: suzani, Gosht: ikat (adras).
import type { BrandKey } from './types';

const f = (n: number) => Math.round(n * 10) / 10;
const path = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d: string, stroke: string, w: number, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const ring = (n: number, shape: string, cx: number, cy: number, off = 0) =>
  Array.from({ length: n }, (_, k) => `<g transform="translate(${cx} ${cy}) rotate(${f((k * 360) / n + off)})">${shape}</g>`).join('');

/* ───────── Logotiplar ───────── */
const S = (x: number, y: number, w: number, h: number, c: string, sw: number) => line(`M${x + w * 0.94} ${y + h * 0.19}C${x + w * 0.84} ${y + h * 0.05} ${x + w * 0.68} ${y} ${x + w * 0.5} ${y}C${x + w * 0.22} ${y} ${x + w * 0.06} ${y + h * 0.12} ${x + w * 0.06} ${y + h * 0.26}C${x + w * 0.06} ${y + h * 0.62} ${x + w} ${y + h * 0.36} ${x + w} ${y + h * 0.74}C${x + w} ${y + h * 0.9} ${x + w * 0.8} ${y + h} ${x + w * 0.52} ${y + h}C${x + w * 0.3} ${y + h} ${x + w * 0.1} ${y + h * 0.93} ${x} ${y + h * 0.78}`, c, sw);
export function logo(brand: BrandKey, acc = 'currentColor'): string {
  const c = 'currentColor';
  const t = { vohas: 'Vohas', naqsh: 'Naqsh', gosht: 'Gosht' }[brand];
  const wrap = (w: number, s: string) => `<svg class="logo" viewBox="0 0 ${w} 60" role="img" aria-label="${t}">${s}</svg>`;
  if (brand === 'vohas') return wrap(236, `${line('M4 14L21 52L38 14', c, 4)}<circle cx="66" cy="36" r="16" fill="none" stroke="${c}" stroke-width="4"/>${line('M48 8C54 19 78 19 84 8', c, 3.4)}${line('M102 14V52M132 14V52M102 33H132', c, 4)}${line('M148 52L165 14L182 52', c, 4)}${S(198, 14, 26, 38, c, 4)}`);
  if (brand === 'naqsh') {
    const g = [0, 1, 2].map((k) => `<ellipse cx="-4" cy="${9 - k * 7}" rx="2.300" ry="4.800" transform="rotate(-30 -4 ${9 - k * 7})"/><ellipse cx="4" cy="${9 - k * 7}" rx="2.300" ry="4.800" transform="rotate(30 4 ${9 - k * 7})"/>`).join('');
    return wrap(246, `${line('M4 52V12L36 52V12', c, 3)}${line('M50 52L68 12L86 52', c, 3)}<circle cx="118" cy="32" r="21" fill="none" stroke="${c}" stroke-width="3"/>${line('M122 46C130 57 138 53 146 54', c, 3)}<g transform="translate(118 32)" fill="${acc}">${g}<ellipse cy="-12" rx="2.300" ry="4.800"/></g>${line('M118 41V48', acc, 1.6)}${S(160, 12, 26, 40, c, 3)}${line('M204 12V52M238 12V52M204 32H238', c, 3)}`);
  }
  return wrap(262, `${line('M46 22C42 16 35 13 27 13C14 13 5 21 5 32C5 43 14 51 27 51C35 51 42 48 46 44V33H31', c, 6)}<ellipse cx="80" cy="32" rx="23" ry="19" fill="none" stroke="${c}" stroke-width="6"/>${path('M80 19L83 29L91 32L83 35L80 45L77 35L69 32L77 29Z', acc)}${S(116, 13, 32, 38, c, 6)}${line('M164 13V51M200 13V51M164 32H200', c, 6)}${line('M214 13H256M235 13V51', c, 6)}`);
}

/* ───────── Naqshlar ───────── */
interface Ink { field: string; acc: string; light: string }
export const INK: Record<BrandKey, Ink> = {
  vohas: { field: '#10493b', acc: '#c9a55c', light: '#f3f1e6' },
  naqsh: { field: '#8f3119', acc: '#e0a94a', light: '#fff1dc' },
  gosht: { field: '#430b08', acc: '#d9773a', light: '#f0e7c6' },
};

// Girih: sakkiz qirrali yulduz va xoch, ikki qator tasma bilan
function girih({ acc, light, field }: Ink): [number, number, string] {
  const star = '<rect x="14.64" y="14.64" width="70.72" height="70.72"/><rect x="14.64" y="14.64" width="70.72" height="70.72" transform="rotate(45 50 50)"/>';
  const flower = ring(8, path('M0-3C-4-8-4-13 0-18C4-13 4-8 0-3Z', light), 50, 50) + `<circle cx="50" cy="50" r="3" fill="${acc}"/>`;
  const corner = [[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => ring(4, path('M0 0L-5-9L0-19L5-9Z', acc), x, y)).join('');
  return [100, 100, `<g fill="none" stroke="${acc}" stroke-width="5.5">${star}</g><g fill="none" stroke="${field}" stroke-width="2.2">${star}</g>
    <circle cx="50" cy="50" r="25" fill="none" stroke="${acc}" stroke-width="1.2"/>${flower}${corner}`];
}

// Suzani: oy gullar, anor bargi va novda
function suzani({ acc, light, field }: Ink): [number, number, string] {
  const rose = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})">
    ${ring(16, line('M-7.5-36C-8-46-4-50 0-52C4-50 8-46 7.5-36', acc, 1.8), x, y)}<circle cx="${x}" cy="${y}" r="35" fill="none" stroke="${acc}" stroke-width="1.8"/>
    ${ring(8, path('M0-9C-11-17-10-27 0-33C10-27 11-17 0-9Z', light) + path('M0-14C-4-18-4-23 0-27C4-23 4-18 0-14Z', field), x, y)}
    ${ring(8, path('M0-22L-2.5-27L0-32L2.500-27Z', acc), x, y, 22.5)}<circle cx="${x}" cy="${y}" r="7.5" fill="${acc}"/><circle cx="${x}" cy="${y}" r="3.500" fill="${field}"/></g>`;
  const leaf = (x: number, y: number, a: number, c: string) => path('M0 0C5-9 15-11 24-6C18 3 8 6 0 0Z', c, `transform="translate(${x} ${y}) rotate(${a})"`);
  const stem = (a: number) => `<g transform="rotate(${a} 80 80)">${line('M80 28C88 18 72 10 80 0', acc, 1.8)}${leaf(82, 18, -18, light)}${leaf(78, 12, 198, acc)}</g>`;
  return [160, 160, rose(80, 80, 1) + [0, 90, 180, 270].map(stem).join('')
    + [[0, 0], [160, 0], [0, 160], [160, 160]].map(([x, y]) => rose(x, y, 0.56)).join('')];
}

// Ikat: ip bo'yalganda hosil bo'ladigan "abr" chetlari. Har bir ustun bitta ip tolasi
function ikat({ acc, light, field }: Ink): [number, number, string] {
  const W = 120, H = 180, step = 3;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) % 1000) / 1000;
  let out = '';
  for (let x = 0; x < W; x += step) {
    const d = Math.abs(x + step / 2 - W / 2) / (W / 2); // 0 markaz, 1 chet
    const bar = (cy: number, h: number, c: string) => { const j = (rnd() - 0.5) * 11; return h > 1 ? `<rect x="${x}" y="${f(cy - h + j)}" width="${step + 0.15}" height="${f(h * 2 + (rnd() - 0.5) * 7)}" fill="${c}"/>` : ''; };
    out += bar(H / 2, (1 - d) * 82, light) + bar(H / 2, (0.8 - d) * 78, acc) + bar(H / 2, (0.54 - d) * 78, field) + bar(H / 2, (0.3 - d) * 80, light) + bar(H / 2, (0.14 - d) * 90, acc);
    for (const cy of [0, H]) out += bar(cy, (d - 0.42) * 52, acc) + bar(cy, (d - 0.66) * 60, light);
  }
  return [W, H, out];
}

// Orqa fon uchun faqat chiziqlar. Vohas: girih to'ri, Naqsh: islimiy gul va novda, Gosht: qo'chqor shoxi
const GOLD = '#dcb970', CLAY = '#b2452a', WINE = '#5e120e';
function girihLines(): [number, number, string] {
  const sq = (s: number, a: number) => `<rect x="${f(60 - s)}" y="${f(60 - s)}" width="${f(s * 2)}" height="${f(s * 2)}" transform="rotate(${a} 60 60)"/>`;
  const petals = ring(8, line('M0-10C-7-16-7-24 0-31C7-24 7-16 0-10Z', GOLD, 1), 60, 60);
  const corner = [[0, 0], [120, 0], [0, 120], [120, 120]].map(([x, y]) => ring(4, line('M0 0L-7-12L0-24L7-12Z', GOLD, 1), x, y)).join('');
  return [120, 120, `<g fill="none" stroke="${GOLD}" stroke-width="1.1">${sq(42.4, 0)}${sq(42.4, 45)}${sq(37, 0)}${sq(37, 45)}<circle cx="60" cy="60" r="34"/><circle cx="60" cy="60" r="7"/></g>${petals}${corner}`];
}
function islimiLines(): [number, number, string] {
  const rose = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${ring(12, line('M-9-33C-12-44-6-51 0-54C6-51 12-44 9-33', CLAY, 1.1), 0, 0)}${ring(8, line('M0-10C-12-17-11-27 0-34C11-27 12-17 0-10ZM0-15V-26', CLAY, 1.1), 0, 0)}<g fill="none" stroke="${CLAY}" stroke-width="1.1"><circle r="35"/><circle r="8"/><circle r="4"/></g></g>`;
  const vine = line('M90 34C112 22 70 12 90 0M96 24C106 28 116 24 120 14C110 12 100 14 96 24ZM84 10C74 14 64 10 60 0C70-2 80 0 84 10Z', CLAY, 1.1);
  return [180, 180, rose(90, 90, 1) + [0, 90, 180, 270].map((a) => `<g transform="rotate(${a} 90 90)">${vine}</g>`).join('')
    + [[0, 0], [180, 0], [0, 180], [180, 180]].map(([x, y]) => rose(x, y, 0.62)).join('')];
}
function shoxLines(): [number, number, string] {
  const horn = line('M0-18V-34M0-34C-2-46-20-46-20-34C-20-26-9-25-9-32M0-34C2-46 20-46 20-34C20-26 9-25 9-32', WINE, 1.3);
  const rhomb = [86, 78, 16].map((r) => `M60 ${80 - r}L${f(60 + r * 0.7)} 80L60 ${80 + r}L${f(60 - r * 0.7)} 80Z`).join('');
  const motif = (x: number, y: number) => ring(2, horn, x, y) + `<g transform="translate(${x} ${y}) rotate(90) scale(.62)">${ring(2, horn, 0, 0)}</g>`;
  return [120, 160, line(rhomb, WINE, 1.3) + motif(60, 80) + [[0, 0], [120, 0], [0, 160], [120, 160]].map(([x, y]) => motif(x, y) + line(`M${x} ${y - 16}L${x + 11.2} ${y}L${x} ${y + 16}L${x - 11.2} ${y}Z`, WINE, 1.3)).join('')];
}
const LINES: Record<BrandKey, () => [number, number, string]> = { vohas: girihLines, naqsh: islimiLines, gosht: shoxLines };
const toUrl = ([w, h, body]: [number, number, string]) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body.replace(/>\s+</g, '><')}</svg>`)}")`;
const lineCache = new Map<BrandKey, string>();
export const lines = (brand: BrandKey): string => {
  if (!lineCache.has(brand)) lineCache.set(brand, toUrl(LINES[brand]()));
  return lineCache.get(brand)!;
};

const PATTERN: Record<BrandKey, (i: Ink) => [number, number, string]> = { vohas: girih, naqsh: suzani, gosht: ikat };
const cache = new Map<BrandKey, string>();

/** CSS background-image uchun takrorlanuvchi naqsh. */
export function pattern(brand: BrandKey): string {
  let url = cache.get(brand);
  if (!url) {
    url = toUrl(PATTERN[brand](INK[brand]));
    cache.set(brand, url);
  }
  return url;
}

/** Aylanadigan nishon gardishi: kesma ganch uslubidagi 24 gulbarg. */
export const medal = (): string => `<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="98" fill="var(--field2)"/><circle r="97" fill="none" stroke="var(--acc)" stroke-width="2"/>
  ${ring(24, '<path d="M0-78C-9-82-8-90 0-94C8-90 9-82 0-78Z" fill="none" stroke="var(--acc)" stroke-width="1.5"/><circle cy="-86" r="1.800" fill="var(--acc)"/>', 0, 0)}
  <circle r="76" fill="var(--field)" stroke="var(--acc)" stroke-width="2"/><circle r="72" fill="none" stroke="var(--acc)" stroke-width=".8"/></svg>`;
export const medalBack = (): string => `<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="98" fill="var(--acc)"/><circle r="92" fill="none" stroke="var(--field2)" stroke-width="2"/>
  ${ring(12, '<path d="M0-30C-20-48-18-72 0-86C18-72 20-48 0-30Z" fill="none" stroke="var(--field2)" stroke-width="2.500"/><path d="M0-46C-7-54-7-64 0-72C7-64 7-54 0-46Z" fill="var(--field2)"/>', 0, 0)}
  ${ring(8, '<path d="M0-6L-6-16L0-28L6-16Z" fill="var(--field2)"/>', 0, 0)}</svg>`;

/** Peshtoq ravog'i, 100x100 ichida. */
export const ARCH = 'M0 100V38C0 22 24 16 50 0C76 16 100 22 100 38V100Z';

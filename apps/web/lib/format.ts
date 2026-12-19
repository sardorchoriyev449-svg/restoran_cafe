export const money = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + '\u00a0so‘m';
export const tel = (p: string) => p.replace(/^\+998(\d\d)(\d{3})(\d\d)(\d\d)$/, '+998 $1 $2 $3 $4');
/** Toshkentdagi soat (0–23) */
export const tashkentHour = () => Number(new Date(Date.now() + 5 * 36e5).toISOString().slice(11, 13));
export const isWorking = (hours: [number, number] | null, hour: number) => !hours || (hour >= hours[0] && hour < hours[1]);
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
/** 2026-12-18 → 18-dekabr */
export const prettyDate = (iso: string) => { const [, m, d] = iso.split('-'); return `${Number(d)}-${MONTHS[Number(m) - 1]}`; };
/** Toshkent vaqti bilan: 18-dekabr, 21:05 */
export const prettyTime = (ms: number) => { const s = new Date(ms + 5 * 36e5).toISOString(); return `${prettyDate(s.slice(0, 10))}, ${s.slice(11, 16)}`; };

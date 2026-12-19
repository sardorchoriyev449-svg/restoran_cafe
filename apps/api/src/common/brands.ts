export type BrandKey = 'vohas' | 'naqsh' | 'gosht';

export interface Geo { lat: number; lng: number }
/** Yetkazish: `km` gacha `base` so'm, keyin har km uchun `per`. `max` km dan uzoqqa bormaydi, `free` so'mdan bepul. */
export interface Tariff { base: number; km: number; per: number; max: number; free: number | null }
/** Taxminiy tarif. Kafe nuqtasi admin panelda belgilanmaguncha ishlamaydi. */
const TARIFF: Tariff = { base: 10000, km: 3, per: 2000, max: 15, free: null };

export interface Brand {
  key: BrandKey;
  name: string;
  dot: string;
  title: string;
  about: string;
  phone: string | null;
  hours: [number, number] | null;
  address: string;
  map: string | null;
  instagram: string;
  telegram: string | null;
  delivery: boolean;
  geo: Geo | null;
  tariff: Tariff | null;
  acceptingByDefault: boolean;
  closedNote: string;
}

/** Admin paneldan o'zgartiriladigan qismi. Bazada saqlanadi va pastdagi qiymatlar ustidan yoziladi. */
export type BrandInfo = Pick<Brand, 'phone' | 'hours' | 'address' | 'map' | 'delivery' | 'geo' | 'tariff' | 'title' | 'closedNote'>;

export const isBrand = (k: unknown): k is BrandKey => typeof k === 'string' && Object.hasOwn(BRANDS, k);

// Kafelar haqidagi boshlang'ich ma'lumot. null bo'lgan joylar saytda ko'rinmaydi: /admin dagi "Kafelar" bo'limida to'ldiriladi.
export const BRANDS: Record<BrandKey, Brand> = {
  vohas: {
    key: 'vohas', name: 'Vohas', dot: '🟢',
    title: 'Oila, biznes va bayramlar uchun dasturxon',
    about: 'Oilaviy kechalar, biznes uchrashuvlar va tadbirlar uchun restoran.',
    phone: null, hours: null, address: 'Termiz shahri', map: null,
    instagram: 'vohas.rest', telegram: 'vohasrest',
    delivery: true, geo: null, tariff: TARIFF, acceptingByDefault: false,
    closedNote: 'Tez orada qaytamiz!',
  },
  naqsh: {
    key: 'naqsh', name: 'Naqsh', dot: '🟠',
    title: 'Siz qidirgan ta’mlar endi Termizda',
    about: 'Milliy fast food: milliy taomlar va salatlar.',
    phone: '+998996467070', hours: [9, 23], address: 'Termiz shahri',
    map: 'https://maps.app.goo.gl/rRgTbJmNCvjmbUGr9',
    instagram: 'naqshmilliy', telegram: null,
    delivery: true, geo: null, tariff: TARIFF, acceptingByDefault: true,
    closedNote: 'Hozircha buyurtma olinmayapti',
  },
  gosht: {
    key: 'gosht', name: 'Gosht', dot: '🔴',
    title: 'Olovda tug‘ilgan lazzat',
    about: 'Termiz markazidagi olovli ta’m.',
    phone: null, hours: null,
    address: 'Termiz markazi, Farovon kiyim do‘koni yonida, Maze Coffee bilan yonma-yon', map: null,
    instagram: 'gosht.rest', telegram: null,
    delivery: false, geo: null, tariff: TARIFF, acceptingByDefault: true,
    closedNote: 'Hozircha buyurtma olinmayapti',
  },
};

// NAMUNA menyu: nomlar va narxlar taxminiy. Faqat baza birinchi marta yaratilganda o'qiladi,
// keyin menyu admin panel yoki botdagi /admin orqali boshqariladi.
// [kategoriya, nomi, tavsifi, narxi, rasm turi]
export const SAMPLE_MENU: Record<BrandKey, [string, string, string, number, string][]> = {
  naqsh: [
    ['Milliy taomlar', 'To‘y oshi', 'Mol go‘shti, sabzi, no‘xat, bedana tuxumi', 35000, 'osh'],
    ['Milliy taomlar', 'Manti', '5 dona, qatiq va ko‘kat bilan', 30000, 'manti'],
    ['Milliy taomlar', 'Lag‘mon', 'Qo‘lda cho‘zilgan xamir, sabzavotli vaja', 32000, 'lagmon'],
    ['Milliy taomlar', 'Sho‘rva', 'Mol go‘shti, kartoshka, sabzi', 28000, 'shorva'],
    ['Somsa va non', 'Go‘shtli somsa', 'Tandirda yopilgan', 9000, 'somsa'],
    ['Somsa va non', 'Obi non', 'Issiq, kunjutli', 5000, 'non'],
    ['Fast food', 'Lavash', 'Mol go‘shti, sabzavot, sous', 30000, 'lavash'],
    ['Fast food', 'Milliy burger', 'Qiyma kotlet, achchiq-chuchuk', 28000, 'burger'],
    ['Salatlar', 'Achchiq-chuchuk', 'Pomidor, piyoz, rayhon', 12000, 'achchiq'],
    ['Salatlar', 'Bahor salati', 'Bodring, pomidor, ko‘kat', 15000, 'salat'],
    ['Ichimliklar', 'Ko‘k choy', 'Choynakda', 5000, 'choy'],
    ['Ichimliklar', 'Limonad', 'Limon va yalpiz', 15000, 'limonad'],
  ],
  gosht: [
    ['Olovda', 'Mol go‘shti shashlik', 'Bir six, piyoz bilan', 22000, 'shashlik'],
    ['Olovda', 'Qo‘y go‘shti shashlik', 'Bir six, dumba bilan', 25000, 'shashlik'],
    ['Olovda', 'Ribay steyk', '300 g, rozmarin va grildagi pomidor', 120000, 'steak'],
    ['Olovda', 'Gosht burger', 'Olovda pishgan kotlet', 45000, 'burger'],
    ['Salatlar', 'Sezar', 'Tovuq, pishloq, suxari', 42000, 'salat'],
    ['Salatlar', 'Achchiq-chuchuk', 'Shashlikka hamroh', 14000, 'achchiq'],
    ['Sushi', 'Filadelfiya', '8 dona, losos', 75000, 'sushi'],
    ['Sushi', 'Roll set', 'Losos, avokado, tobiko', 140000, 'sushi'],
    ['Ichimliklar', 'Limonad', 'Limon va yalpiz', 20000, 'limonad'],
    ['Ichimliklar', 'Choy', 'Choynakda', 8000, 'choy'],
  ],
  vohas: [
    ['Issiq taomlar', 'Tom yam', 'Krevetka, midiya, guruch', 65000, 'tomyam'],
    ['Issiq taomlar', 'Steyk', 'Sabzavotli garnir bilan', 95000, 'steak'],
    ['Sushi & Roll', 'Filadelfiya', '8 dona, losos', 78000, 'sushi'],
    ['Sushi & Roll', 'Issiq roll', '8 dona, unagi sous', 68000, 'sushi'],
    ['Dessert', 'Tiramisu', 'Maskarpone va espresso', 38000, 'tort'],
    ['Bar', 'Kapuchino', '250 ml', 22000, 'kofe'],
    ['Bar', 'Limonad', 'Limon va yalpiz', 25000, 'limonad'],
  ],
};

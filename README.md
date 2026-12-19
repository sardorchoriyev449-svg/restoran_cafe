# Vohas, Naqsh, Gosht: sayt va Telegram bot

TypeScript. `apps/api`: NestJS (API va bot), `apps/web`: Next.js va React (sayt). Baza: SQLite (`data/` papkasi).

## Ishga tushirish

```bash
npm install
npm run dev
```

Sayt: http://localhost:3000. Bot uchun token kerak, usiz faqat sayt ishlaydi.

## Botni ulash

1. Telegramda @BotFather → `/newbot` → tokenni oling.
2. `.env.example` faylidan `.env` nomli nusxa oling, `BOT_TOKEN` ni yozing, `npm run dev` ni qayta ishga tushiring.
3. Botga `/id` yozing, chiqqan raqamni `ADMIN_IDS` ga yozing.
4. Xodimlar guruhini oching, botni qo'shing, guruhda `/id` yozing, chiqqan raqamni (minus bilan) `ORDERS_CHAT` ga yozing. Yozilmaguncha buyurtmalar `ADMIN_IDS` dagi adminning o'ziga boradi (u botga bir marta `/start` yozgan bo'lishi kerak).
5. Qayta ishga tushiring.

Menyu Telegram ichida ochilishi uchun https manzil kerak. Kompyuterda sinash uchun boshqa oynada:

```bash
npx cloudflared tunnel --url http://localhost:3000
```

Chiqqan `https://...trycloudflare.com` manzilini `PUBLIC_URL` ga yozing, keyin `npm run build` va `npm start`.

## Admin panel

http://localhost:3000/admin (internetda: `PUBLIC_URL/admin`). Parol birinchi ishga tushishda o'zi yaratiladi va `data/admin-parol.txt` da turadi. O'zingiz tanlamoqchi bo'lsangiz, `.env` ga `ADMIN_PASSWORD=...` yozing. `ADMIN_IDS` dagi odam panelni bot ichidan ochsa, parol so'ralmaydi.

- **Buyurtmalar:** yangisi tushsa ovoz beradi, holati shu yerda o'zgartiriladi, mijoz joyi xaritada ochiladi
- **Menyu:** taom qo'shish, narx, rasm, "Bor / Tugagan"
- **Bannerlar:** menyu tepasidagi aksiya, yangi taom va e'lonlar. Taomga bog'lasa, bosilganda o'sha taom ochiladi; oxirgi kuni o'tsa, o'zi yo'qoladi
- **Kafelar:** buyurtma va yetkazib berishni yoqish, telefon, ish vaqti, manzil
- **Yetkazish narxi** ("Kafelar" ichida): kafe nuqtasini kartadan belgilang va tarifni yozing. Nuqta belgilanmasa, narxni xodim aytadi, uzoqlik esa Termiz markazidan 15 km gacha tekshiriladi. Masofa to'g'ri chiziq × 1,3 deb olinadi (`apps/api/src/common/delivery.ts`)
- **Hisobot:** bugun, 7 kun, 30 kun

Joylashuvni avtomatik aniqlash faqat https manzilda yoki `localhost` da ishlaydi, bu brauzerlar qoidasi. Karta: OpenStreetMap.

## Mijoz hisobi

Buyurtma berish va stol band qilish uchun mijoz ism, telefon va parol bilan ro'yxatdan o'tadi. Telegram ichida parolsiz kiradi. Parolni unutsa, bot (`/parol`) raqamini tekshirib, 10 daqiqalik kod beradi, shuning uchun parolni tiklash faqat bot ulangan bo'lsa ishlaydi. Parollar bazada ochiq saqlanmaydi.

## Botdagi `/admin`

- narx, nom, tavsif va rasmni o'zgartirish, taom qo'shish yoki o'chirish
- taomni "Tugadi" deb belgilash
- kafening buyurtma qabul qilishini yoqish yoki to'xtatish (Vohas boshida o'chiq)
- bugungi hisobot

Buyurtma guruhga tushadi. Xodim "Qabul qilish", "Tayyor", "Yakunlash" tugmalarini bosadi, mijozga Telegramda xabar boradi.

## Nimani qayerda o'zgartirish

| Nima | Fayl |
|---|---|
| Telefon, ish vaqti, manzil, yetkazib berish | admin panel, "Kafelar" |
| Ranglar va shriftlar | `apps/web/app/globals.css` |
| Logotip va naqshlar | `apps/web/lib/art.ts` |
| Katta fotolar | `apps/web/public/img/hero-*.jpg` |
| Namuna taom fotolari | `apps/web/public/dishes/` (manbasi: `PHOTOS.md`) |
| Birinchi ochiladigan kafe | `apps/web/lib/theme.ts`, `DEFAULT_BRAND` |

`SAMPLE_MENU` faqat baza birinchi marta yaratilganda o'qiladi.

## Serverga qo'yish

Kerak: Ubuntu 22.04 yoki 24.04 o'rnatilgan VPS (2 GB xotira) va domen. Domenning `A` yozuvi server IP siga qaratiladi.

Birinchi marta (kompyuterdagi dastur to'xtatilgan bo'lsin, `.env` va baza ham ko'chadi):

```bash
npm run deploy -- root@SERVER_IP domen.uz --birinchi
```

Keyingi yangilanishlar: shu buyruq, `--birinchi` siz. Serverdagi baza va `.env` ga tegilmaydi. Yangi nusxa ishlamasa, eskisi qaytadi.

- https sertifikatini Caddy o'zi oladi, `PUBLIC_URL` domendan o'zi yoziladi
- dastur server qayta yonganda o'zi ishga tushadi: `systemctl status kafe-api kafe-web`, yozuvlar: `journalctl -u kafe-api -f`
- zaxira nusxa har kecha `/opt/kafe/backup` ga olinadi (oxirgi 14 tasi). Vaqti-vaqti bilan kompyuterga ham ko'chiring
- sozlama: `/opt/kafe/.env`, o'zgartirgach `systemctl restart kafe-api kafe-web`
- bitta token bilan bir vaqtda faqat bitta nusxa ishlaydi: server ishlab turganda kompyuterda shu token bilan `npm run dev` qilmang

## Render'da ko'rsatish (bepul, sinov uchun)

Kod GitHub'da tursa, Render'da **New → Blueprint** orqali shu repo tanlanadi, `render.yaml` qolganini o'zi sozlaydi (`BOT_TOKEN`, `ADMIN_PASSWORD` va guruh raqamlari panelda so'raladi). Bepul tarifda 15 daqiqa kirilmasa xizmat uxlaydi va o'zgarishlar (buyurtma, hisob, menyu) o'chib, `demo/` dagi holatga qaytadi. Haqiqiy ish uchun "Serverga qo'yish" bo'limi.

`demo/` ni hozirgi menyu va bannerlar bilan yangilash: `node scripts/demo.mjs` (mijozlar va buyurtmalar kirmaydi).

## Tekshirish

`npm test`: soxta Telegram bilan buyurtma, stol band qilish va admin yo'llarini sinaydi.

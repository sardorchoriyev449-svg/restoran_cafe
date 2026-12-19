import { existsSync, readFileSync, watchFile } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

// dist/common -> apps/api -> loyiha ildizi
const apiRoot = path.resolve(import.meta.dirname, '../..');
const root = path.resolve(apiRoot, '../..');
const file = path.join(root, '.env');
if (!process.env.NO_ENV_FILE && existsSync(file)) process.loadEnvFile(file);

const e = process.env;
const chats = (v: NodeJS.Dict<string>) => ({
  all: v.ORDERS_CHAT || undefined,
  vohas: v.ORDERS_CHAT_VOHAS || undefined,
  naqsh: v.ORDERS_CHAT_NAQSH || undefined,
  gosht: v.ORDERS_CHAT_GOSHT || undefined,
});
export const env = {
  port: Number(e.API_PORT || 4000),
  host: e.API_HOST || '127.0.0.1',
  dataDir: e.DATA_DIR || path.join(root, 'data'),
  bannersDir: path.join(apiRoot, 'assets'),
  botToken: e.BOT_TOKEN || undefined,
  telegramApi: e.TELEGRAM_API || 'https://api.telegram.org',
  adminPassword: e.ADMIN_PASSWORD || undefined,
  publicUrl: e.PUBLIC_URL?.replace(/\/+$/, '') || undefined,
  admins: (e.ADMIN_IDS || '').split(',').map(Number).filter(Boolean),
  staffChats: chats(e),
};

// Xodimlar guruhi .env da almashsa, dastur qayta ishga tushirilmasa ham darrov ishlaydi
if (!e.NO_ENV_FILE && existsSync(file)) {
  watchFile(file, { interval: 2000 }, () => {
    if (!existsSync(file)) return;
    Object.assign(env.staffChats, chats(parseEnv(readFileSync(file, 'utf8'))));
    console.log('.env: xodimlar guruhlari yangilandi');
  }).unref();
}

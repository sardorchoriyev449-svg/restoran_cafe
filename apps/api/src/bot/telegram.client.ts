import { Injectable } from '@nestjs/common';
import { env } from '../common/env.js';

export interface Button { text: string; callback_data?: string; url?: string; web_app?: { url: string } }
export type Markup = { inline_keyboard: Button[][] } | Record<string, unknown>;
export interface User { id: number; first_name: string; last_name?: string }
export interface Message {
  message_id: number; chat: { id: number; type: string }; from?: User; text?: string;
  photo?: { file_id: string }[]; contact?: { phone_number: string; user_id?: number };
}
export interface Callback { id: string; from: User; message?: Message; data?: string }
export interface Update { update_id: number; message?: Message; callback_query?: Callback }

export class TelegramError extends Error {
  constructor(message: string, readonly code?: number, readonly retryAfter?: number, readonly movedTo?: number) { super(message); }
}

/** Aloqa uzilishi: sabab kodi, masalan ECONNRESET. Telegramning o'z javobidagi xato bo'lsa, undefined. */
export const offline = (e: unknown): string | undefined => {
  if (e instanceof TelegramError || !(e instanceof Error)) return;
  if (e.name === 'TimeoutError') return 'javob kelmadi';
  return e.message === 'fetch failed' || e.message === 'terminated' ? ((e.cause as { code?: string } | undefined)?.code ?? 'aloqa uzildi') : undefined;
};

@Injectable()
export class TelegramClient {
  /** Aloqa bir lahza uzilsa, xabar yo'qolmaydi: 1 va 3 soniyadan keyin qayta yuboriladi. */
  async call<T = unknown>(method: string, body: object = {}): Promise<T> {
    for (const pause of method === 'getUpdates' ? [] : [1000, 3000]) {
      try { return await this.once<T>(method, body); } catch (e) {
        // Javob kutish vaqti tugagan bo'lsa, xabar yetib borgan bo'lishi mumkin: takrorlanmaydi
        const why = offline(e);
        if (!why || why === 'javob kelmadi') throw e;
        await new Promise((r) => setTimeout(r, pause));
      }
    }
    return this.once<T>(method, body);
  }

  private async once<T>(method: string, body: object): Promise<T> {
    const form = body instanceof FormData;
    const res = await fetch(`${env.telegramApi}/bot${env.botToken}/${method}`, {
      method: 'POST',
      headers: form ? undefined : { 'content-type': 'application/json' },
      body: form ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(method === 'getUpdates' ? 40_000 : 20_000),
    });
    const j = (await res.json()) as { ok: boolean; result: T; description?: string; error_code?: number; parameters?: { retry_after?: number; migrate_to_chat_id?: number } };
    if (!j.ok) throw new TelegramError(`${method}: ${j.description}`, j.error_code, j.parameters?.retry_after, j.parameters?.migrate_to_chat_id);
    return j.result;
  }

  send(chat_id: number | string, text: string, reply_markup?: Markup) {
    return this.call<Message>('sendMessage', { chat_id, text, parse_mode: 'HTML', reply_markup, link_preview_options: { is_disabled: true } });
  }

  /** Matnli xabarni tahrirlaydi, rasmli bo'lsa yangisini yuboradi. */
  async show(chat: number, msg: Message | null | undefined, text: string, reply_markup?: Markup) {
    if (!msg?.text) return void (await this.send(chat, text, reply_markup));
    try {
      await this.call('editMessageText', {
        chat_id: chat, message_id: msg.message_id, text, parse_mode: 'HTML', reply_markup, link_preview_options: { is_disabled: true },
      });
    } catch (e) {
      if (!/not modified/.test((e as Error).message)) await this.send(chat, text, reply_markup);
    }
  }

  async download(fileId: string): Promise<Buffer> {
    const f = await this.call<{ file_path: string }>('getFile', { file_id: fileId });
    const r = await fetch(`${env.telegramApi}/file/bot${env.botToken}/${f.file_path}`, { signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw new Error('Rasm yuklanmadi');
    return Buffer.from(await r.arrayBuffer());
  }
}

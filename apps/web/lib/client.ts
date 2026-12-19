export class ApiError extends Error { constructor(message: string, readonly status = 0) { super(message); } }

/** Jo'natma bo'lmasa GET; Blob (rasm) o'z turi bilan, qolgani JSON bo'lib ketadi. */
export async function api<T>(url: string, body?: object): Promise<T> {
  let r: Response;
  const signal = AbortSignal.timeout(body instanceof Blob ? 90_000 : 20_000); // sust internetda tugma abadiy kutib qolmaydi
  try {
    r = await fetch(url, body ? (body instanceof Blob
      ? { method: 'POST', headers: { 'content-type': body.type }, body, signal }
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal }) : { signal });
  } catch { throw new ApiError('Internet bilan aloqa yo‘q. Qayta urinib ko‘ring'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError((r.status < 500 && j.message) || 'Serverda xato. Qayta urinib ko‘ring', r.status);
  return j as T;
}

/** Buyurtma urinishi kaliti: aloqa uzilib qayta bosilsa, server ikkinchi buyurtma ochmaydi. */
export const newAttempt = () => Date.now().toString(36) + Math.random().toString(36).slice(2);

export const store = {
  get<T>(k: string, d: T): T { try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? d; } catch { return d; } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* yopiq rejim */ } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* yopiq rejim */ } },
};

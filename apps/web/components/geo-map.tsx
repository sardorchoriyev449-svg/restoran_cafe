'use client';
import 'leaflet/dist/leaflet.css';
import type { Map } from 'leaflet';
import { useEffect, useRef } from 'react';
import type { Geo, Zone } from '@/lib/types';

/** `zone` berilsa, yetkazish hududi doira bilan chiziladi.
 * Nishon doim o'rtada turadi: mijoz uni emas, kartani suradi. `onMove` berilmasa karta qimirlamaydi. */
export function GeoMap({ at, zone, onMove, className = '' }: { at: Geo; zone?: Zone; onMove?(g: Geo): void; className?: string }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<Map | null>(null);
  const start = useRef(at), shown = useRef(at), move = useRef(onMove), area = useRef(zone), live = !!onMove;
  useEffect(() => { move.current = onMove; });

  useEffect(() => {
    let gone = false;
    void import('leaflet').then(({ default: L }) => {
      if (gone || !box.current) return;
      const m = L.map(box.current, live ? {} : { dragging: false, zoomControl: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false })
        .setView([start.current.lat, start.current.lng], 16);
      m.attributionControl.setPrefix(false);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      if (area.current) L.circle([area.current.lat, area.current.lng], { radius: area.current.radius, color: '#1f7a4d', weight: 2, fillOpacity: 0.07, interactive: false }).addTo(m);
      if (live) m.on('moveend', () => { const c = m.getCenter(); shown.current = { lat: c.lat, lng: c.lng }; move.current?.(shown.current); });
      map.current = m;
    });
    return () => { gone = true; map.current?.remove(); map.current = null; };
  }, [live]);

  // Nuqta tashqaridan o'zgarsa (masalan "Mening joyim"), karta o'sha yerga suriladi
  useEffect(() => {
    start.current = at;
    if (at.lat === shown.current.lat && at.lng === shown.current.lng) return;
    shown.current = at;
    map.current?.setView([at.lat, at.lng], 17);
  }, [at]);

  return (
    <div className={`map ${className}`}>
      <div ref={box} />
      <svg className="pin" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 31C5 21 2 16.500 2 11.500a10 10 0 0 1 20 0C22 16.500 19 21 12 31Z" /><circle cx="12" cy="11.500" r="3.800" fill="#fff" /></svg>
    </div>
  );
}

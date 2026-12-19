import type { Item } from '@/lib/types';

export function Stepper({ item, n, change }: { item: Item; n: number; change(id: string, by: number): void }) {
  return (
    <div className="step">
      <button type="button" onClick={() => change(item.id, -1)} aria-label={`${item.name}: bitta kamaytirish`}>−</button>
      <span>{n}</span>
      <button type="button" onClick={() => change(item.id, 1)} aria-label={`${item.name}: yana bitta`}>+</button>
    </div>
  );
}

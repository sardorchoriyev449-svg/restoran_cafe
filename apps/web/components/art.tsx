import { ARCH, lines, logo, medal, medalBack, pattern } from '@/lib/art';
import { BRAND_KEYS, HERO_PHOTO, LOGO_ACCENT } from '@/lib/theme';
import type { BrandKey } from '@/lib/types';

// Rasmlar faqat lib/art.ts ichidagi koddan chiqadi, foydalanuvchi matni aralashmaydi
const Svg = ({ html }: { html: string }) => <span className="art" dangerouslySetInnerHTML={{ __html: html }} />;

export const Logo = ({ brand, plain }: { brand: BrandKey; plain?: boolean }) => <Svg html={logo(brand, plain ? undefined : LOGO_ACCENT[brand])} />;

/** Uchala naqsh ustma-ust turadi, kafe almashganda biri ikkinchisiga silliq o'tadi. */
export function Ornament({ brand, className = '' }: { brand: BrandKey; className?: string }) {
  return (
    <div className={`orn ${className}`} aria-hidden="true">
      {BRAND_KEYS.map((k) => <i key={k} className={k === brand ? `on ${k}` : k} style={{ backgroundImage: pattern(k) }} />)}
    </div>
  );
}

/** Sahifa orqasidagi ingichka chiziqli naqsh. */
export function Lines({ brand }: { brand: BrandKey }) {
  return <div className="lines-bg" aria-hidden="true">{BRAND_KEYS.map((k) => <i key={k} className={k === brand ? 'on' : ''} style={{ backgroundImage: lines(k) }} />)}</div>;
}

/** Aylanadigan nishon: old tomonida logotip, orqasida naqsh. */
export function Medal({ brand, turns }: { brand: BrandKey; turns: number }) {
  return (
    <div className="medal"><div className="coin" style={{ transform: `rotateY(${turns * 360}deg)` }}>
      <div className="face"><Svg html={medal()} /><Logo brand={brand} /></div>
      <div className="face back"><Svg html={medalBack()} /></div>
    </div></div>
  );
}

const Line = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={ARCH} vectorEffect="non-scaling-stroke" /></svg>
);

/** Naqshli devordagi peshtoq, ichida kafening fotosurati. */
export function Peshtoq({ brand }: { brand: BrandKey }) {
  return (
    <div className="wall">
      <Ornament brand={brand} />
      <div className="arch">
        <Line className="frame" />
        <div className="window">
          {BRAND_KEYS.map((k) => <img key={k} className={k === brand ? 'on' : ''} src={HERO_PHOTO[k].src} alt={k === brand ? HERO_PHOTO[k].alt : ''} style={{ objectPosition: HERO_PHOTO[k].at }} />)}
        </div>
      </div>
      <svg width="0" height="0" aria-hidden="true"><clipPath id="peshtoq" clipPathUnits="objectBoundingBox"><path d={ARCH} transform="scale(.01)" /></clipPath></svg>
    </div>
  );
}

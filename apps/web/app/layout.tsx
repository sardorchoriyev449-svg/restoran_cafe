import type { Metadata, Viewport } from 'next';
import { Jost, Krona_One, Marcellus, Onest } from 'next/font/google';
import type { ReactNode } from 'react';
import { AuthProvider } from '@/components/auth';
import { TelegramProvider } from '@/components/telegram';
import './globals.css';

const onest = Onest({ subsets: ['latin', 'cyrillic'], variable: '--f-onest' });
const marcellus = Marcellus({ subsets: ['latin'], weight: '400', variable: '--f-marcellus' });
const jost = Jost({ subsets: ['latin'], weight: ['300', '400'], variable: '--f-jost' });
const krona = Krona_One({ subsets: ['latin'], weight: '400', variable: '--f-krona' });

// PUBLIC_URL noto'g'ri yozilsa ham sayt ochilaveradi
const home = process.env.PUBLIC_URL && URL.canParse(process.env.PUBLIC_URL) ? process.env.PUBLIC_URL : 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(home),
  title: 'Vohas, Naqsh, Gosht',
  description: 'Termizdagi uchta kafe: Vohas, Naqsh va Gosht. Menyu, buyurtma va stol band qilish.',
  openGraph: { images: ['/img/naqsh.jpg'] },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#b2452a' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" data-scroll-behavior="smooth" className={`${onest.variable} ${marcellus.variable} ${jost.variable} ${krona.variable}`}>
      <body><TelegramProvider><AuthProvider>{children}</AuthProvider></TelegramProvider></body>
    </html>
  );
}

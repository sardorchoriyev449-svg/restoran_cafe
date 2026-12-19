import type { Metadata, Viewport } from 'next';
import { Admin } from '@/components/admin/admin';
import './admin.css';

export const metadata: Metadata = { title: 'Admin panel', robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#23201d' };

export default function Page() { return <Admin />; }

import type { NextConfig } from 'next';
import { existsSync } from 'node:fs';
import path from 'node:path';

// Sozlamalar API bilan umumiy: loyiha ildizidagi .env
const envFile = path.resolve(__dirname, '../../.env');
if (!process.env.NO_ENV_FILE && existsSync(envFile)) process.loadEnvFile(envFile);

const api = process.env.API_URL || 'http://127.0.0.1:4000';

const config: NextConfig = {
  turbopack: { root: path.resolve(__dirname, '../..') },
  // Brauzer faqat Next.js bilan gaplashadi, NestJS tashqariga ochilmaydi
  rewrites: async () => [
    { source: '/api/:path*', destination: `${api}/api/:path*` },
    { source: '/photos/:path*', destination: `${api}/photos/:path*` },
  ],
};
export default config;

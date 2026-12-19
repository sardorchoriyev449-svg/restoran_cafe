import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import path from 'node:path';
import { AppModule } from './app.module.js';
import { env } from './common/env.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn', 'log'] });
app.useBodyParser('json', { limit: '20kb' });
app.useBodyParser('raw', { type: 'image/jpeg', limit: '4mb' }); // admin yuklaydigan taom rasmi
app.useStaticAssets(path.join(env.dataDir, 'photos'), { prefix: '/photos/', immutable: true, maxAge: '365d', index: false });
app.enableShutdownHooks();
// Sayt ulanishni qayta ishlatadi. Standart 5 soniya admin panelning 6 soniyalik so'roviga qisqa: ECONNRESET chiqishi mumkin
const server = app.getHttpServer();
server.keepAliveTimeout = 75_000;
server.headersTimeout = 80_000;
await app.listen(env.port, env.host);
console.log(`API: http://localhost:${env.port}`);

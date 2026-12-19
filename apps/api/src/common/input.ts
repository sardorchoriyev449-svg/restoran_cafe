import { BadRequestException } from '@nestjs/common';

export type Body = Record<string, unknown>;
export const text = (v: unknown, max: number) => (typeof v === 'string' ? v : '').trim().replace(/\s+/g, ' ').slice(0, max);
export const bad = (m: string): never => { throw new BadRequestException(m); };

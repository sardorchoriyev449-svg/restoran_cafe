import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BotService } from '../bot/bot.service.js';
import { bad, text, type Body as Json } from '../common/input.js';
import { DbService } from '../db/db.service.js';
import { AuthLimitGuard, AuthService } from './auth.service.js';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly db: DbService, private readonly bot: BotService) {}

  @Post('me') @HttpCode(200)
  me(@Req() req: Request, @Body() b: Json = {}) {
    const w = this.auth.who(req, b.initData);
    return { user: w && this.auth.view(w.user), bot: this.bot.username };
  }

  @Post('register') @HttpCode(200) @UseGuards(AuthLimitGuard)
  register(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() b: Json = {}) { return this.auth.register(b, req, res); }

  @Post('login') @HttpCode(200) @UseGuards(AuthLimitGuard)
  login(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() b: Json = {}) { return this.auth.login(b, req, res); }

  @Post('reset') @HttpCode(200) @UseGuards(AuthLimitGuard)
  reset(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() b: Json = {}) { return this.auth.reset(b, req, res); }

  @Post('logout') @HttpCode(200)
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) { this.auth.logout(req, res); return { ok: true }; }

  @Post('name') @HttpCode(200)
  name(@Req() req: Request, @Body() b: Json = {}) {
    const w = this.auth.who(req, b.initData), name = text(b.name, 60);
    if (!w) throw new UnauthorizedException('Qaytadan kiring');
    if (name.length < 2) return bad('Ismingizni yozing');
    this.db.renameUser(w.user.id, name);
    return this.auth.view({ ...w.user, name });
  }
}

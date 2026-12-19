import { Module } from '@nestjs/common';
import { AdminAuth, LoginLimitGuard } from './admin/admin.auth.js';
import { AdminController } from './admin/admin.controller.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthLimitGuard, AuthService } from './auth/auth.service.js';
import { BotService } from './bot/bot.service.js';
import { TelegramClient } from './bot/telegram.client.js';
import { OrderLimitGuard } from './common/rate-limit.guard.js';
import { DbService } from './db/db.service.js';
import { MenuController } from './menu/menu.controller.js';
import { OrdersController } from './orders/orders.controller.js';
import { OrdersService } from './orders/orders.service.js';

@Module({
  controllers: [MenuController, OrdersController, AdminController, AuthController],
  providers: [DbService, OrdersService, TelegramClient, BotService, AdminAuth, LoginLimitGuard, AuthService, AuthLimitGuard, OrderLimitGuard],
})
export class AppModule {}

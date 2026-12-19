import { Controller, Get, Query } from '@nestjs/common';
import { BotService } from '../bot/bot.service.js';
import { BRANDS, isBrand } from '../common/brands.js';
import { zone } from '../common/delivery.js';
import { slots, today } from '../common/util.js';
import { DbService } from '../db/db.service.js';

@Controller('api')
export class MenuController {
  constructor(private readonly db: DbService, private readonly bot: BotService) {}

  @Get('data')
  data() {
    return {
      bot: this.bot.username,
      today: today(),
      brands: Object.values(BRANDS).map((b) => ({ ...b, open: this.db.accepting(b.key), zone: zone(b) })),
      banners: this.db.liveBanners(),
      items: this.db.items().map(({ sort, ...x }) => x),
    };
  }

  @Get('slots')
  slots(@Query('brand') brand: unknown, @Query('date') date: unknown) {
    return isBrand(brand) ? slots(BRANDS[brand], String(date || today())) : [];
  }
}

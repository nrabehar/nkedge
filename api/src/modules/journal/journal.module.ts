import { Module } from '@nestjs/common';

import { MacroBiasModule } from '#/macro-bias';
import { JournalAccounts } from './journal-accounts.service';
import { JournalIntake } from './journal-intake.service';
import { JournalPositions } from './journal-positions.service';
import { JournalSettingsService } from './journal-settings.service';
import { JournalTradesController } from './journal-trades.controller';
import { JournalTrades } from './journal-trades.service';
import { JournalController } from './journal.controller';
import { MarketOutlook } from './market-outlook.service';
import { MarketPrices } from './market-prices.service';
import { TradeBook } from './trade-book.service';

@Module({
  imports: [MacroBiasModule],
  controllers: [JournalController, JournalTradesController],
  providers: [
    JournalAccounts,
    JournalIntake,
    JournalPositions,
    JournalSettingsService,
    JournalTrades,
    MarketOutlook,
    MarketPrices,
    TradeBook,
  ],
})
export class JournalModule {}

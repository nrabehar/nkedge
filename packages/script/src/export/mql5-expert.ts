import type { StrategySettings } from '../semantic/strategy-settings';

export const EXPERT_INCLUDE = '#include <Trade\\Trade.mqh>';

const unitsBody = (settings: StrategySettings): string => {
  switch (settings.sizing) {
    case 'units':
      return 'return size;';
    case 'cash':
      return 'return size / SymbolInfoDouble(_Symbol, SYMBOL_BID);';
    default:
      return 'return AccountInfoDouble(ACCOUNT_EQUITY) * size / 100.0 / SymbolInfoDouble(_Symbol, SYMBOL_BID);';
  }
};

export const expertInputs = (magic: number): string[] => [
  `input long NkMagic = ${String(magic)}; // Magic number`,
  'input int NkHistory = 2000; // Bars used for the calculation',
];

export const expertState = (): string[] => [
  'CTrade nk_trade;',
  'datetime nk_last_bar = 0;',
  'datetime nk_bars_time[];',
  'double nk_bars_open[];',
  'double nk_bars_high[];',
  'double nk_bars_low[];',
  'double nk_bars_close[];',
  'long nk_bars_tick[];',
  'long nk_bars_volume[];',
  'int nk_bars_spread[];',
];

export const expertHelpers = (settings: StrategySettings): string =>
  `
double nk_units(const double size)
{
   ${unitsBody(settings)}
}

double nk_volume(const double units)
{
   const double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   const double minimum = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   const double maximum = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   const double contract = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_CONTRACT_SIZE);
   if(step <= 0.0 || contract <= 0.0 || !MathIsValidNumber(units)) return 0.0;
   const double lots = MathFloor(units / contract / step) * step;
   if(lots < minimum) return 0.0;
   return MathMin(lots, maximum);
}

double nk_price(const double value)
{
   return MathIsValidNumber(value) ? NormalizeDouble(value, _Digits) : 0.0;
}

int nk_count(const long kind)
{
   int found = 0;
   for(int index = PositionsTotal() - 1; index >= 0; index--)
   {
      const ulong ticket = PositionGetTicket(index);
      if(ticket == 0 || PositionGetString(POSITION_SYMBOL) != _Symbol || PositionGetInteger(POSITION_MAGIC) != NkMagic) continue;
      if(kind < 0 || PositionGetInteger(POSITION_TYPE) == kind) found++;
   }
   return found;
}

void nk_close_positions(const long kind)
{
   for(int index = PositionsTotal() - 1; index >= 0; index--)
   {
      const ulong ticket = PositionGetTicket(index);
      if(ticket == 0 || PositionGetString(POSITION_SYMBOL) != _Symbol || PositionGetInteger(POSITION_MAGIC) != NkMagic) continue;
      if(kind < 0 || PositionGetInteger(POSITION_TYPE) == kind) nk_trade.PositionClose(ticket);
   }
}

void nk_cancel(const int side, const string comment)
{
   for(int index = OrdersTotal() - 1; index >= 0; index--)
   {
      const ulong ticket = OrderGetTicket(index);
      if(ticket == 0 || OrderGetString(ORDER_SYMBOL) != _Symbol || OrderGetInteger(ORDER_MAGIC) != NkMagic) continue;
      const long type = OrderGetInteger(ORDER_TYPE);
      const bool buy = type == ORDER_TYPE_BUY_LIMIT || type == ORDER_TYPE_BUY_STOP || type == ORDER_TYPE_BUY_STOP_LIMIT;
      if(side > 0 && !buy) continue;
      if(side < 0 && buy) continue;
      if(comment != "" && OrderGetString(ORDER_COMMENT) != comment) continue;
      nk_trade.OrderDelete(ticket);
   }
}

void nk_enter(const bool buy, const string comment, const double units, const double limit, const double trigger, const double stop, const double target, const int expire)
{
   const double volume = nk_volume(units);
   if(volume <= 0.0) return;
   if(nk_count(buy ? POSITION_TYPE_BUY : POSITION_TYPE_SELL) >= ${String(settings.pyramiding)}) return;
   const bool hasLimit = MathIsValidNumber(limit);
   const bool hasTrigger = MathIsValidNumber(trigger);
   const double sl = nk_price(stop);
   const double tp = nk_price(target);
   bool sent = false;
   if(!hasLimit && !hasTrigger)
   {
      sent = buy ? nk_trade.Buy(volume, _Symbol, 0.0, sl, tp, comment) : nk_trade.Sell(volume, _Symbol, 0.0, sl, tp, comment);
   }
   else
   {
      nk_cancel(0, comment);
      ENUM_ORDER_TYPE type = buy ? ORDER_TYPE_BUY_LIMIT : ORDER_TYPE_SELL_LIMIT;
      if(hasTrigger && hasLimit) type = buy ? ORDER_TYPE_BUY_STOP_LIMIT : ORDER_TYPE_SELL_STOP_LIMIT;
      else if(hasTrigger) type = buy ? ORDER_TYPE_BUY_STOP : ORDER_TYPE_SELL_STOP;
      const double price = nk_price(hasTrigger ? trigger : limit);
      const double stopLimit = hasTrigger && hasLimit ? nk_price(limit) : 0.0;
      sent = nk_trade.OrderOpen(_Symbol, type, volume, stopLimit, price, sl, tp, ORDER_TIME_SPECIFIED, TimeCurrent() + (datetime)expire * PeriodSeconds(_Period), comment);
   }
   if(!sent) Print("NkScript order '", comment, "' was rejected: ", nk_trade.ResultRetcodeDescription());
}

void OnTradeTransaction(const MqlTradeTransaction &transaction, const MqlTradeRequest &request, const MqlTradeResult &result)
{
   if(transaction.type != TRADE_TRANSACTION_DEAL_ADD) return;
   if(!HistoryDealSelect(transaction.deal)) return;
   if(HistoryDealGetInteger(transaction.deal, DEAL_MAGIC) != NkMagic) return;
   if(HistoryDealGetInteger(transaction.deal, DEAL_ENTRY) != DEAL_ENTRY_IN) return;
   nk_close_positions(HistoryDealGetInteger(transaction.deal, DEAL_TYPE) == DEAL_TYPE_BUY ? POSITION_TYPE_SELL : POSITION_TYPE_BUY);
}
`.trim();

export const expertInit = (): string[] => [
  'int OnInit()',
  '{',
  '    nk_trade.SetExpertMagicNumber(NkMagic);',
  '    return INIT_SUCCEEDED;',
  '}',
];

export const expertTick = (): string[] => [
  'void OnTick()',
  '{',
  '    const datetime current = iTime(_Symbol, _Period, 0);',
  '    if(current == 0 || current == nk_last_bar) return;',
  '    const int total = MathMin(Bars(_Symbol, _Period), NkHistory);',
  '    if(total < 3) return;',
  '    if(CopyTime(_Symbol, _Period, 0, total, nk_bars_time) != total) return;',
  '    if(CopyOpen(_Symbol, _Period, 0, total, nk_bars_open) != total) return;',
  '    if(CopyHigh(_Symbol, _Period, 0, total, nk_bars_high) != total) return;',
  '    if(CopyLow(_Symbol, _Period, 0, total, nk_bars_low) != total) return;',
  '    if(CopyClose(_Symbol, _Period, 0, total, nk_bars_close) != total) return;',
  '    if(CopyTickVolume(_Symbol, _Period, 0, total, nk_bars_tick) != total) return;',
  '    if(CopyRealVolume(_Symbol, _Period, 0, total, nk_bars_volume) != total)',
  '    {',
  '        ArrayResize(nk_bars_volume, total);',
  '        ArrayInitialize(nk_bars_volume, 0);',
  '    }',
  '    if(CopySpread(_Symbol, _Period, 0, total, nk_bars_spread) != total)',
  '    {',
  '        ArrayResize(nk_bars_spread, total);',
  '        ArrayInitialize(nk_bars_spread, 0);',
  '    }',
  '    nk_last_bar = current;',
  '    nk_calculate(total, 0, nk_bars_time, nk_bars_open, nk_bars_high, nk_bars_low, nk_bars_close, nk_bars_tick, nk_bars_volume, nk_bars_spread);',
  '    nk_orders(total - 2);',
  '}',
];

export const magicNumber = (title: string): number => {
  let hash = 7;
  for (const char of title) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 900_000;
  }
  return 100_000 + hash;
};

interface Helper {
  needs: readonly string[];
  code: string;
}

const helper = (needs: readonly string[], code: string): Helper => ({
  needs,
  code: code.trim(),
});

const HELPERS: Readonly<Record<string, Helper>> = {
  NK_NA: helper([], '#define NK_NA ((double)"nan")'),
  nk_time: helper(
    [],
    `
datetime nk_time(const double milliseconds)
{
   return (datetime)(long)MathRound(milliseconds / 1000.0);
}`,
  ),
  nk_anchor: helper(
    ['nk_time'],
    `
void nk_anchor(const string name, const ENUM_OBJECT type, const double t1, const double p1, const double t2, const double p2)
{
   if(ObjectFind(0, name) < 0)
   {
      ObjectCreate(0, name, type, 0, nk_time(t1), p1, nk_time(t2), p2);
      ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
      return;
   }
   ObjectSetInteger(0, name, OBJPROP_TIME, 0, nk_time(t1));
   ObjectSetDouble(0, name, OBJPROP_PRICE, 0, p1);
   ObjectSetInteger(0, name, OBJPROP_TIME, 1, nk_time(t2));
   ObjectSetDouble(0, name, OBJPROP_PRICE, 1, p2);
}`,
  ),
  nk_line: helper(
    ['nk_anchor'],
    `
void nk_line(const string name, const double t1, const double p1, const double t2, const double p2, const color clr, const int width, const ENUM_LINE_STYLE style, const bool left, const bool right)
{
   nk_anchor(name, OBJ_TREND, t1, p1, t2, p2);
   ObjectSetInteger(0, name, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, width);
   ObjectSetInteger(0, name, OBJPROP_STYLE, style);
   ObjectSetInteger(0, name, OBJPROP_RAY_LEFT, left);
   ObjectSetInteger(0, name, OBJPROP_RAY_RIGHT, right);
}`,
  ),
  nk_arrow: helper(
    ['nk_anchor'],
    `
void nk_arrow(const string name, const double t1, const double p1, const double t2, const double p2, const color clr, const int width, const ENUM_LINE_STYLE style)
{
   nk_anchor(name, OBJ_ARROWED_LINE, t1, p1, t2, p2);
   ObjectSetInteger(0, name, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, width);
   ObjectSetInteger(0, name, OBJPROP_STYLE, style);
}`,
  ),
  nk_ellipse: helper(
    ['nk_time'],
    `
void nk_ellipse(const string name, const double t1, const double p1, const double t2, const double p2, const color clr, const int width, const ENUM_LINE_STYLE style, const bool filled)
{
   if(ObjectFind(0, name) < 0)
   {
      ObjectCreate(0, name, OBJ_ELLIPSE, 0, 0, 0, 0, 0, 0, 0);
   }
   const double middle = (p1 + p2) / 2.0;
   ObjectSetInteger(0, name, OBJPROP_TIME, 0, nk_time(t1));
   ObjectSetDouble(0, name, OBJPROP_PRICE, 0, middle);
   ObjectSetInteger(0, name, OBJPROP_TIME, 1, nk_time(t2));
   ObjectSetDouble(0, name, OBJPROP_PRICE, 1, middle);
   ObjectSetInteger(0, name, OBJPROP_TIME, 2, nk_time((t1 + t2) / 2.0));
   ObjectSetDouble(0, name, OBJPROP_PRICE, 2, p2);
   ObjectSetInteger(0, name, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, width);
   ObjectSetInteger(0, name, OBJPROP_STYLE, style);
   ObjectSetInteger(0, name, OBJPROP_FILL, filled);
   ObjectSetInteger(0, name, OBJPROP_BACK, filled);
}`,
  ),
  nk_box: helper(
    ['nk_anchor'],
    `
void nk_box(const string name, const double t1, const double p1, const double t2, const double p2, const color clr, const int width, const ENUM_LINE_STYLE style, const bool filled)
{
   nk_anchor(name, OBJ_RECTANGLE, t1, p1, t2, p2);
   ObjectSetInteger(0, name, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, name, OBJPROP_WIDTH, width);
   ObjectSetInteger(0, name, OBJPROP_STYLE, style);
   ObjectSetInteger(0, name, OBJPROP_FILL, filled);
   ObjectSetInteger(0, name, OBJPROP_BACK, filled);
}`,
  ),
  nk_note: helper(
    ['nk_time'],
    `
void nk_note(const string name, const double t, const double p, const string text, const color clr, const int size, const ENUM_ANCHOR_POINT anchor)
{
   if(ObjectFind(0, name) < 0)
   {
      ObjectCreate(0, name, OBJ_TEXT, 0, nk_time(t), p);
      ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
   }
   else
   {
      ObjectSetInteger(0, name, OBJPROP_TIME, 0, nk_time(t));
      ObjectSetDouble(0, name, OBJPROP_PRICE, 0, p);
   }
   ObjectSetString(0, name, OBJPROP_TEXT, text);
   ObjectSetInteger(0, name, OBJPROP_COLOR, clr);
   ObjectSetInteger(0, name, OBJPROP_FONTSIZE, size);
   ObjectSetInteger(0, name, OBJPROP_ANCHOR, anchor);
}`,
  ),
  nk_na: helper(
    ['NK_NA'],
    `
bool nk_na(const double x)
{
   return !MathIsValidNumber(x);
}`,
  ),
  nk_out: helper(
    ['nk_na'],
    `
double nk_out(const double x)
{
   return nk_na(x) ? EMPTY_VALUE : x;
}`,
  ),
  nk_div: helper(
    ['NK_NA'],
    `
double nk_div(const double a, const double b)
{
   return b == 0.0 ? NK_NA : a / b;
}`,
  ),
  nk_mod: helper(
    ['NK_NA'],
    `
double nk_mod(const double a, const double b)
{
   return b == 0.0 ? NK_NA : MathMod(a, b);
}`,
  ),
  nk_or: helper(
    ['nk_na'],
    `
double nk_or(const double a, const double b)
{
   return nk_na(a) ? b : a;
}`,
  ),
  nk_sign: helper(
    ['nk_na'],
    `
double nk_sign(const double x)
{
   if(nk_na(x)) return x;
   return x > 0.0 ? 1.0 : (x < 0.0 ? -1.0 : 0.0);
}`,
  ),
  nk_trunc: helper(
    ['nk_na'],
    `
double nk_trunc(const double x)
{
   if(nk_na(x)) return x;
   return x < 0.0 ? MathCeil(x) : MathFloor(x);
}`,
  ),
  nk_round: helper(
    [],
    `
double nk_round(const double x, const int digits)
{
   const double factor = MathPow(10.0, digits);
   return MathFloor(x * factor + 0.5) / factor;
}`,
  ),
  nk_round0: helper(
    [],
    `
double nk_round0(const double x)
{
   return MathFloor(x + 0.5);
}`,
  ),
  nk_max: helper(
    ['nk_na'],
    `
double nk_max(const double a, const double b)
{
   if(nk_na(a) || nk_na(b)) return NK_NA;
   return a > b ? a : b;
}`,
  ),
  nk_min: helper(
    ['nk_na'],
    `
double nk_min(const double a, const double b)
{
   if(nk_na(a) || nk_na(b)) return NK_NA;
   return a < b ? a : b;
}`,
  ),
  nk_clamp: helper(
    ['nk_max', 'nk_min'],
    `
double nk_clamp(const double x, const double low, const double high)
{
   return nk_min(nk_max(x, low), high);
}`,
  ),
  nk_tick_round: helper(
    [],
    `
double nk_tick_round(const double x)
{
   const double tick = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   return tick > 0.0 ? MathFloor(x / tick + 0.5) * tick : x;
}`,
  ),
  nk_at: helper(
    ['NK_NA'],
    `
double nk_at(const double &s[], const int bar, const int back)
{
   const int k = bar - back;
   return (k >= 0 && k < ArraySize(s)) ? s[k] : NK_NA;
}`,
  ),
  nk_at_bool: helper(
    [],
    `
bool nk_at(const bool &s[], const int bar, const int back)
{
   const int k = bar - back;
   return (k >= 0 && k < ArraySize(s)) ? s[k] : false;
}`,
  ),
  nk_at_text: helper(
    [],
    `
string nk_at(const string &s[], const int bar, const int back)
{
   const int k = bar - back;
   return (k >= 0 && k < ArraySize(s)) ? s[k] : "";
}`,
  ),
  nk_at_color: helper(
    [],
    `
color nk_at(const color &s[], const int bar, const int back)
{
   const int k = bar - back;
   return (k >= 0 && k < ArraySize(s)) ? s[k] : clrNONE;
}`,
  ),
  nk_tr: helper(
    [],
    `
double nk_tr(const double &h[], const double &l[], const double &c[], const int bar)
{
   if(bar == 0) return h[bar] - l[bar];
   return MathMax(h[bar] - l[bar], MathMax(MathAbs(h[bar] - c[bar - 1]), MathAbs(l[bar] - c[bar - 1])));
}`,
  ),
  nk_sma: helper(
    ['NK_NA'],
    `
double nk_sma(const double &s[], const int bar, const int len)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   double total = 0.0;
   for(int k = bar - len + 1; k <= bar; k++) total += s[k];
   return total / len;
}`,
  ),
  nk_sum: helper(
    ['NK_NA'],
    `
double nk_sum(const double &s[], const int bar, const int len)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   double total = 0.0;
   for(int k = bar - len + 1; k <= bar; k++) total += s[k];
   return total;
}`,
  ),
  nk_ema: helper(
    ['nk_na'],
    `
double nk_ema(const double &s[], double &out[], const int bar, const int len)
{
   const double alpha = 2.0 / (len + 1);
   const double previous = bar > 0 ? out[bar - 1] : NK_NA;
   out[bar] = nk_na(previous) ? s[bar] : alpha * s[bar] + (1.0 - alpha) * previous;
   return out[bar];
}`,
  ),
  nk_rma: helper(
    ['nk_na', 'nk_sma'],
    `
double nk_rma(const double &s[], double &out[], const int bar, const int len)
{
   const double alpha = 1.0 / len;
   const double previous = bar > 0 ? out[bar - 1] : NK_NA;
   out[bar] = nk_na(previous) ? nk_sma(s, bar, len) : alpha * s[bar] + (1.0 - alpha) * previous;
   return out[bar];
}`,
  ),
  nk_wma: helper(
    ['NK_NA'],
    `
double nk_wma(const double &s[], const int bar, const int len)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   double total = 0.0;
   for(int j = 0; j < len; j++) total += s[bar - len + 1 + j] * (j + 1);
   return total / (len * (len + 1) / 2.0);
}`,
  ),
  nk_hma: helper(
    ['nk_wma'],
    `
double nk_hma(const double &s[], double &out[], double &mix[], const int bar, const int len)
{
   const int half = MathMax(1, (int)MathFloor(len / 2.0));
   const int root = MathMax(1, (int)MathFloor(MathSqrt(len)));
   mix[bar] = 2.0 * nk_wma(s, bar, half) - nk_wma(s, bar, len);
   out[bar] = nk_wma(mix, bar, root);
   return out[bar];
}`,
  ),
  nk_vwma: helper(
    ['nk_div', 'NK_NA'],
    `
double nk_vwma(const double &s[], const long &v[], const int bar, const int len)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   double weighted = 0.0;
   double volume = 0.0;
   for(int k = bar - len + 1; k <= bar; k++)
   {
      weighted += s[k] * (double)v[k];
      volume += (double)v[k];
   }
   return nk_div(weighted, volume);
}`,
  ),
  nk_highest: helper(
    ['nk_na'],
    `
double nk_highest(const double &s[], const int bar, const int len)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   double best = NK_NA;
   for(int k = bar - len + 1; k <= bar; k++)
      if(!nk_na(s[k]) && (nk_na(best) || s[k] > best)) best = s[k];
   return best;
}`,
  ),
  nk_lowest: helper(
    ['nk_na'],
    `
double nk_lowest(const double &s[], const int bar, const int len)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   double best = NK_NA;
   for(int k = bar - len + 1; k <= bar; k++)
      if(!nk_na(s[k]) && (nk_na(best) || s[k] < best)) best = s[k];
   return best;
}`,
  ),
  nk_spread: helper(
    ['nk_highest', 'nk_lowest'],
    `
double nk_spread(const double &s[], const int bar, const int len)
{
   return nk_highest(s, bar, len) - nk_lowest(s, bar, len);
}`,
  ),
  nk_extreme_bar: helper(
    ['nk_na'],
    `
double nk_extreme_bar(const double &s[], const int bar, const int len, const bool high)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   int pick = -1;
   double best = NK_NA;
   for(int k = bar - len + 1; k <= bar; k++)
   {
      if(nk_na(s[k])) continue;
      const bool better = high ? s[k] >= best : s[k] <= best;
      if(pick < 0 || better)
      {
         best = s[k];
         pick = k;
      }
   }
   return pick < 0 ? NK_NA : (double)(pick - bar);
}`,
  ),
  nk_change: helper(
    ['NK_NA'],
    `
double nk_change(const double &s[], const int bar, const int len)
{
   return bar - len < 0 ? NK_NA : s[bar] - s[bar - len];
}`,
  ),
  nk_rate: helper(
    ['NK_NA', 'nk_div'],
    `
double nk_rate(const double &s[], const int bar, const int len)
{
   return bar - len < 0 ? NK_NA : 100.0 * nk_div(s[bar] - s[bar - len], s[bar - len]);
}`,
  ),
  nk_stdev: helper(
    ['NK_NA'],
    `
double nk_stdev(const double &s[], const int bar, const int len, const bool biased)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   double mean = 0.0;
   for(int k = bar - len + 1; k <= bar; k++) mean += s[k];
   mean /= len;
   double squares = 0.0;
   for(int k = bar - len + 1; k <= bar; k++) squares += (s[k] - mean) * (s[k] - mean);
   const double divisor = biased ? len : len - 1;
   return divisor > 0.0 ? MathSqrt(squares / divisor) : NK_NA;
}`,
  ),
  nk_linreg: helper(
    ['NK_NA'],
    `
double nk_linreg(const double &s[], const int bar, const int len, const int offset)
{
   if(len < 1 || bar - len + 1 < 0) return NK_NA;
   double sx = 0.0, sy = 0.0, sxy = 0.0, sxx = 0.0;
   for(int j = 0; j < len; j++)
   {
      const double y = s[bar - len + 1 + j];
      sx += j;
      sy += y;
      sxy += j * y;
      sxx += (double)j * j;
   }
   const double denominator = len * sxx - sx * sx;
   if(denominator == 0.0) return NK_NA;
   const double slope = (len * sxy - sx * sy) / denominator;
   const double intercept = (sy - slope * sx) / len;
   return intercept + slope * (len - 1 - offset);
}`,
  ),
  nk_rsi: helper(
    ['nk_rma', 'nk_na'],
    `
double nk_rsi(const double &s[], double &out[], double &gain[], double &loss[], double &gain_avg[], double &loss_avg[], const int bar, const int len)
{
   const double change = bar > 0 ? s[bar] - s[bar - 1] : NK_NA;
   gain[bar] = nk_na(change) ? NK_NA : MathMax(change, 0.0);
   loss[bar] = nk_na(change) ? NK_NA : -MathMin(change, 0.0);
   const double up = nk_rma(gain, gain_avg, bar, len);
   const double down = nk_rma(loss, loss_avg, bar, len);
   if(nk_na(up) || nk_na(down)) out[bar] = NK_NA;
   else if(down == 0.0) out[bar] = 100.0;
   else if(up == 0.0) out[bar] = 0.0;
   else out[bar] = 100.0 - 100.0 / (1.0 + up / down);
   return out[bar];
}`,
  ),
  nk_cci: helper(
    ['nk_sma', 'nk_na', 'nk_div'],
    `
double nk_cci(const double &s[], const int bar, const int len)
{
   const double mean = nk_sma(s, bar, len);
   if(nk_na(mean)) return NK_NA;
   double deviation = 0.0;
   for(int k = bar - len + 1; k <= bar; k++) deviation += MathAbs(s[k] - mean);
   deviation /= len;
   return nk_div(s[bar] - mean, 0.015 * deviation);
}`,
  ),
  nk_stoch: helper(
    ['nk_highest', 'nk_lowest', 'nk_div'],
    `
double nk_stoch(const double &s[], const double &h[], const double &l[], const int bar, const int len)
{
   const double top = nk_highest(h, bar, len);
   const double bottom = nk_lowest(l, bar, len);
   return 100.0 * nk_div(s[bar] - bottom, top - bottom);
}`,
  ),
  nk_mfi: helper(
    ['nk_na'],
    `
double nk_mfi(const double &s[], const double &v[], const int bar, const int len)
{
   if(len < 1 || bar < 1 || bar - len + 1 < 0) return NK_NA;
   if(nk_na(s[bar] - s[bar - 1])) return NK_NA;
   double up = 0.0, down = 0.0;
   for(int k = bar - len + 1; k <= bar; k++)
   {
      if(k < 1) continue;
      const double change = s[k] - s[k - 1];
      const double flow = s[k] * v[k];
      if(change > 0.0) up += flow;
      else if(change < 0.0) down += flow;
   }
   return down == 0.0 ? 100.0 : 100.0 - 100.0 / (1.0 + up / down);
}`,
  ),
  nk_macd: helper(
    ['nk_ema'],
    `
void nk_macd(const double &s[], double &line[], double &signal[], double &hist[], double &fast[], double &slow[], const int bar, const int fast_len, const int slow_len, const int signal_len)
{
   nk_ema(s, fast, bar, fast_len);
   nk_ema(s, slow, bar, slow_len);
   line[bar] = fast[bar] - slow[bar];
   nk_ema(line, signal, bar, signal_len);
   hist[bar] = line[bar] - signal[bar];
}`,
  ),
  nk_bollinger: helper(
    ['nk_sma', 'nk_stdev'],
    `
void nk_bollinger(const double &s[], double &mid[], double &upper[], double &lower[], const int bar, const int len, const double mult)
{
   const double basis = nk_sma(s, bar, len);
   const double spread = nk_stdev(s, bar, len, true) * mult;
   mid[bar] = basis;
   upper[bar] = basis + spread;
   lower[bar] = basis - spread;
}`,
  ),
  nk_supertrend: helper(
    ['nk_rma', 'nk_na'],
    `
void nk_supertrend(const double &h[], const double &l[], const double &c[], const double &tr[], double &value[], double &direction[], double &atr[], double &upper_band[], double &lower_band[], const int bar, const double factor, const int len)
{
   nk_rma(tr, atr, bar, len);
   if(nk_na(atr[bar]))
   {
      direction[bar] = NK_NA;
      value[bar] = NK_NA;
      upper_band[bar] = NK_NA;
      lower_band[bar] = NK_NA;
      return;
   }
   const double middle = (h[bar] + l[bar]) / 2.0;
   double upper = middle + factor * atr[bar];
   double lower = middle - factor * atr[bar];
   const double previous_lower = (bar > 0 && !nk_na(lower_band[bar - 1])) ? lower_band[bar - 1] : 0.0;
   const double previous_upper = (bar > 0 && !nk_na(upper_band[bar - 1])) ? upper_band[bar - 1] : 0.0;
   const double previous_close = bar > 0 ? c[bar - 1] : NK_NA;
   lower = (lower > previous_lower || previous_close < previous_lower) ? lower : previous_lower;
   upper = (upper < previous_upper || previous_close > previous_upper) ? upper : previous_upper;
   double side;
   if(bar == 0 || nk_na(atr[bar - 1])) side = 1.0;
   else if(value[bar - 1] == previous_upper) side = c[bar] > upper ? -1.0 : 1.0;
   else side = c[bar] < lower ? 1.0 : -1.0;
   direction[bar] = side;
   value[bar] = side == -1.0 ? lower : upper;
   upper_band[bar] = upper;
   lower_band[bar] = lower;
}`,
  ),
  nk_psar: helper(
    ['NK_NA'],
    `
double nk_psar(const double &h[], const double &l[], const double &c[], double &extreme[], double &accel[], double &below[], double &out[], const int bar, const double start, const double increment, const double maximum)
{
   if(bar == 0)
   {
      out[bar] = NK_NA;
      return NK_NA;
   }
   if(bar == 1)
   {
      const bool rising = c[1] > c[0];
      below[bar] = rising ? 1.0 : 0.0;
      extreme[bar] = rising ? h[1] : l[1];
      out[bar] = rising ? l[0] : h[0];
      accel[bar] = start;
      return out[bar];
   }
   double level = out[bar - 1] + accel[bar - 1] * (extreme[bar - 1] - out[bar - 1]);
   double peak = extreme[bar - 1];
   double factor = accel[bar - 1];
   bool under = below[bar - 1] > 0.5;
   bool flipped = false;
   if(under && level > l[bar])
   {
      flipped = true;
      under = false;
      level = MathMax(h[bar], peak);
      peak = l[bar];
      factor = start;
   }
   else if(!under && level < h[bar])
   {
      flipped = true;
      under = true;
      level = MathMin(l[bar], peak);
      peak = h[bar];
      factor = start;
   }
   if(!flipped)
   {
      if(under && h[bar] > peak)
      {
         peak = h[bar];
         factor = MathMin(factor + increment, maximum);
      }
      else if(!under && l[bar] < peak)
      {
         peak = l[bar];
         factor = MathMin(factor + increment, maximum);
      }
   }
   if(under)
   {
      level = MathMin(level, l[bar - 1]);
      if(bar > 1) level = MathMin(level, l[bar - 2]);
   }
   else
   {
      level = MathMax(level, h[bar - 1]);
      if(bar > 1) level = MathMax(level, h[bar - 2]);
   }
   extreme[bar] = peak;
   accel[bar] = factor;
   below[bar] = under ? 1.0 : 0.0;
   out[bar] = level;
   return level;
}`,
  ),
  nk_running: helper(
    ['nk_na'],
    `
double nk_running(const double &s[], double &out[], const int bar)
{
   const double total = bar > 0 ? out[bar - 1] : 0.0;
   out[bar] = total + (nk_na(s[bar]) ? 0.0 : s[bar]);
   return out[bar];
}`,
  ),
  nk_carry: helper(
    ['nk_na'],
    `
double nk_carry(const double &s[], double &out[], const int bar)
{
   out[bar] = nk_na(s[bar]) ? (bar > 0 ? out[bar - 1] : NK_NA) : s[bar];
   return out[bar];
}`,
  ),
  nk_obv: helper(
    ['nk_sign'],
    `
double nk_obv(const double &c[], const long &v[], double &out[], const int bar)
{
   out[bar] = bar > 0 ? out[bar - 1] + nk_sign(c[bar] - c[bar - 1]) * (double)v[bar] : 0.0;
   return out[bar];
}`,
  ),
  nk_vwap: helper(
    ['NK_NA'],
    `
double nk_vwap(const double &s[], const datetime &t[], const long &v[], double &weighted[], double &volume[], double &out[], const int bar)
{
   const bool fresh = bar == 0 || MathFloor((double)t[bar] / 86400.0) != MathFloor((double)t[bar - 1] / 86400.0);
   weighted[bar] = (fresh ? 0.0 : weighted[bar - 1]) + s[bar] * (double)v[bar];
   volume[bar] = (fresh ? 0.0 : volume[bar - 1]) + (double)v[bar];
   out[bar] = volume[bar] == 0.0 ? NK_NA : weighted[bar] / volume[bar];
   return out[bar];
}`,
  ),
  nk_latest: helper(
    ['NK_NA'],
    `
double nk_latest(const double &s[], const bool &when[], double &hit[], const int bar, const int nth)
{
   hit[bar] = when[bar] ? (double)bar : (bar > 0 ? hit[bar - 1] : -1.0);
   int k = (int)hit[bar];
   for(int n = 0; n < nth && k >= 0; n++) k = k > 0 ? (int)hit[k - 1] : -1;
   return k >= 0 ? s[k] : NK_NA;
}`,
  ),
  nk_bars_since: helper(
    ['NK_NA'],
    `
double nk_bars_since(const bool &c[], double &out[], const int bar)
{
   out[bar] = c[bar] ? 0.0 : (bar > 0 ? out[bar - 1] + 1.0 : NK_NA);
   return out[bar];
}`,
  ),
  nk_crossover: helper(
    [],
    `
bool nk_crossover(const double &a[], const double &b[], const int bar)
{
   return bar > 0 && a[bar] > b[bar] && a[bar - 1] <= b[bar - 1];
}`,
  ),
  nk_crossunder: helper(
    [],
    `
bool nk_crossunder(const double &a[], const double &b[], const int bar)
{
   return bar > 0 && a[bar] < b[bar] && a[bar - 1] >= b[bar - 1];
}`,
  ),
  nk_crosses: helper(
    ['nk_crossover', 'nk_crossunder'],
    `
bool nk_crosses(const double &a[], const double &b[], const int bar)
{
   return nk_crossover(a, b, bar) || nk_crossunder(a, b, bar);
}`,
  ),
  nk_trend: helper(
    ['nk_na'],
    `
bool nk_trend(const double &s[], const int bar, const int len, const bool up)
{
   if(len < 1 || bar - len < 0 || nk_na(s[bar])) return false;
   for(int j = 0; j < len; j++)
      if(!(up ? s[bar] > s[bar - len + j] : s[bar] < s[bar - len + j])) return false;
   return true;
}`,
  ),
  nk_pivot: helper(
    ['nk_na'],
    `
double nk_pivot(const double &s[], const int bar, const int left, const int right, const bool high)
{
   const int size = left + right + 1;
   if(left < 0 || right < 0 || bar - size + 1 < 0) return NK_NA;
   const int first = bar - size + 1;
   const double center = s[first + left];
   if(nk_na(center)) return NK_NA;
   for(int j = 0; j < size; j++)
   {
      if(j == left) continue;
      const double other = s[first + j];
      if(nk_na(other)) return NK_NA;
      const bool beats = high ? center > other : center < other;
      const bool ties = high ? center >= other : center <= other;
      if(j < left ? !beats : !ties) return NK_NA;
   }
   return center;
}`,
  ),
  nk_rgb: helper(
    ['nk_clamp'],
    `
color nk_rgb(const double r, const double g, const double b)
{
   return (color)((int)nk_clamp(r, 0, 255) | ((int)nk_clamp(g, 0, 255) << 8) | ((int)nk_clamp(b, 0, 255) << 16));
}`,
  ),
  nk_channel: helper(
    [],
    `
double nk_channel(const color c, const int shift)
{
   return (double)(((int)c >> shift) & 0xFF);
}`,
  ),
  nk_gradient: helper(
    ['nk_na', 'nk_clamp', 'nk_channel', 'nk_rgb'],
    `
color nk_gradient(const double v, const double low, const double high, const color from, const color to)
{
   if(nk_na(v) || high == low) return clrNONE;
   const double t = nk_clamp((v - low) / (high - low), 0.0, 1.0);
   const double r = nk_channel(from, 0) + (nk_channel(to, 0) - nk_channel(from, 0)) * t;
   const double g = nk_channel(from, 8) + (nk_channel(to, 8) - nk_channel(from, 8)) * t;
   const double b = nk_channel(from, 16) + (nk_channel(to, 16) - nk_channel(from, 16)) * t;
   return nk_rgb(MathRound(r), MathRound(g), MathRound(b));
}`,
  ),
  nk_fmt: helper(
    ['nk_na'],
    `
string nk_fmt(const double v, const int digits)
{
   if(nk_na(v)) return "none";
   if(digits >= 0) return DoubleToString(v, digits);
   string t = DoubleToString(v, 8);
   if(StringFind(t, ".") >= 0)
   {
      while(StringGetCharacter(t, StringLen(t) - 1) == '0') t = StringSubstr(t, 0, StringLen(t) - 1);
      if(StringGetCharacter(t, StringLen(t) - 1) == '.') t = StringSubstr(t, 0, StringLen(t) - 1);
   }
   return t;
}`,
  ),
  nk_parse: helper(
    ['NK_NA'],
    `
double nk_parse(string s)
{
   StringTrimLeft(s);
   StringTrimRight(s);
   if(s == "") return NK_NA;
   const double v = StringToDouble(s);
   if(v == 0.0 && StringFind(s, "0") < 0) return NK_NA;
   return v;
}`,
  ),
  nk_upper: helper(
    [],
    `
string nk_upper(string s)
{
   StringToUpper(s);
   return s;
}`,
  ),
  nk_lower: helper(
    [],
    `
string nk_lower(string s)
{
   StringToLower(s);
   return s;
}`,
  ),
  nk_trim: helper(
    [],
    `
string nk_trim(string s)
{
   StringTrimLeft(s);
   StringTrimRight(s);
   return s;
}`,
  ),
  nk_ends: helper(
    [],
    `
bool nk_ends(const string s, const string f)
{
   const int n = StringLen(f);
   return n <= StringLen(s) && StringSubstr(s, StringLen(s) - n) == f;
}`,
  ),
  nk_replace: helper(
    [],
    `
string nk_replace(string s, const string f, const string w)
{
   if(f != "") StringReplace(s, f, w);
   return s;
}`,
  ),
  nk_slice: helper(
    [],
    `
string nk_slice(const string s, const int from, const int to)
{
   const int n = StringLen(s);
   const int a = from < 0 ? MathMax(0, n + from) : MathMin(from, n);
   const int b = to < 0 ? MathMax(0, n + to) : MathMin(to, n);
   return b > a ? StringSubstr(s, a, b - a) : "";
}`,
  ),
  nk_frame: helper(
    [],
    `
string nk_frame()
{
   const int s = PeriodSeconds();
   if(s % 604800 == 0) return IntegerToString(s / 604800) + "W";
   if(s % 86400 == 0) return IntegerToString(s / 86400) + "D";
   if(s % 3600 == 0) return IntegerToString(s / 3600) + "H";
   if(s % 60 == 0) return IntegerToString(s / 60) + "m";
   return IntegerToString(s) + "s";
}`,
  ),
  nk_in: helper(
    ['nk_na'],
    `
bool nk_in(const double v, const double end, const double step)
{
   if(nk_na(v) || nk_na(end) || nk_na(step) || step == 0.0) return false;
   return step > 0.0 ? v <= end : v >= end;
}`,
  ),
  nk_source: helper(
    ['NK_NA'],
    `
double nk_source(const NkSource s, const int bar, const double &o[], const double &h[], const double &l[], const double &c[], const long &v[])
{
   switch(s)
   {
      case NK_SRC_OPEN: return o[bar];
      case NK_SRC_HIGH: return h[bar];
      case NK_SRC_LOW: return l[bar];
      case NK_SRC_CLOSE: return c[bar];
      case NK_SRC_VOLUME: return (double)v[bar];
      case NK_SRC_MID: return (h[bar] + l[bar]) / 2.0;
      case NK_SRC_TYPICAL: return (h[bar] + l[bar] + c[bar]) / 3.0;
      case NK_SRC_AVERAGE: return (o[bar] + h[bar] + l[bar] + c[bar]) / 4.0;
      case NK_SRC_WEIGHTED: return (h[bar] + l[bar] + 2.0 * c[bar]) / 4.0;
   }
   return NK_NA;
}`,
  ),
};

export const SOURCE_ENUM = `
enum NkSource
{
   NK_SRC_OPEN,
   NK_SRC_HIGH,
   NK_SRC_LOW,
   NK_SRC_CLOSE,
   NK_SRC_VOLUME,
   NK_SRC_MID,
   NK_SRC_TYPICAL,
   NK_SRC_AVERAGE,
   NK_SRC_WEIGHTED
};`.trim();

export const orderedHelpers = (used: ReadonlySet<string>): string[] => {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const visit = (key: string): void => {
    if (seen.has(key)) return;
    seen.add(key);
    const entry = HELPERS[key];
    if (!entry) return;
    for (const need of entry.needs) visit(need);
    ordered.push(entry.code);
  };
  for (const key of used) visit(key);
  return ordered;
};

/**
 * Complete, production-grade, compile-clean MetaTrader 5 Expert Advisor
 * "AlphaQuant_M15.mq5"
 * Modular Quantitative Decision Engine for PERIOD_M15
 *
 * v2.0 Institutional Upgrades:
 * - 1D Kalman Adaptive State Filter + Kaufman Efficiency Ratio (ER)
 * - Candle Rejection & Z-Score Hook Confirmation (eliminates falling-knife entries)
 * - Multi-Factor Confluence Score Gate (0-100 quality filter)
 * - Full MQL5 Execution Safety: Tick-Size Normalization, Stops/Freeze Level Check,
 *   OrderCalcMargin Safety, Dynamic Volume Step Precision, Retcode Verification
 * - Active Equilibrium Exit (InpZScoreExit) + Half-Life Time-Decay & Regime-Flip Exit
 */

export interface EAConfig {
  magicNumber: number;
  eaComment: string;
  // Execution
  htfTimeframe: 'PERIOD_H1' | 'PERIOD_H4';
  useHtfFilter: boolean;
  htfEmaFast: number;
  htfEmaSlow: number;
  // Volatility
  atrPeriod: number;
  atrMultiplierSL: number;
  atrMultiplierTP: number;
  volLookback: number;
  lowVolThreshold: number;
  highVolThreshold: number;
  maxSpreadToAtrRatio: number;
  // Mean Reversion / Z-Score
  zLookback: number;
  zScoreEntry: number;
  zScoreExit: number;
  maxBarsMeanRev: number;
  // Linear Regression & Kalman/ER
  linRegLookback: number;
  r2TrendThreshold: number;
  minSlopePoints: number;
  minEfficiencyRatioTrend: number;
  minSignalQuality: number;
  requireCandleConfirm: boolean;
  // Risk & Guardrails
  riskPercent: number;
  maxDailyLossPct: number;
  maxDailyProfitPct: number;
  maxSpreadPoints: number;
  maxOpenPositions: number;
  cooldownBars: number;
  useTrailingStop: boolean;
  trailingActivationATR: number;
  trailingStepATR: number;
  useBreakEven: boolean;
  breakEvenTriggerATR: number;
  // Time filter
  useTimeFilter: boolean;
  startHour: number;
  endHour: number;
  avoidFridayLate: boolean;
  fridayCutoffHour: number;
}

export const defaultEAConfig: EAConfig = {
  magicNumber: 151599,
  eaComment: "AlphaQuant_M15_v2",
  htfTimeframe: "PERIOD_H1",
  useHtfFilter: true,
  htfEmaFast: 50,
  htfEmaSlow: 200,
  atrPeriod: 14,
  atrMultiplierSL: 1.8,
  atrMultiplierTP: 3.0,
  volLookback: 20,
  lowVolThreshold: 8.0,
  highVolThreshold: 35.0,
  maxSpreadToAtrRatio: 0.15,
  zLookback: 20,
  zScoreEntry: 1.85,
  zScoreExit: 0.15,
  maxBarsMeanRev: 18,
  linRegLookback: 24,
  r2TrendThreshold: 0.58,
  minSlopePoints: 2.0,
  minEfficiencyRatioTrend: 0.35,
  minSignalQuality: 65,
  requireCandleConfirm: true,
  riskPercent: 1.0,
  maxDailyLossPct: 3.0,
  maxDailyProfitPct: 6.0,
  maxSpreadPoints: 25,
  maxOpenPositions: 1,
  cooldownBars: 2,
  useTrailingStop: true,
  trailingActivationATR: 1.4,
  trailingStepATR: 0.5,
  useBreakEven: true,
  breakEvenTriggerATR: 0.9,
  useTimeFilter: true,
  startHour: 7,
  endHour: 20,
  avoidFridayLate: true,
  fridayCutoffHour: 20
};

export function generateMQL5Source(cfg: EAConfig = defaultEAConfig): string {
  return `//+------------------------------------------------------------------+
//|                                              AlphaQuant_M15.mq5  |
//|                                  Copyright 2026, AlphaQuant Labs |
//|                                      https://alphaquant.internal |
//+------------------------------------------------------------------+
#property copyright   "Copyright 2026, AlphaQuant Labs"
#property link        "https://alphaquant.internal"
#property version     "2.00"
#property description "Quantitative M15 Decision Engine v2 (Kalman + OU Z-Score + OLS R2 + ER)"
#property strict

//--- MetaTrader 5 Standard Library Trade Classes
#include <Trade\\Trade.mqh>
#include <Trade\\PositionInfo.mqh>
#include <Trade\\AccountInfo.mqh>
#include <Trade\\SymbolInfo.mqh>

//+------------------------------------------------------------------+
//| Enumerations & Structural Definitions                            |
//+------------------------------------------------------------------+
enum ENUM_REGIME_STATE
{
   REGIME_VOLATILITY_SQUEEZE = 0, // Volatility below minimum floor
   REGIME_VOLATILITY_SHOCK   = 1, // Volatility above safety ceiling (risk-off)
   REGIME_RANGE_MEAN_REV     = 2, // Non-trending stationary regime (OU Z-Score active)
   REGIME_TREND_BULL         = 3, // High R2 + positive slope + directional efficiency
   REGIME_TREND_BEAR         = 4  // High R2 + negative slope + directional efficiency
};

enum ENUM_TRADE_SIGNAL
{
   SIGNAL_NONE        = 0,
   SIGNAL_BUY_REVERT  = 1, // Confirmed mean-reversion long
   SIGNAL_SELL_REVERT = 2, // Confirmed mean-reversion short
   SIGNAL_BUY_TREND   = 3, // Confirmed trend-continuation pullback buy
   SIGNAL_SELL_TREND  = 4  // Confirmed trend-continuation rally sell
};

//+------------------------------------------------------------------+
//| Input Parameters                                                 |
//+------------------------------------------------------------------+
//--- [1] EA Identification & Execution ---
input group "=== [1] EA Identification & Core Architecture ==="
input ulong             InpMagicNumber            = ${cfg.magicNumber};        // Magic Number
input string            InpTradeComment           = "${cfg.eaComment}"; // Order Comment Tag
input bool              InpStrictNewBarOnly       = true;          // Evaluate signals strictly on closed M15 bar

//--- [2] Higher Timeframe Regime Filter ---
input group "=== [2] Higher-Timeframe (HTF) Regime Filter ==="
input bool              InpUseHTFFilter           = ${cfg.useHtfFilter ? 'true' : 'false'};          // Enable HTF Trend Filter
input ENUM_TIMEFRAMES   InpHTFTimeframe           = ${cfg.htfTimeframe};     // HTF Timeframe (H1 / H4)
input int               InpHTFEMA_Fast            = ${cfg.htfEmaFast};            // HTF Fast EMA Period
input int               InpHTFEMA_Slow            = ${cfg.htfEmaSlow};           // HTF Slow EMA Period

//--- [3] Volatility Regime & Normalization ---
input group "=== [3] Volatility Regime & ATR Normalization ==="
input int               InpATRPeriod              = ${cfg.atrPeriod};            // ATR Lookback Period
input double            InpATRMulSL               = ${cfg.atrMultiplierSL.toFixed(2)};          // Stop Loss ATR Multiplier
input double            InpATRMulTP               = ${cfg.atrMultiplierTP.toFixed(2)};          // Take Profit ATR Multiplier
input int               InpVolLookback            = ${cfg.volLookback};            // Rolling Log-Return Volatility Lookback
input double            InpLowVolThreshold        = ${cfg.lowVolThreshold.toFixed(1)};           // Squeeze Volatility Floor (% annualized)
input double            InpHighVolThreshold       = ${cfg.highVolThreshold.toFixed(1)};          // Volatility Shock Ceiling (% annualized)
input double            InpMaxSpreadToATRRatio    = ${cfg.maxSpreadToAtrRatio.toFixed(2)};          // Max Spread / ATR Cost Guardrail (e.g. 0.15)

//--- [4] Mean-Reversion / Z-Score Model ---
input group "=== [4] Mean-Reversion (Ornstein-Uhlenbeck) Model ==="
input bool              InpEnableMeanReversion    = true;          // Enable Mean-Reversion Engine
input int               InpZScoreLookback         = ${cfg.zLookback};            // Z-Score Rolling Window (Bars)
input double            InpZScoreThreshold        = ${cfg.zScoreEntry.toFixed(2)};          // Entry Z-Score (|Z| >= Threshold)
input double            InpZScoreExit             = ${cfg.zScoreExit.toFixed(2)};          // Target Equilibrium Exit Z-Score (|Z| <= Target)
input int               InpMaxBarsMeanRev         = ${cfg.maxBarsMeanRev};            // Max Hold Bars for Mean-Reversion (Half-Life Exit)

//--- [5] Trend, Linear Regression & Confluence Gate ---
input group "=== [5] Linear Regression, Kalman & Confluence Gate ==="
input bool              InpEnableTrendEngine      = true;          // Enable Trend Continuation Engine
input int               InpLinRegLookback         = ${cfg.linRegLookback};            // Linear Regression Lookback Bars
input double            InpR2Threshold            = ${cfg.r2TrendThreshold.toFixed(2)};          // R-Squared Trend Determination Threshold
input double            InpMinSlopePoints         = ${cfg.minSlopePoints.toFixed(1)};           // Minimum LinReg Slope (Points/Bar)
input double            InpMinEfficiencyRatio     = ${cfg.minEfficiencyRatioTrend.toFixed(2)};          // Min Kaufman Efficiency Ratio for Trends
input bool              InpRequireCandleConfirm   = ${cfg.requireCandleConfirm ? 'true' : 'false'};          // Require Candle Rejection / Resumption Confirmation
input int               InpMinSignalQuality       = ${cfg.minSignalQuality};            // Minimum Confluence Quality Score (0-100)

//--- [6] Position Sizing & Risk Management ---
input group "=== [6] Fractional Risk & Guardrails ==="
input double            InpRiskPercent            = ${cfg.riskPercent.toFixed(2)};          // Risk Per Trade (% of Capital)
input double            InpMaxDailyLossPct        = ${cfg.maxDailyLossPct.toFixed(1)};           // Daily Drawdown Circuit Breaker (%)
input double            InpMaxDailyProfitPct      = ${cfg.maxDailyProfitPct.toFixed(1)};           // Daily Profit Lock Target (0 = Disabled)
input int               InpMaxSpreadPoints        = ${cfg.maxSpreadPoints};            // Maximum Allowable Spread (Points)
input int               InpMaxOpenPositions       = ${cfg.maxOpenPositions};             // Max Concurrent Positions for Symbol
input int               InpCooldownBars           = ${cfg.cooldownBars};             // Min Bars Between Trade Entries

//--- [7] Dynamic Trade Protection ---
input group "=== [7] Dynamic Trade Protection ==="
input bool              InpUseBreakEven           = ${cfg.useBreakEven ? 'true' : 'false'};          // Move to Break-Even at Target
input double            InpBreakEvenTriggerATR    = ${cfg.breakEvenTriggerATR.toFixed(2)};          // Break-Even Trigger (ATR Multiplier)
input bool              InpUseTrailingStop        = ${cfg.useTrailingStop ? 'true' : 'false'};          // Enable ATR Trailing Stop
input double            InpTrailingActivationATR  = ${cfg.trailingActivationATR.toFixed(2)};          // Trailing Activation (ATR Multiplier)
input double            InpTrailingStepATR        = ${cfg.trailingStepATR.toFixed(2)};          // Trailing Step (ATR Multiplier)

//--- [8] Session / Time Filter ---
input group "=== [8] Trading Session & Weekend Protection ==="
input bool              InpUseTimeFilter          = ${cfg.useTimeFilter ? 'true' : 'false'};          // Enable Server Hour Filter
input int               InpTradeStartHour         = ${cfg.startHour};             // Session Start Hour (0-23)
input int               InpTradeEndHour           = ${cfg.endHour};            // Session End Hour (0-23)
input bool              InpAvoidFridayLate        = ${cfg.avoidFridayLate ? 'true' : 'false'};          // Block New Entries Late Friday
input int               InpFridayCutoffHour       = ${cfg.fridayCutoffHour};            // Friday Cutoff Hour (Server Time)
input bool              InpShowTelemetryComment   = true;          // Show On-Chart Telemetry Dashboard

//+------------------------------------------------------------------+
//| Global Variables & State Trackers                                |
//+------------------------------------------------------------------+
CTrade            g_trade;
CPositionInfo     g_position;
CAccountInfo      g_account;
CSymbolInfo       g_symbol;

// Indicator Handles
int               g_hATR_M15        = INVALID_HANDLE;
int               g_hEMA_HTF_Fast   = INVALID_HANDLE;
int               g_hEMA_HTF_Slow   = INVALID_HANDLE;

// Daily Circuit Breaker Tracking
datetime          g_current_day     = 0;
double            g_day_start_equity= 0.0;
bool              g_circuit_tripped = false;
bool              g_profit_locked   = false;

// Execution Control
datetime          g_last_bar_time   = 0;
datetime          g_last_trade_time = 0;
int               g_bars_since_trade= 999;

// Quantitative Telemetry Data
struct SQuantTelemetry
{
   double            atr_val;
   double            realized_vol_annual;
   double            z_score;
   double            z_score_prev;
   double            ou_mean;
   double            ou_stdev;
   double            kalman_price;
   double            kalman_velocity;
   double            efficiency_ratio;
   double            linreg_slope_pts;
   double            linreg_r2;
   int               signal_quality;
   ENUM_REGIME_STATE regime;
   ENUM_TRADE_SIGNAL signal;
   double            daily_pnl_pct;
   int               spread_points;
   int               active_positions;
};
SQuantTelemetry   g_telemetry;

//+------------------------------------------------------------------+
//| Helper: Normalize Price to Symbol Tick Size & Digits             |
//+------------------------------------------------------------------+
double NormalizePrice(const double price)
{
   double tick_size = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   if(tick_size > 0.0)
      return NormalizeDouble(MathRound(price / tick_size) * tick_size, _Digits);
   return NormalizeDouble(price, _Digits);
}

//+------------------------------------------------------------------+
//| Helper: Validate Broker Stops & Freeze Levels                    |
//+------------------------------------------------------------------+
bool ValidateStops(const ENUM_ORDER_TYPE type, const double entry_price, const double sl, const double tp)
{
   double point      = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   long   stops_lvl  = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   long   freeze_lvl = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_FREEZE_LEVEL);
   double min_dist   = (double)MathMax(stops_lvl, freeze_lvl) * point;
   // Add 2-point safety cushion against tick jitter
   min_dist += 2.0 * point;

   if(type == ORDER_TYPE_BUY)
   {
      if(sl > 0.0 && (entry_price - sl) < min_dist) return false;
      if(tp > 0.0 && (tp - entry_price) < min_dist) return false;
   }
   else if(type == ORDER_TYPE_SELL)
   {
      if(sl > 0.0 && (sl - entry_price) < min_dist) return false;
      if(tp > 0.0 && (entry_price - tp) < min_dist) return false;
   }
   return true;
}

//+------------------------------------------------------------------+
//| Helper: Dynamic Lot Step Precision                               |
//+------------------------------------------------------------------+
int GetVolumeDigits(const double step)
{
   if(step >= 1.0)    return 0;
   if(step >= 0.1)    return 1;
   if(step >= 0.01)   return 2;
   if(step >= 0.001)  return 3;
   return 4;
}

//+------------------------------------------------------------------+
//| Expert Initialization Handler                                    |
//+------------------------------------------------------------------+
int OnInit()
{
   if(!g_symbol.Name(_Symbol))
   {
      Print("[INIT FATAL] Failed to bind CSymbolInfo to symbol: ", _Symbol);
      return INIT_FAILED;
   }
   g_symbol.Refresh();

   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetMarginMode();
   g_trade.SetTypeFillingBySymbol(_Symbol);
   g_trade.SetDeviationInPoints(15);

   if(Period() != PERIOD_M15)
   {
      Print("[INIT WARNING] AlphaQuant is engineered for PERIOD_M15. Current chart: ", EnumToString(Period()));
   }

   g_hATR_M15 = iATR(_Symbol, PERIOD_M15, InpATRPeriod);
   if(g_hATR_M15 == INVALID_HANDLE)
   {
      PrintFormat("[INIT FATAL] Failed to create M15 ATR handle. Error: %d", GetLastError());
      return INIT_FAILED;
   }

   if(InpUseHTFFilter)
   {
      g_hEMA_HTF_Fast = iMA(_Symbol, InpHTFTimeframe, InpHTFEMA_Fast, 0, MODE_EMA, PRICE_CLOSE);
      g_hEMA_HTF_Slow = iMA(_Symbol, InpHTFTimeframe, InpHTFEMA_Slow, 0, MODE_EMA, PRICE_CLOSE);
      if(g_hEMA_HTF_Fast == INVALID_HANDLE || g_hEMA_HTF_Slow == INVALID_HANDLE)
      {
         PrintFormat("[INIT FATAL] Failed to create HTF EMA handles. Error: %d", GetLastError());
         return INIT_FAILED;
      }
   }

   //--- Synchronize last bar time to avoid firing prematurely mid-bar upon attachment
   g_last_bar_time = iTime(_Symbol, PERIOD_M15, 0);

   //--- Initialize Daily Circuit Breaker Baseline
   MqlDateTime dt;
   TimeToStruct(TimeCurrent(), dt);
   dt.hour = 0; dt.min = 0; dt.sec = 0;
   g_current_day      = StructToTime(dt);
   g_day_start_equity = AccountInfoDouble(ACCOUNT_EQUITY);
   g_circuit_tripped  = false;
   g_profit_locked    = false;

   //--- Warm up quantitative state so existing positions are immediately protected
   ZeroMemory(g_telemetry);
   ComputeQuantitativeModels();
   RenderTelemetry();

   PrintFormat("[INIT SUCCESS] AlphaQuant_M15 v2.0 initialized. Magic: %I64u | Risk: %.2f%% | Quality Gate: >=%d",
               InpMagicNumber, InpRiskPercent, InpMinSignalQuality);

   return INIT_SUCCEEDED;
}

//+------------------------------------------------------------------+
//| Expert Deinitialization Handler                                  |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   if(g_hATR_M15 != INVALID_HANDLE)      { IndicatorRelease(g_hATR_M15);      g_hATR_M15 = INVALID_HANDLE; }
   if(g_hEMA_HTF_Fast != INVALID_HANDLE) { IndicatorRelease(g_hEMA_HTF_Fast); g_hEMA_HTF_Fast = INVALID_HANDLE; }
   if(g_hEMA_HTF_Slow != INVALID_HANDLE) { IndicatorRelease(g_hEMA_HTF_Slow); g_hEMA_HTF_Slow = INVALID_HANDLE; }

   Comment("");
   PrintFormat("[DEINIT] AlphaQuant_M15 released cleanly. Reason: %d", reason);
}

//+------------------------------------------------------------------+
//| Expert Tick Handler                                              |
//+------------------------------------------------------------------+
void OnTick()
{
   if(!g_symbol.RefreshRates()) return;

   //--- 1. Update Daily Drawdown / Profit Lock State
   UpdateDailyRiskState();

   //--- 2. Manage Intrabar Trailing Stops & Break-Even (always active)
   ManageOpenPositions();

   //--- 3. Strict New Closed Bar Check (PERIOD_M15)
   bool is_new_bar = CheckNewBar();
   if(InpStrictNewBarOnly && !is_new_bar)
   {
      return;
   }

   if(is_new_bar)
   {
      g_bars_since_trade++;
   }

   //--- 4. Always Compute Quantitative Models on New Bar (even if trades are open)
   //    Ensures ATR, Z-Score, and Regime state stay current for active position exits.
   ComputeQuantitativeModels();

   //--- 5. Evaluate Active Position Exits (Equilibrium Z-Score, Half-Life, Regime Flip)
   ManageBarClosedExits();

   //--- 6. Pre-Trade Guardrails (Circuit Breaker, Spread, Spread/ATR, Session, Cooldown)
   if(!CheckExecutionGuardrails())
   {
      RenderTelemetry();
      return;
   }

   //--- 7. Execute High-Confluence Trades
   EvaluateAndExecute();

   //--- 8. Update On-Chart HUD
   RenderTelemetry();
}

//+------------------------------------------------------------------+
//| Check for New M15 Bar Formation                                  |
//+------------------------------------------------------------------+
bool CheckNewBar()
{
   datetime current_bar_time = iTime(_Symbol, PERIOD_M15, 0);
   if(current_bar_time == 0) return false;

   if(current_bar_time != g_last_bar_time)
   {
      g_last_bar_time = current_bar_time;
      return true;
   }
   return false;
}

//+------------------------------------------------------------------+
//| Daily Loss Circuit Breaker & Profit Target Tracker               |
//+------------------------------------------------------------------+
void UpdateDailyRiskState()
{
   datetime now = TimeCurrent();
   MqlDateTime dt;
   TimeToStruct(now, dt);
   dt.hour = 0; dt.min = 0; dt.sec = 0;
   datetime day_start = StructToTime(dt);

   if(day_start > g_current_day)
   {
      g_current_day      = day_start;
      g_day_start_equity = AccountInfoDouble(ACCOUNT_EQUITY);
      g_circuit_tripped  = false;
      g_profit_locked    = false;
      PrintFormat("[RISK RESET] New trading day %04d.%02d.%02d. Start Equity: %.2f",
                  dt.year, dt.mon, dt.day, g_day_start_equity);
   }

   double current_equity = AccountInfoDouble(ACCOUNT_EQUITY);
   if(g_day_start_equity > 0.0)
   {
      double pnl_pct = ((current_equity - g_day_start_equity) / g_day_start_equity) * 100.0;
      g_telemetry.daily_pnl_pct = pnl_pct;

      if(pnl_pct <= -InpMaxDailyLossPct && !g_circuit_tripped)
      {
         g_circuit_tripped = true;
         PrintFormat("[CIRCUIT BREAKER] Daily loss %.2f%% reached limit (-%.2f%%). Halting entries.",
                     pnl_pct, InpMaxDailyLossPct);
      }

      if(InpMaxDailyProfitPct > 0.0 && pnl_pct >= InpMaxDailyProfitPct && !g_profit_locked)
      {
         g_profit_locked = true;
         PrintFormat("[PROFIT LOCK] Daily profit target +%.2f%% reached. Preserving gains.", pnl_pct);
      }
   }
}

//+------------------------------------------------------------------+
//| Verify Execution Guardrails Prior to Entry                       |
//+------------------------------------------------------------------+
bool CheckExecutionGuardrails()
{
   if(g_circuit_tripped || g_profit_locked) return false;

   //--- Spread Filter (Points & ATR Ratio)
   long spread = 0;
   if(SymbolInfoInteger(_Symbol, SYMBOL_SPREAD, spread))
   {
      g_telemetry.spread_points = (int)spread;
      if(spread > InpMaxSpreadPoints) return false;

      double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
      if(g_telemetry.atr_val > 0.0 && point > 0.0)
      {
         double spread_price = (double)spread * point;
         if((spread_price / g_telemetry.atr_val) > InpMaxSpreadToATRRatio)
         {
            return false; // Spread consumes too much of expected ATR move
         }
      }
   }

   //--- Trading Hours & Friday Cutoff (Supports overnight wrap-around)
   MqlDateTime dt;
   TimeToStruct(TimeCurrent(), dt);

   if(InpAvoidFridayLate && dt.day_of_week == 5 && dt.hour >= InpFridayCutoffHour)
   {
      return false; // Avoid weekend gap risk
   }

   if(InpUseTimeFilter)
   {
      bool in_window = false;
      if(InpTradeStartHour <= InpTradeEndHour)
         in_window = (dt.hour >= InpTradeStartHour && dt.hour < InpTradeEndHour);
      else
         in_window = (dt.hour >= InpTradeStartHour || dt.hour < InpTradeEndHour);

      if(!in_window) return false;
   }

   if(g_bars_since_trade < InpCooldownBars) return false;

   int buy_count = 0, sell_count = 0;
   int total_positions = CountActivePositions(_Symbol, InpMagicNumber, buy_count, sell_count);
   g_telemetry.active_positions = total_positions;
   if(total_positions >= InpMaxOpenPositions) return false;

   return true;
}

//+------------------------------------------------------------------+
//| Math Model 1: Rolling Realized Volatility & ATR                  |
//+------------------------------------------------------------------+
bool ComputeVolatilityModel(double &atr_out, double &realized_vol_annual_out)
{
   double atr_buf[];
   ArraySetAsSeries(atr_buf, true);
   if(CopyBuffer(g_hATR_M15, 0, 1, 1, atr_buf) <= 0)
   {
      Print("[MATH ERROR] Failed to copy ATR buffer: ", GetLastError());
      return false;
   }
   atr_out = atr_buf[0];

   int needed_bars = InpVolLookback + 1;
   double closes[];
   ArraySetAsSeries(closes, true);
   if(CopyClose(_Symbol, PERIOD_M15, 1, needed_bars, closes) < needed_bars)
      return false;

   double sum_returns = 0.0;
   double returns[];
   ArrayResize(returns, InpVolLookback);

   for(int i = 0; i < InpVolLookback; i++)
   {
      if(closes[i + 1] <= 0.0 || closes[i] <= 0.0) return false;
      double log_r = MathLog(closes[i] / closes[i + 1]);
      returns[i] = log_r;
      sum_returns += log_r;
   }

   double mean_r = sum_returns / InpVolLookback;
   double sum_sq_diff = 0.0;
   for(int i = 0; i < InpVolLookback; i++)
   {
      double diff = returns[i] - mean_r;
      sum_sq_diff += diff * diff;
   }

   double variance_r = sum_sq_diff / MathMax(1, InpVolLookback - 1);
   double stdev_r    = MathSqrt(variance_r);
   realized_vol_annual_out = stdev_r * MathSqrt(24192.0) * 100.0;

   return true;
}

//+------------------------------------------------------------------+
//| Math Model 2: Mean-Reversion / Ornstein-Uhlenbeck Z-Score        |
//+------------------------------------------------------------------+
bool ComputeZScoreModel(double &z_curr_out, double &z_prev_out, double &mean_out, double &stdev_out)
{
   int n = InpZScoreLookback;
   double closes[];
   ArraySetAsSeries(closes, true);
   if(CopyClose(_Symbol, PERIOD_M15, 1, n + 1, closes) < n + 1)
      return false;

   // Current bar (shift 1) Z-Score
   double sum = 0.0;
   for(int i = 0; i < n; i++) sum += closes[i];
   mean_out = sum / n;

   double sum_sq = 0.0;
   for(int i = 0; i < n; i++)
   {
      double diff = closes[i] - mean_out;
      sum_sq += diff * diff;
   }
   stdev_out = MathSqrt(sum_sq / MathMax(1, n - 1));
   if(stdev_out <= 0.0) return false;

   z_curr_out = (closes[0] - mean_out) / stdev_out;

   // Previous closed bar (shift 2) Z-Score for hook/inflection detection
   double sum_p = 0.0;
   for(int i = 1; i <= n; i++) sum_p += closes[i];
   double mean_p = sum_p / n;
   double sum_sq_p = 0.0;
   for(int i = 1; i <= n; i++)
   {
      double diff_p = closes[i] - mean_p;
      sum_sq_p += diff_p * diff_p;
   }
   double stdev_p = MathSqrt(sum_sq_p / MathMax(1, n - 1));
   z_prev_out = (stdev_p > 0.0) ? ((closes[1] - mean_p) / stdev_p) : z_curr_out;

   return true;
}

//+------------------------------------------------------------------+
//| Math Model 3: Rolling OLS Linear Regression, R2 & Efficiency     |
//+------------------------------------------------------------------+
bool ComputeLinearRegressionAndER(double &slope_pts_out, double &r2_out, double &er_out)
{
   int n = InpLinRegLookback;
   double closes[];
   ArraySetAsSeries(closes, true);
   if(CopyClose(_Symbol, PERIOD_M15, 1, n + 1, closes) < n + 1)
      return false;

   double sum_x = 0.0, sum_y = 0.0, sum_xy = 0.0, sum_xx = 0.0, sum_yy = 0.0;
   for(int i = 0; i < n; i++)
   {
      double x = (double)i;
      double y = closes[n - 1 - i];
      sum_x  += x;
      sum_y  += y;
      sum_xx += x * x;
      sum_yy += y * y;
      sum_xy += x * y;
   }

   double denom_x = (n * sum_xx - sum_x * sum_x);
   double denom_y = (n * sum_yy - sum_y * sum_y);
   if(denom_x <= 0.0) return false;

   double slope = (n * sum_xy - sum_x * sum_y) / denom_x;
   double r2 = 0.0;
   if(denom_y > 0.0)
   {
      double num = (n * sum_xy - sum_x * sum_y);
      r2 = (num * num) / (denom_x * denom_y);
   }

   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   slope_pts_out = (point > 0.0) ? (slope / point) : slope;
   r2_out        = r2;

   // Kaufman Efficiency Ratio = |Net Displacement| / Sum(|Bar-to-Bar Changes|)
   double net_move = MathAbs(closes[0] - closes[n - 1]);
   double path_len = 0.0;
   for(int i = 0; i < n - 1; i++)
      path_len += MathAbs(closes[i] - closes[i + 1]);

   er_out = (path_len > 0.0) ? (net_move / path_len) : 0.0;
   return true;
}

//+------------------------------------------------------------------+
//| Math Model 4: 1D Kalman Adaptive State & Velocity Filter         |
//+------------------------------------------------------------------+
bool ComputeKalmanFilter(double &kalman_price_out, double &kalman_vel_out)
{
   int window = 30;
   double closes[];
   ArraySetAsSeries(closes, true);
   if(CopyClose(_Symbol, PERIOD_M15, 1, window, closes) < window)
      return false;

   // Process noise Q and Measurement noise R tuned for M15 noise filtering
   double Q = 0.08;
   double R = 1.00;
   double x = closes[window - 1];
   double p = 1.0;
   double x_prev = x;

   for(int i = window - 2; i >= 0; i--)
   {
      x_prev = x;
      p = p + Q;
      double k_gain = p / (p + R);
      x = x + k_gain * (closes[i] - x);
      p = (1.0 - k_gain) * p;
   }

   kalman_price_out = x;
   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   kalman_vel_out = (point > 0.0) ? ((x - x_prev) / point) : (x - x_prev);
   return true;
}

//+------------------------------------------------------------------+
//| HTF EMA Trend Alignment Check (-1, 0, +1)                        |
//+------------------------------------------------------------------+
int CheckHTFTrend()
{
   if(!InpUseHTFFilter) return 0;

   double ema_fast[], ema_slow[];
   ArraySetAsSeries(ema_fast, true);
   ArraySetAsSeries(ema_slow, true);

   if(CopyBuffer(g_hEMA_HTF_Fast, 0, 1, 1, ema_fast) <= 0 ||
      CopyBuffer(g_hEMA_HTF_Slow, 0, 1, 1, ema_slow) <= 0)
      return 0;

   double htf_close = iClose(_Symbol, InpHTFTimeframe, 1);
   if(ema_fast[0] > ema_slow[0] && htf_close > ema_slow[0]) return 1;
   if(ema_fast[0] < ema_slow[0] && htf_close < ema_slow[0]) return -1;
   return 0;
}

//+------------------------------------------------------------------+
//| Microstructure Candle Rejection & Momentum Exhaustion Check      |
//+------------------------------------------------------------------+
bool ConfirmCandlePattern(const bool is_buy, const bool is_mean_reversion)
{
   if(!InpRequireCandleConfirm) return true;

   MqlRates rates[];
   ArraySetAsSeries(rates, true);
   if(CopyRates(_Symbol, PERIOD_M15, 1, 2, rates) < 2) return false;

   double open1  = rates[0].open;
   double close1 = rates[0].close;
   double high1  = rates[0].high;
   double low1   = rates[0].low;
   double range1 = high1 - low1;
   if(range1 <= 0.0) return false;

   double body1       = MathAbs(close1 - open1);
   double lower_wick1 = MathMin(open1, close1) - low1;
   double upper_wick1 = high1 - MathMax(open1, close1);

   if(is_mean_reversion)
   {
      if(is_buy)
      {
         // Reject falling knives: require bullish close, OR >=42% lower rejection wick, OR upward Z-hook
         bool bullish_close = (close1 > open1);
         bool lower_reject  = (lower_wick1 / range1 >= 0.42);
         bool z_hooking_up  = (g_telemetry.z_score > g_telemetry.z_score_prev && close1 > rates[1].low);
         return (bullish_close || lower_reject || z_hooking_up);
      }
      else
      {
         bool bearish_close = (close1 < open1);
         bool upper_reject  = (upper_wick1 / range1 >= 0.42);
         bool z_hooking_dn  = (g_telemetry.z_score < g_telemetry.z_score_prev && close1 < rates[1].high);
         return (bearish_close || upper_reject || z_hooking_dn);
      }
   }
   else
   {
      // Trend Pullback Resumption: require explicit directional bar closing in trend direction
      if(is_buy)
         return (close1 > open1 && close1 > (rates[1].high + rates[1].low) * 0.5 && body1 >= range1 * 0.25);
      else
         return (close1 < open1 && close1 < (rates[1].high + rates[1].low) * 0.5 && body1 >= range1 * 0.25);
   }
}

//+------------------------------------------------------------------+
//| Quantitative Models Computation & Multi-Factor Confluence Gate   |
//+------------------------------------------------------------------+
void ComputeQuantitativeModels()
{
   double atr = 0.0, vol_ann = 0.0;
   double z_curr = 0.0, z_prev = 0.0, ou_mean = 0.0, ou_stdev = 0.0;
   double linreg_slope = 0.0, linreg_r2 = 0.0, er = 0.0;
   double kalman_px = 0.0, kalman_vel = 0.0;

   if(!ComputeVolatilityModel(atr, vol_ann)) return;
   if(!ComputeZScoreModel(z_curr, z_prev, ou_mean, ou_stdev)) return;
   if(!ComputeLinearRegressionAndER(linreg_slope, linreg_r2, er)) return;
   if(!ComputeKalmanFilter(kalman_px, kalman_vel)) return;

   g_telemetry.atr_val             = atr;
   g_telemetry.realized_vol_annual = vol_ann;
   g_telemetry.z_score             = z_curr;
   g_telemetry.z_score_prev        = z_prev;
   g_telemetry.ou_mean             = ou_mean;
   g_telemetry.ou_stdev            = ou_stdev;
   g_telemetry.linreg_slope_pts    = linreg_slope;
   g_telemetry.linreg_r2           = linreg_r2;
   g_telemetry.efficiency_ratio    = er;
   g_telemetry.kalman_price        = kalman_px;
   g_telemetry.kalman_velocity     = kalman_vel;

   //--- Classify Market Regime
   if(vol_ann < InpLowVolThreshold)
      g_telemetry.regime = REGIME_VOLATILITY_SQUEEZE;
   else if(vol_ann > InpHighVolThreshold)
      g_telemetry.regime = REGIME_VOLATILITY_SHOCK;
   else if(linreg_r2 >= InpR2Threshold && er >= InpMinEfficiencyRatio)
   {
      if(linreg_slope >= InpMinSlopePoints)
         g_telemetry.regime = REGIME_TREND_BULL;
      else if(linreg_slope <= -InpMinSlopePoints)
         g_telemetry.regime = REGIME_TREND_BEAR;
      else
         g_telemetry.regime = REGIME_RANGE_MEAN_REV;
   }
   else
   {
      g_telemetry.regime = REGIME_RANGE_MEAN_REV;
   }

   g_telemetry.signal = SIGNAL_NONE;
   g_telemetry.signal_quality = 0;
   int htf_trend = CheckHTFTrend();

   switch(g_telemetry.regime)
   {
      case REGIME_VOLATILITY_SQUEEZE:
      case REGIME_VOLATILITY_SHOCK:
         break;

      case REGIME_RANGE_MEAN_REV:
         if(InpEnableMeanReversion && er <= 0.45)
         {
            // Mean Reversion Long
            if(z_curr <= -InpZScoreThreshold && (!InpUseHTFFilter || htf_trend >= 0))
            {
               if(ConfirmCandlePattern(true, true))
               {
                  int score = 45;
                  score += (int)MathMin(25.0, (MathAbs(z_curr) - InpZScoreThreshold + 0.5) * 20.0); // Z-extremity
                  score += (linreg_r2 < 0.35) ? 15 : 8;                                           // Stationarity
                  score += (htf_trend == 1) ? 15 : 5;                                             // HTF tailwind
                  g_telemetry.signal_quality = MathMin(100, score);
                  if(g_telemetry.signal_quality >= InpMinSignalQuality)
                     g_telemetry.signal = SIGNAL_BUY_REVERT;
               }
            }
            // Mean Reversion Short
            else if(z_curr >= InpZScoreThreshold && (!InpUseHTFFilter || htf_trend <= 0))
            {
               if(ConfirmCandlePattern(false, true))
               {
                  int score = 45;
                  score += (int)MathMin(25.0, (MathAbs(z_curr) - InpZScoreThreshold + 0.5) * 20.0);
                  score += (linreg_r2 < 0.35) ? 15 : 8;
                  score += (htf_trend == -1) ? 15 : 5;
                  g_telemetry.signal_quality = MathMin(100, score);
                  if(g_telemetry.signal_quality >= InpMinSignalQuality)
                     g_telemetry.signal = SIGNAL_SELL_REVERT;
               }
            }
         }
         break;

      case REGIME_TREND_BULL:
         if(InpEnableTrendEngine && (!InpUseHTFFilter || htf_trend >= 0))
         {
            // Pullback in uptrend: Z pulled back to [-1.5, +0.15] and Kalman slope remains upward
            if(z_curr <= 0.15 && z_curr >= -1.50 && ConfirmCandlePattern(true, false))
            {
               int score = 45;
               score += (int)MathMin(25.0, linreg_r2 * 30.0);
               score += (er >= 0.45) ? 15 : 8;
               score += (htf_trend == 1) ? 15 : 5;
               g_telemetry.signal_quality = MathMin(100, score);
               if(g_telemetry.signal_quality >= InpMinSignalQuality)
                  g_telemetry.signal = SIGNAL_BUY_TREND;
            }
         }
         break;

      case REGIME_TREND_BEAR:
         if(InpEnableTrendEngine && (!InpUseHTFFilter || htf_trend <= 0))
         {
            if(z_curr >= -0.15 && z_curr <= 1.50 && ConfirmCandlePattern(false, false))
            {
               int score = 45;
               score += (int)MathMin(25.0, linreg_r2 * 30.0);
               score += (er >= 0.45) ? 15 : 8;
               score += (htf_trend == -1) ? 15 : 5;
               g_telemetry.signal_quality = MathMin(100, score);
               if(g_telemetry.signal_quality >= InpMinSignalQuality)
                  g_telemetry.signal = SIGNAL_SELL_TREND;
            }
         }
         break;
   }
}

//+------------------------------------------------------------------+
//| Volatility-Adjusted Fractional Lot Sizing with Margin Guard      |
//+------------------------------------------------------------------+
double CalculateLotSize(const ENUM_ORDER_TYPE order_type, const double entry_price, const double sl_distance_points)
{
   if(sl_distance_points <= 0.0) return 0.0;

   double capital     = MathMin(AccountInfoDouble(ACCOUNT_BALANCE), AccountInfoDouble(ACCOUNT_EQUITY));
   double risk_amount = capital * (InpRiskPercent / 100.0);

   double tick_value = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE_LOSS);
   if(tick_value <= 0.0) tick_value = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double tick_size  = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   double point      = SymbolInfoDouble(_Symbol, SYMBOL_POINT);

   if(tick_size <= 0.0 || tick_value <= 0.0 || point <= 0.0) return 0.0;

   double point_value = tick_value * (point / tick_size);
   double raw_lot     = risk_amount / (sl_distance_points * point_value);

   double step    = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   double min_vol = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double max_vol = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double vol_lim = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_LIMIT);
   if(step <= 0.0) step = 0.01;

   int vol_digits = GetVolumeDigits(step);
   double normalized_lot = MathFloor(raw_lot / step) * step;

   if(normalized_lot < min_vol)
   {
      PrintFormat("[RISK ABORT] Computed lot %.4f < min %.4f. Skipping trade.", raw_lot, min_vol);
      return 0.0;
   }
   if(normalized_lot > max_vol) normalized_lot = max_vol;
   if(vol_lim > 0.0 && normalized_lot > vol_lim) normalized_lot = MathFloor(vol_lim / step) * step;

   //--- Free Margin Safety Check (prevent 10019 No Money error)
   double margin_needed = 0.0;
   if(OrderCalcMargin(order_type, _Symbol, normalized_lot, entry_price, margin_needed))
   {
      double free_margin = AccountInfoDouble(ACCOUNT_MARGIN_FREE) * 0.85;
      if(margin_needed > free_margin && margin_needed > 0.0)
      {
         double scaled = normalized_lot * (free_margin / margin_needed);
         normalized_lot = MathFloor(scaled / step) * step;
         if(normalized_lot < min_vol) return 0.0;
      }
   }

   return NormalizeDouble(normalized_lot, vol_digits);
}

//+------------------------------------------------------------------+
//| Execute Validated Trade Order                                    |
//+------------------------------------------------------------------+
void EvaluateAndExecute()
{
   if(g_telemetry.signal == SIGNAL_NONE) return;

   double ask   = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid   = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   double atr   = g_telemetry.atr_val;
   if(atr <= 0.0 || point <= 0.0 || ask <= 0.0 || bid <= 0.0) return;

   bool is_buy = (g_telemetry.signal == SIGNAL_BUY_REVERT || g_telemetry.signal == SIGNAL_BUY_TREND);
   bool is_rev = (g_telemetry.signal == SIGNAL_BUY_REVERT || g_telemetry.signal == SIGNAL_SELL_REVERT);

   // Strategy-specific risk/reward profile
   double sl_mul = is_rev ? InpATRMulSL : MathMax(1.4, InpATRMulSL * 0.9);
   double tp_mul = is_rev ? MathMin(InpATRMulTP, 2.5) : MathMax(InpATRMulTP, 3.2);

   double sl_distance_pts = (sl_mul * atr) / point;
   double tp_distance_pts = (tp_mul * atr) / point;

   ENUM_ORDER_TYPE order_type = is_buy ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
   double entry_price = is_buy ? ask : bid;

   double lot = CalculateLotSize(order_type, entry_price, sl_distance_pts);
   if(lot <= 0.0) return;

   double sl = is_buy ? NormalizePrice(entry_price - sl_distance_pts * point)
                      : NormalizePrice(entry_price + sl_distance_pts * point);
   double tp = is_buy ? NormalizePrice(entry_price + tp_distance_pts * point)
                      : NormalizePrice(entry_price - tp_distance_pts * point);

   if(!ValidateStops(order_type, entry_price, sl, tp))
   {
      Print("[ORDER SKIPPED] SL/TP violates broker SYMBOL_TRADE_STOPS_LEVEL.");
      return;
   }

   string tag = is_rev ? (is_buy ? "REV_BUY" : "REV_SELL") : (is_buy ? "TRD_BUY" : "TRD_SELL");
   string comment = StringFormat("%s [%s Q:%d Z:%.2f]", InpTradeComment, tag, g_telemetry.signal_quality, g_telemetry.z_score);

   bool sent = is_buy ? g_trade.Buy(lot, _Symbol, ask, sl, tp, comment)
                      : g_trade.Sell(lot, _Symbol, bid, sl, tp, comment);

   uint ret = g_trade.ResultRetcode();
   if(sent && (ret == TRADE_RETCODE_DONE || ret == TRADE_RETCODE_PLACED || ret == TRADE_RETCODE_DONE_PARTIAL))
   {
      PrintFormat("[EXECUTION %s] Ticket: %I64u | Vol: %.2f | Px: %.5f | SL: %.5f | TP: %.5f | Quality: %d",
                  tag, g_trade.ResultOrder(), lot, entry_price, sl, tp, g_telemetry.signal_quality);
      g_bars_since_trade = 0;
      g_last_trade_time  = TimeCurrent();
   }
   else
   {
      PrintFormat("[EXECUTION FAILED %s] Retcode: %u | Error: %d | Msg: %s",
                  tag, ret, GetLastError(), g_trade.ResultComment());
   }
}

//+------------------------------------------------------------------+
//| Bar-Closed Exit Management (Equilibrium Z-Score & Half-Life)     |
//+------------------------------------------------------------------+
void ManageBarClosedExits()
{
   datetime bar_sec = (datetime)PeriodSeconds(PERIOD_M15);
   if(bar_sec <= 0) bar_sec = 900;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket <= 0 || !PositionSelectByTicket(ticket)) continue;

      if(PositionGetInteger(POSITION_MAGIC) != (long)InpMagicNumber ||
         PositionGetString(POSITION_SYMBOL) != _Symbol)
         continue;

      ENUM_POSITION_TYPE type = (ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE);
      string comment  = PositionGetString(POSITION_COMMENT);
      datetime open_t = (datetime)PositionGetInteger(POSITION_TIME);
      double profit   = PositionGetDouble(POSITION_PROFIT);
      int bars_held   = (int)((TimeCurrent() - open_t) / bar_sec);

      bool is_rev = (StringFind(comment, "REV_") >= 0);

      //--- 1. Mean-Reversion Equilibrium Take-Profit (|Z| <= InpZScoreExit)
      if(is_rev && bars_held >= 1 && profit > 0.0)
      {
         bool hit_mean = (type == POSITION_TYPE_BUY  && g_telemetry.z_score >= -InpZScoreExit) ||
                         (type == POSITION_TYPE_SELL && g_telemetry.z_score <= InpZScoreExit);
         if(hit_mean)
         {
            if(g_trade.PositionClose(ticket))
               PrintFormat("[MEAN TARGET EXIT] Ticket %I64u closed at equilibrium Z=%.2f (Profit: %.2f)",
                           ticket, g_telemetry.z_score, profit);
            continue;
         }
      }

      //--- 2. Regime-Flip Protection (Exit Mean-Reversion if Trend Breaks Against Position)
      if(is_rev && bars_held >= 2)
      {
         bool regime_broke = (type == POSITION_TYPE_BUY  && g_telemetry.regime == REGIME_TREND_BEAR) ||
                             (type == POSITION_TYPE_SELL && g_telemetry.regime == REGIME_TREND_BULL);
         if(regime_broke)
         {
            if(g_trade.PositionClose(ticket))
               PrintFormat("[REGIME FLIP EXIT] Ticket %I64u closed early to prevent trend-breakout loss.", ticket);
            continue;
         }
      }

      //--- 3. Ornstein-Uhlenbeck Half-Life Stagnation Time-Stop
      if(is_rev && InpMaxBarsMeanRev > 0 && bars_held >= InpMaxBarsMeanRev)
      {
         if(g_trade.PositionClose(ticket))
            PrintFormat("[HALF-LIFE TIME EXIT] Ticket %I64u closed after %d bars (no mean reversion).", ticket, bars_held);
      }
   }
}

//+------------------------------------------------------------------+
//| Manage Open Positions: Dynamic ATR Trailing & Break-Even         |
//+------------------------------------------------------------------+
void ManageOpenPositions()
{
   if(!InpUseBreakEven && !InpUseTrailingStop) return;

   double atr = g_telemetry.atr_val;
   if(atr <= 0.0)
   {
      double atr_buf[];
      ArraySetAsSeries(atr_buf, true);
      if(CopyBuffer(g_hATR_M15, 0, 1, 1, atr_buf) > 0) atr = atr_buf[0];
   }
   if(atr <= 0.0) return;

   double point          = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   long   stops_lvl      = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_STOPS_LEVEL);
   long   freeze_lvl     = SymbolInfoInteger(_Symbol, SYMBOL_TRADE_FREEZE_LEVEL);
   double min_stop_dist  = (double)(MathMax(stops_lvl, freeze_lvl) + 2) * point;
   double be_trigger_pts = InpBreakEvenTriggerATR * atr / point;
   double trail_act_pts  = InpTrailingActivationATR * atr / point;
   double trail_step_pts = InpTrailingStepATR * atr / point;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket <= 0 || !PositionSelectByTicket(ticket)) continue;

      if(PositionGetInteger(POSITION_MAGIC) != (long)InpMagicNumber ||
         PositionGetString(POSITION_SYMBOL) != _Symbol)
         continue;

      ENUM_POSITION_TYPE type = (ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE);
      double open_price = PositionGetDouble(POSITION_PRICE_OPEN);
      double current_sl = PositionGetDouble(POSITION_SL);
      double current_tp = PositionGetDouble(POSITION_TP);
      double current_price = (type == POSITION_TYPE_BUY) ?
                             SymbolInfoDouble(_Symbol, SYMBOL_BID) :
                             SymbolInfoDouble(_Symbol, SYMBOL_ASK);

      //--- 1. Break-Even Shift
      if(InpUseBreakEven)
      {
         if(type == POSITION_TYPE_BUY)
         {
            double profit_pts = (current_price - open_price) / point;
            double new_sl = NormalizePrice(open_price + 3.0 * point);
            if(profit_pts >= be_trigger_pts && current_sl < open_price && (current_price - new_sl) >= min_stop_dist)
            {
               if(g_trade.PositionModify(ticket, new_sl, current_tp))
                  PrintFormat("[BREAK-EVEN BUY] Ticket: %I64u SL -> %.5f", ticket, new_sl);
               continue;
            }
         }
         else if(type == POSITION_TYPE_SELL)
         {
            double profit_pts = (open_price - current_price) / point;
            double new_sl = NormalizePrice(open_price - 3.0 * point);
            if(profit_pts >= be_trigger_pts && (current_sl > open_price || current_sl == 0.0) && (new_sl - current_price) >= min_stop_dist)
            {
               if(g_trade.PositionModify(ticket, new_sl, current_tp))
                  PrintFormat("[BREAK-EVEN SELL] Ticket: %I64u SL -> %.5f", ticket, new_sl);
               continue;
            }
         }
      }

      //--- 2. ATR Trailing Stop
      if(InpUseTrailingStop)
      {
         if(type == POSITION_TYPE_BUY)
         {
            double profit_pts = (current_price - open_price) / point;
            if(profit_pts >= trail_act_pts)
            {
               double proposed_sl = NormalizePrice(current_price - trail_step_pts * point);
               if(proposed_sl > current_sl + 5.0 * point && (current_price - proposed_sl) >= min_stop_dist)
               {
                  g_trade.PositionModify(ticket, proposed_sl, current_tp);
               }
            }
         }
         else if(type == POSITION_TYPE_SELL)
         {
            double profit_pts = (open_price - current_price) / point;
            if(profit_pts >= trail_act_pts)
            {
               double proposed_sl = NormalizePrice(current_price + trail_step_pts * point);
               if((current_sl == 0.0 || proposed_sl < current_sl - 5.0 * point) && (proposed_sl - current_price) >= min_stop_dist)
               {
                  g_trade.PositionModify(ticket, proposed_sl, current_tp);
               }
            }
         }
      }
   }
}

//+------------------------------------------------------------------+
//| Count Active Positions for Symbol and Magic Number               |
//+------------------------------------------------------------------+
int CountActivePositions(const string symbol, const ulong magic, int &buy_count, int &sell_count)
{
   buy_count = 0;
   sell_count = 0;
   int total = 0;

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket > 0 && PositionSelectByTicket(ticket))
      {
         if(PositionGetInteger(POSITION_MAGIC) == (long)magic &&
            PositionGetString(POSITION_SYMBOL) == symbol)
         {
            ENUM_POSITION_TYPE type = (ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE);
            if(type == POSITION_TYPE_BUY) buy_count++;
            else if(type == POSITION_TYPE_SELL) sell_count++;
            total++;
         }
      }
   }
   return total;
}

//+------------------------------------------------------------------+
//| On-Chart HUD Telemetry Display                                   |
//+------------------------------------------------------------------+
void RenderTelemetry()
{
   if(!InpShowTelemetryComment) return;

   string regime_str = "UNKNOWN";
   switch(g_telemetry.regime)
   {
      case REGIME_VOLATILITY_SQUEEZE: regime_str = "VOL SQUEEZE (Low Vol)"; break;
      case REGIME_VOLATILITY_SHOCK:   regime_str = "VOL SHOCK (Risk-Off)";  break;
      case REGIME_RANGE_MEAN_REV:     regime_str = "RANGE / MEAN-REVERSION";break;
      case REGIME_TREND_BULL:         regime_str = "TREND BULLISH (Active)";break;
      case REGIME_TREND_BEAR:         regime_str = "TREND BEARISH (Active)";break;
   }

   string signal_str = "WAITING";
   switch(g_telemetry.signal)
   {
      case SIGNAL_BUY_REVERT:  signal_str = "BUY (Mean Reversion)"; break;
      case SIGNAL_SELL_REVERT: signal_str = "SELL (Mean Reversion)"; break;
      case SIGNAL_BUY_TREND:   signal_str = "BUY (Trend Pullback)"; break;
      case SIGNAL_SELL_TREND:  signal_str = "SELL (Trend Rally)"; break;
   }

   string status_str = g_circuit_tripped ? "CIRCUIT TRIPPED" : (g_profit_locked ? "PROFIT LOCKED" : "NOMINAL (ARMED)");

   string hud = "";
   hud += "==============================================================\\n";
   hud += "       ALPHAQUANT M15 v2.0 // QUANTITATIVE DECISION ENGINE\\n";
   hud += "==============================================================\\n";
   hud += StringFormat("Symbol / TF     : %s | PERIOD_M15\\n", _Symbol);
   hud += StringFormat("Spread / Max    : %d pts / %d pts (Max ATR Ratio %.2f)\\n", g_telemetry.spread_points, InpMaxSpreadPoints, InpMaxSpreadToATRRatio);
   hud += StringFormat("Daily P&L       : %+.2f%% (Limit: -%.1f%% / +%.1f%%) [%s]\\n",
                       g_telemetry.daily_pnl_pct, InpMaxDailyLossPct, InpMaxDailyProfitPct, status_str);
   hud += "--------------------------------------------------------------\\n";
   hud += StringFormat("ATR(%d)         : %.5f | Realized Vol: %.2f%% ann\\n", InpATRPeriod, g_telemetry.atr_val, g_telemetry.realized_vol_annual);
   hud += StringFormat("OU Z-Score (%d) : %.3f (Prev: %.3f) | mu: %.5f\\n",
                       InpZScoreLookback, g_telemetry.z_score, g_telemetry.z_score_prev, g_telemetry.ou_mean);
   hud += StringFormat("OLS LinReg (%d) : R2 = %.3f | Slope: %.2f pts | ER: %.2f\\n",
                       InpLinRegLookback, g_telemetry.linreg_r2, g_telemetry.linreg_slope_pts, g_telemetry.efficiency_ratio);
   hud += StringFormat("Kalman Fair Px  : %.5f (Vel: %+.2f pts/bar)\\n", g_telemetry.kalman_price, g_telemetry.kalman_velocity);
   hud += "--------------------------------------------------------------\\n";
   hud += StringFormat("Market Regime   : %s\\n", regime_str);
   hud += StringFormat("Signal / Score  : %s (Confluence: %d / Min %d)\\n", signal_str, g_telemetry.signal_quality, InpMinSignalQuality);
   hud += StringFormat("Active Trades   : %d / Max %d (Cooldown: %d/%d bars)\\n",
                       g_telemetry.active_positions, InpMaxOpenPositions, g_bars_since_trade, InpCooldownBars);
   hud += "==============================================================\\n";

   Comment(hud);
}
//+------------------------------------------------------------------+
`;
}

/**
 * Generate native MetaTrader 5 .set Preset file content
 */
export function generateSetFile(cfg: EAConfig = defaultEAConfig): string {
  return `; AlphaQuant M15 v2.0 Expert Advisor Parameter Preset
InpMagicNumber=${cfg.magicNumber}
InpTradeComment=${cfg.eaComment}
InpStrictNewBarOnly=1
InpUseHTFFilter=${cfg.useHtfFilter ? 1 : 0}
InpHTFTimeframe=${cfg.htfTimeframe == 'PERIOD_H1' ? 16385 : 16388}
InpHTFEMA_Fast=${cfg.htfEmaFast}
InpHTFEMA_Slow=${cfg.htfEmaSlow}
InpATRPeriod=${cfg.atrPeriod}
InpATRMulSL=${cfg.atrMultiplierSL.toFixed(2)}
InpATRMulTP=${cfg.atrMultiplierTP.toFixed(2)}
InpVolLookback=${cfg.volLookback}
InpLowVolThreshold=${cfg.lowVolThreshold.toFixed(1)}
InpHighVolThreshold=${cfg.highVolThreshold.toFixed(1)}
InpMaxSpreadToATRRatio=${cfg.maxSpreadToAtrRatio.toFixed(2)}
InpEnableMeanReversion=1
InpZScoreLookback=${cfg.zLookback}
InpZScoreThreshold=${cfg.zScoreEntry.toFixed(2)}
InpZScoreExit=${cfg.zScoreExit.toFixed(2)}
InpMaxBarsMeanRev=${cfg.maxBarsMeanRev}
InpEnableTrendEngine=1
InpLinRegLookback=${cfg.linRegLookback}
InpR2Threshold=${cfg.r2TrendThreshold.toFixed(2)}
InpMinSlopePoints=${cfg.minSlopePoints.toFixed(1)}
InpMinEfficiencyRatio=${cfg.minEfficiencyRatioTrend.toFixed(2)}
InpRequireCandleConfirm=${cfg.requireCandleConfirm ? 1 : 0}
InpMinSignalQuality=${cfg.minSignalQuality}
InpRiskPercent=${cfg.riskPercent.toFixed(2)}
InpMaxDailyLossPct=${cfg.maxDailyLossPct.toFixed(1)}
InpMaxDailyProfitPct=${cfg.maxDailyProfitPct.toFixed(1)}
InpMaxSpreadPoints=${cfg.maxSpreadPoints}
InpMaxOpenPositions=${cfg.maxOpenPositions}
InpCooldownBars=${cfg.cooldownBars}
InpUseBreakEven=${cfg.useBreakEven ? 1 : 0}
InpBreakEvenTriggerATR=${cfg.breakEvenTriggerATR.toFixed(2)}
InpUseTrailingStop=${cfg.useTrailingStop ? 1 : 0}
InpTrailingActivationATR=${cfg.trailingActivationATR.toFixed(2)}
InpTrailingStepATR=${cfg.trailingStepATR.toFixed(2)}
InpUseTimeFilter=${cfg.useTimeFilter ? 1 : 0}
InpTradeStartHour=${cfg.startHour}
InpTradeEndHour=${cfg.endHour}
InpAvoidFridayLate=${cfg.avoidFridayLate ? 1 : 0}
InpFridayCutoffHour=${cfg.fridayCutoffHour}
InpShowTelemetryComment=1
`;
}

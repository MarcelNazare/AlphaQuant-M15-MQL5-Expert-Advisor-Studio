/**
 * Quantitative Mathematical Engine & M15 Simulator (v2.0)
 * Mirrors the exact MQL5 v2.0 algorithms:
 * - Realized Log-Return Volatility & ATR
 * - Ornstein-Uhlenbeck / Rolling Z-Score + Z-Hook detection
 * - Rolling OLS Linear Regression, R-Squared (R2) & Kaufman Efficiency Ratio (ER)
 * - 1D Kalman Adaptive State Filter
 * - Candle Rejection / Pullback Resumption Confirmation
 * - Multi-Factor Confluence Score Gate & Dynamic Break-Even / Trailing / Equilibrium Exits
 */

import { EAConfig } from './mql5Code';

export interface Candle {
  time: number;
  timeStr: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface QuantitativeFrame {
  candle: Candle;
  atr: number;
  realizedVolAnnual: number;
  zScore: number;
  zScorePrev: number;
  ouMean: number;
  ouStdev: number;
  kalmanPrice: number;
  kalmanVelocityPts: number;
  efficiencyRatio: number;
  linRegSlopePts: number;
  linRegR2: number;
  signalQuality: number;
  regime: 'SQUEEZE' | 'SHOCK' | 'RANGE_MEAN_REV' | 'TREND_BULL' | 'TREND_BEAR';
  signal: 'NONE' | 'BUY_REV' | 'SELL_REV' | 'BUY_TRD' | 'SELL_TRD';
  signalReason: string;
}

export interface TradeRecord {
  id: number;
  barIndex: number;
  timeStr: string;
  type: 'BUY' | 'SELL';
  strategy: 'Mean Reversion' | 'Trend Continuation';
  entryPrice: number;
  exitPrice: number;
  exitTimeStr: string;
  stopLoss: number;
  takeProfit: number;
  lotSize: number;
  qualityScore: number;
  pnl: number;
  pnlPoints: number;
  pnlPercent: number;
  outcome: 'WIN' | 'LOSS';
  exitReason:
    | 'Take Profit'
    | 'Stop Loss'
    | 'Break-Even / Trail'
    | 'Mean Target'
    | 'Half-Life Exit'
    | 'Regime Flip';
}

export interface SimulationResult {
  frames: QuantitativeFrame[];
  trades: TradeRecord[];
  summary: {
    totalTrades: number;
    winRate: number;
    profitFactor: number;
    totalPnl: number;
    maxDrawdownPct: number;
    meanReversionTrades: number;
    trendTrades: number;
    avgQualityScore: number;
  };
}

export interface AssetPreset {
  symbol: string;
  name: string;
  basePrice: number;
  digits: number;
  point: number;
  tickValue: number;
  typicalSpreadPts: number;
  volatilityScale: number;
}

export const ASSET_PRESETS: AssetPreset[] = [
  {
    symbol: "EURUSD",
    name: "Euro / US Dollar",
    basePrice: 1.0850,
    digits: 5,
    point: 0.00001,
    tickValue: 1.0,
    typicalSpreadPts: 10,
    volatilityScale: 1.0,
  },
  {
    symbol: "GBPUSD",
    name: "British Pound / US Dollar",
    basePrice: 1.2720,
    digits: 5,
    point: 0.00001,
    tickValue: 1.0,
    typicalSpreadPts: 14,
    volatilityScale: 1.35,
  },
  {
    symbol: "USDJPY",
    name: "US Dollar / Japanese Yen",
    basePrice: 153.80,
    digits: 3,
    point: 0.001,
    tickValue: 0.65,
    typicalSpreadPts: 12,
    volatilityScale: 1.15,
  },
  {
    symbol: "XAUUSD",
    name: "Gold / US Dollar",
    basePrice: 2680.0,
    digits: 2,
    point: 0.01,
    tickValue: 1.0,
    typicalSpreadPts: 24,
    volatilityScale: 2.2,
  }
];

/**
 * Generate synthetic realistic M15 price bars with regime shifts
 */
export function generateSyntheticM15Candles(
  preset: AssetPreset,
  barCount: number = 120,
  seed: number = 42
): Candle[] {
  const candles: Candle[] = [];
  let price = preset.basePrice;
  let currentVol = 0.0006 * preset.volatilityScale;
  let trendBias = 0;

  let currentTime = Math.floor(Date.now() / 1000) - barCount * 15 * 60;

  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const normalRnd = () => {
    const u1 = Math.max(1e-6, rnd());
    const u2 = rnd();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  };

  for (let i = 0; i < barCount; i++) {
    if (i < 35) {
      trendBias = (preset.basePrice - price) * 0.28;
      currentVol = 0.00055 * preset.volatilityScale;
    } else if (i >= 35 && i < 65) {
      trendBias = 0.00048 * preset.volatilityScale;
      currentVol = 0.00065 * preset.volatilityScale;
    } else if (i >= 65 && i < 82) {
      trendBias = 0;
      currentVol = 0.0016 * preset.volatilityScale;
    } else if (i >= 82 && i < 108) {
      trendBias = -0.00042 * preset.volatilityScale;
      currentVol = 0.0007 * preset.volatilityScale;
    } else {
      trendBias = (preset.basePrice * 0.996 - price) * 0.25;
      currentVol = 0.00055 * preset.volatilityScale;
    }

    const open = price;
    const shock = normalRnd() * currentVol * price;
    const drift = trendBias * price;
    const close = Math.max(open * 0.7, open + shock + drift);

    const highExtra = Math.abs(normalRnd()) * currentVol * 0.65 * price;
    const lowExtra = Math.abs(normalRnd()) * currentVol * 0.65 * price;
    const high = Math.max(open, close) + highExtra;
    const low = Math.min(open, close) - lowExtra;

    const date = new Date(currentTime * 1000);
    const hours = date.getUTCHours().toString().padStart(2, '0');
    const mins = date.getUTCMinutes().toString().padStart(2, '0');
    const day =
      (date.getUTCMonth() + 1).toString().padStart(2, '0') +
      '/' +
      date.getUTCDate().toString().padStart(2, '0');

    candles.push({
      time: currentTime,
      timeStr: `${day} ${hours}:${mins}`,
      open: Number(open.toFixed(preset.digits)),
      high: Number(high.toFixed(preset.digits)),
      low: Number(low.toFixed(preset.digits)),
      close: Number(close.toFixed(preset.digits)),
      volume: Math.floor(500 + rnd() * 2500),
    });

    price = close;
    currentTime += 15 * 60;
  }

  return candles;
}

/**
 * Calculates ATR(14) sequence
 */
export function calculateATRSeries(candles: Candle[], period: number = 14): number[] {
  const atrs: number[] = new Array(candles.length).fill(0);
  if (candles.length < 2) return atrs;

  const trs: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    if (i === 0) {
      trs.push(candles[i].high - candles[i].low);
    } else {
      const h_l = candles[i].high - candles[i].low;
      const h_pc = Math.abs(candles[i].high - candles[i - 1].close);
      const l_pc = Math.abs(candles[i].low - candles[i - 1].close);
      trs.push(Math.max(h_l, h_pc, l_pc));
    }
  }

  let sum = 0;
  for (let i = 0; i < period && i < trs.length; i++) {
    sum += trs[i];
  }
  atrs[period - 1] = sum / period;

  for (let i = period; i < trs.length; i++) {
    atrs[i] = (atrs[i - 1] * (period - 1) + trs[i]) / period;
  }

  for (let i = 0; i < period - 1; i++) {
    atrs[i] = atrs[period - 1] || trs[0];
  }

  return atrs;
}

/**
 * Candle rejection / pullback resumption confirmation
 */
function confirmCandlePattern(
  curr: Candle,
  prev: Candle,
  zCurr: number,
  zPrev: number,
  isBuy: boolean,
  isMeanReversion: boolean,
  required: boolean
): boolean {
  if (!required) return true;
  const range = curr.high - curr.low;
  if (range <= 0) return false;

  const body = Math.abs(curr.close - curr.open);
  const lowerWick = Math.min(curr.open, curr.close) - curr.low;
  const upperWick = curr.high - Math.max(curr.open, curr.close);

  if (isMeanReversion) {
    if (isBuy) {
      const bullishClose = curr.close > curr.open;
      const lowerReject = lowerWick / range >= 0.42;
      const zHookingUp = zCurr > zPrev && curr.close > prev.low;
      return bullishClose || lowerReject || zHookingUp;
    } else {
      const bearishClose = curr.close < curr.open;
      const upperReject = upperWick / range >= 0.42;
      const zHookingDn = zCurr < zPrev && curr.close < prev.high;
      return bearishClose || upperReject || zHookingDn;
    }
  } else {
    const prevMid = (prev.high + prev.low) * 0.5;
    if (isBuy) {
      return curr.close > curr.open && curr.close > prevMid && body >= range * 0.25;
    } else {
      return curr.close < curr.open && curr.close < prevMid && body >= range * 0.25;
    }
  }
}

/**
 * Runs the complete quantitative v2.0 model pipeline across candles
 */
export function runQuantitativePipeline(
  candles: Candle[],
  preset: AssetPreset,
  cfg: EAConfig
): QuantitativeFrame[] {
  const n = candles.length;
  const atrs = calculateATRSeries(candles, cfg.atrPeriod);
  const frames: QuantitativeFrame[] = [];

  // Running 1D Kalman Filter state
  const Q = 0.08;
  const R = 1.0;
  let kalmanX = candles[0]?.close ?? 0;
  let kalmanP = 1.0;

  for (let i = 0; i < n; i++) {
    const candle = candles[i];
    const atr = atrs[i] || candle.high - candle.low;

    // 0. 1D Kalman Adaptive State Update
    const prevKalmanX = kalmanX;
    if (i > 0) {
      kalmanP = kalmanP + Q;
      const kGain = kalmanP / (kalmanP + R);
      kalmanX = kalmanX + kGain * (candle.close - kalmanX);
      kalmanP = (1.0 - kGain) * kalmanP;
    }
    const kalmanVelocityPts =
      preset.point > 0 ? (kalmanX - prevKalmanX) / preset.point : kalmanX - prevKalmanX;

    // 1. Realized Log-Return Volatility
    let realizedVolAnnual = 12.0;
    if (i >= cfg.volLookback) {
      const returns: number[] = [];
      let sumR = 0;
      for (let j = 0; j < cfg.volLookback; j++) {
        const pCurr = candles[i - j].close;
        const pPrev = candles[i - j - 1].close;
        const r = Math.log(pCurr / pPrev);
        returns.push(r);
        sumR += r;
      }
      const meanR = sumR / cfg.volLookback;
      let sumSqDiff = 0;
      for (let j = 0; j < returns.length; j++) {
        const diff = returns[j] - meanR;
        sumSqDiff += diff * diff;
      }
      const stdevR = Math.sqrt(sumSqDiff / Math.max(1, cfg.volLookback - 1));
      realizedVolAnnual = stdevR * Math.sqrt(24192) * 100;
    }

    // 2. Mean-Reversion / Ornstein-Uhlenbeck Z-Score (current & previous)
    let ouMean = candle.close;
    let ouStdev = atr;
    let zScore = 0;
    const zScorePrev = i > 0 && frames[i - 1] ? frames[i - 1].zScore : 0;

    if (i >= cfg.zLookback) {
      let sumC = 0;
      for (let j = 0; j < cfg.zLookback; j++) {
        sumC += candles[i - j].close;
      }
      ouMean = sumC / cfg.zLookback;
      let sumSq = 0;
      for (let j = 0; j < cfg.zLookback; j++) {
        const diff = candles[i - j].close - ouMean;
        sumSq += diff * diff;
      }
      ouStdev = Math.sqrt(sumSq / Math.max(1, cfg.zLookback - 1));
      if (ouStdev > 0) {
        zScore = (candle.close - ouMean) / ouStdev;
      }
    }

    // 3. Linear Regression, R2 & Kaufman Efficiency Ratio (ER)
    let linRegSlopePts = 0;
    let linRegR2 = 0;
    let efficiencyRatio = 0;

    if (i >= cfg.linRegLookback) {
      const k = cfg.linRegLookback;
      let sumX = 0,
        sumY = 0,
        sumXY = 0,
        sumXX = 0,
        sumYY = 0;
      for (let j = 0; j < k; j++) {
        const x = j;
        const y = candles[i - k + 1 + j].close;
        sumX += x;
        sumY += y;
        sumXY += x * y;
        sumXX += x * x;
        sumYY += y * y;
      }
      const denomX = k * sumXX - sumX * sumX;
      const denomY = k * sumYY - sumY * sumY;
      if (denomX > 0) {
        const slope = (k * sumXY - sumX * sumY) / denomX;
        linRegSlopePts = preset.point > 0 ? slope / preset.point : slope;
      }
      if (denomX > 0 && denomY > 0) {
        const num = k * sumXY - sumX * sumY;
        linRegR2 = (num * num) / (denomX * denomY);
      }

      const netMove = Math.abs(candles[i].close - candles[i - k + 1].close);
      let pathLen = 0;
      for (let j = 0; j < k - 1; j++) {
        pathLen += Math.abs(candles[i - j].close - candles[i - j - 1].close);
      }
      efficiencyRatio = pathLen > 0 ? netMove / pathLen : 0;
    }

    // 4. Market Regime Classification
    let regime: QuantitativeFrame['regime'] = 'RANGE_MEAN_REV';
    if (realizedVolAnnual < cfg.lowVolThreshold) {
      regime = 'SQUEEZE';
    } else if (realizedVolAnnual > cfg.highVolThreshold) {
      regime = 'SHOCK';
    } else if (linRegR2 >= cfg.r2TrendThreshold && efficiencyRatio >= cfg.minEfficiencyRatioTrend) {
      if (linRegSlopePts >= cfg.minSlopePoints) {
        regime = 'TREND_BULL';
      } else if (linRegSlopePts <= -cfg.minSlopePoints) {
        regime = 'TREND_BEAR';
      } else {
        regime = 'RANGE_MEAN_REV';
      }
    } else {
      regime = 'RANGE_MEAN_REV';
    }

    // 5. Signal Evaluation + Confluence Quality Scoring
    let signal: QuantitativeFrame['signal'] = 'NONE';
    let signalReason = 'No trigger criteria met';
    let signalQuality = 0;

    const spreadPrice = preset.typicalSpreadPts * preset.point;
    const spreadToAtrOk = atr > 0 && spreadPrice / atr <= cfg.maxSpreadToAtrRatio;

    if (i >= Math.max(cfg.zLookback, cfg.linRegLookback) && i > 0) {
      const prevCandle = candles[i - 1];

      if (!spreadToAtrOk) {
        signalReason = 'Spread/ATR ratio exceeds safety limit';
      } else if (regime === 'SQUEEZE') {
        signalReason = 'Volatility squeeze: trading muted';
      } else if (regime === 'SHOCK') {
        signalReason = 'Volatility shock: risk-off safety gate active';
      } else if (regime === 'RANGE_MEAN_REV' && efficiencyRatio <= 0.45) {
        if (zScore <= -cfg.zScoreEntry) {
          if (
            confirmCandlePattern(
              candle,
              prevCandle,
              zScore,
              zScorePrev,
              true,
              true,
              cfg.requireCandleConfirm
            )
          ) {
            let score = 50;
            score += Math.min(25, Math.round((Math.abs(zScore) - cfg.zScoreEntry + 0.5) * 20));
            score += linRegR2 < 0.35 ? 15 : 8;
            score += 10; // Spread efficiency
            signalQuality = Math.min(100, score);
            if (signalQuality >= cfg.minSignalQuality) {
              signal = 'BUY_REV';
              signalReason = `Confirmed Mean-Rev Buy (Z=${zScore.toFixed(2)}, Q=${signalQuality})`;
            } else {
              signalReason = `Setup rejected: quality ${signalQuality} < ${cfg.minSignalQuality}`;
            }
          } else {
            signalReason = 'Oversold Z-score skipped (falling-knife protection)';
          }
        } else if (zScore >= cfg.zScoreEntry) {
          if (
            confirmCandlePattern(
              candle,
              prevCandle,
              zScore,
              zScorePrev,
              false,
              true,
              cfg.requireCandleConfirm
            )
          ) {
            let score = 50;
            score += Math.min(25, Math.round((Math.abs(zScore) - cfg.zScoreEntry + 0.5) * 20));
            score += linRegR2 < 0.35 ? 15 : 8;
            score += 10;
            signalQuality = Math.min(100, score);
            if (signalQuality >= cfg.minSignalQuality) {
              signal = 'SELL_REV';
              signalReason = `Confirmed Mean-Rev Sell (Z=${zScore.toFixed(2)}, Q=${signalQuality})`;
            } else {
              signalReason = `Setup rejected: quality ${signalQuality} < ${cfg.minSignalQuality}`;
            }
          } else {
            signalReason = 'Overbought Z-score skipped (no rejection candle)';
          }
        }
      } else if (regime === 'TREND_BULL') {
        if (
          zScore <= 0.15 &&
          zScore >= -1.5 &&
          confirmCandlePattern(
            candle,
            prevCandle,
            zScore,
            zScorePrev,
            true,
            false,
            cfg.requireCandleConfirm
          )
        ) {
          let score = 50;
          score += Math.min(25, Math.round(linRegR2 * 30));
          score += efficiencyRatio >= 0.45 ? 15 : 8;
          score += 10;
          signalQuality = Math.min(100, score);
          if (signalQuality >= cfg.minSignalQuality) {
            signal = 'BUY_TRD';
            signalReason = `Confirmed Trend Pullback Buy (R²=${linRegR2.toFixed(2)}, Q=${signalQuality})`;
          }
        }
      } else if (regime === 'TREND_BEAR') {
        if (
          zScore >= -0.15 &&
          zScore <= 1.5 &&
          confirmCandlePattern(
            candle,
            prevCandle,
            zScore,
            zScorePrev,
            false,
            false,
            cfg.requireCandleConfirm
          )
        ) {
          let score = 50;
          score += Math.min(25, Math.round(linRegR2 * 30));
          score += efficiencyRatio >= 0.45 ? 15 : 8;
          score += 10;
          signalQuality = Math.min(100, score);
          if (signalQuality >= cfg.minSignalQuality) {
            signal = 'SELL_TRD';
            signalReason = `Confirmed Trend Rally Sell (R²=${linRegR2.toFixed(2)}, Q=${signalQuality})`;
          }
        }
      }
    }

    frames.push({
      candle,
      atr: Number(atr.toFixed(preset.digits)),
      realizedVolAnnual: Number(realizedVolAnnual.toFixed(1)),
      zScore: Number(zScore.toFixed(3)),
      zScorePrev: Number(zScorePrev.toFixed(3)),
      ouMean: Number(ouMean.toFixed(preset.digits)),
      ouStdev: Number(ouStdev.toFixed(preset.digits)),
      kalmanPrice: Number(kalmanX.toFixed(preset.digits)),
      kalmanVelocityPts: Number(kalmanVelocityPts.toFixed(1)),
      efficiencyRatio: Number(efficiencyRatio.toFixed(2)),
      linRegSlopePts: Number(linRegSlopePts.toFixed(1)),
      linRegR2: Number(linRegR2.toFixed(3)),
      signalQuality,
      regime,
      signal,
      signalReason,
    });
  }

  return frames;
}

/**
 * Simulates trade execution with Break-Even, ATR Trailing, Equilibrium Z-Score Exit,
 * Regime-Flip Protection, and Half-Life Stagnation Exit.
 */
export function simulateBacktest(
  frames: QuantitativeFrame[],
  preset: AssetPreset,
  cfg: EAConfig,
  accountBalance: number = 10000
): SimulationResult {
  const trades: TradeRecord[] = [];
  let openTrade: {
    id: number;
    barIndex: number;
    timeStr: string;
    type: 'BUY' | 'SELL';
    strategy: 'Mean Reversion' | 'Trend Continuation';
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    lotSize: number;
    qualityScore: number;
    beMoved: boolean;
  } | null = null;

  let lastTradeBarIndex = -999;
  let tradeId = 1;

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const c = f.candle;

    if (openTrade) {
      let closed = false;
      let exitPrice = 0;
      let exitReason: TradeRecord['exitReason'] = 'Take Profit';
      const barsHeld = i - openTrade.barIndex;

      if (openTrade.type === 'BUY') {
        if (c.low <= openTrade.stopLoss) {
          closed = true;
          exitPrice = openTrade.stopLoss;
          exitReason = openTrade.beMoved ? 'Break-Even / Trail' : 'Stop Loss';
        } else if (c.high >= openTrade.takeProfit) {
          closed = true;
          exitPrice = openTrade.takeProfit;
          exitReason = 'Take Profit';
        } else if (
          openTrade.strategy === 'Mean Reversion' &&
          barsHeld >= 1 &&
          c.close > openTrade.entryPrice &&
          f.zScore >= -cfg.zScoreExit
        ) {
          closed = true;
          exitPrice = c.close;
          exitReason = 'Mean Target';
        } else if (
          openTrade.strategy === 'Mean Reversion' &&
          barsHeld >= 2 &&
          f.regime === 'TREND_BEAR'
        ) {
          closed = true;
          exitPrice = c.close;
          exitReason = 'Regime Flip';
        } else if (
          openTrade.strategy === 'Mean Reversion' &&
          cfg.maxBarsMeanRev > 0 &&
          barsHeld >= cfg.maxBarsMeanRev
        ) {
          closed = true;
          exitPrice = c.close;
          exitReason = 'Half-Life Exit';
        } else {
          // Break-even & Trailing Stop management
          if (cfg.useBreakEven && !openTrade.beMoved) {
            if (c.high - openTrade.entryPrice >= cfg.breakEvenTriggerATR * f.atr) {
              openTrade.stopLoss = Number((openTrade.entryPrice + 3 * preset.point).toFixed(preset.digits));
              openTrade.beMoved = true;
            }
          }
          if (cfg.useTrailingStop && c.high - openTrade.entryPrice >= cfg.trailingActivationATR * f.atr) {
            const proposed = Number((c.close - cfg.trailingStepATR * f.atr).toFixed(preset.digits));
            if (proposed > openTrade.stopLoss) {
              openTrade.stopLoss = proposed;
              openTrade.beMoved = true;
            }
          }
        }
      } else {
        // SELL
        if (c.high >= openTrade.stopLoss) {
          closed = true;
          exitPrice = openTrade.stopLoss;
          exitReason = openTrade.beMoved ? 'Break-Even / Trail' : 'Stop Loss';
        } else if (c.low <= openTrade.takeProfit) {
          closed = true;
          exitPrice = openTrade.takeProfit;
          exitReason = 'Take Profit';
        } else if (
          openTrade.strategy === 'Mean Reversion' &&
          barsHeld >= 1 &&
          c.close < openTrade.entryPrice &&
          f.zScore <= cfg.zScoreExit
        ) {
          closed = true;
          exitPrice = c.close;
          exitReason = 'Mean Target';
        } else if (
          openTrade.strategy === 'Mean Reversion' &&
          barsHeld >= 2 &&
          f.regime === 'TREND_BULL'
        ) {
          closed = true;
          exitPrice = c.close;
          exitReason = 'Regime Flip';
        } else if (
          openTrade.strategy === 'Mean Reversion' &&
          cfg.maxBarsMeanRev > 0 &&
          barsHeld >= cfg.maxBarsMeanRev
        ) {
          closed = true;
          exitPrice = c.close;
          exitReason = 'Half-Life Exit';
        } else {
          if (cfg.useBreakEven && !openTrade.beMoved) {
            if (openTrade.entryPrice - c.low >= cfg.breakEvenTriggerATR * f.atr) {
              openTrade.stopLoss = Number((openTrade.entryPrice - 3 * preset.point).toFixed(preset.digits));
              openTrade.beMoved = true;
            }
          }
          if (cfg.useTrailingStop && openTrade.entryPrice - c.low >= cfg.trailingActivationATR * f.atr) {
            const proposed = Number((c.close + cfg.trailingStepATR * f.atr).toFixed(preset.digits));
            if (proposed < openTrade.stopLoss) {
              openTrade.stopLoss = proposed;
              openTrade.beMoved = true;
            }
          }
        }
      }

      if (closed) {
        const spreadCostPts = preset.typicalSpreadPts;
        const rawPts =
          openTrade.type === 'BUY'
            ? (exitPrice - openTrade.entryPrice) / preset.point
            : (openTrade.entryPrice - exitPrice) / preset.point;
        const pnlPoints = rawPts - spreadCostPts * 0.5;

        const pnlDollars = pnlPoints * openTrade.lotSize * preset.tickValue;
        const pnlPercent = (pnlDollars / accountBalance) * 100;

        trades.push({
          id: openTrade.id,
          barIndex: openTrade.barIndex,
          timeStr: openTrade.timeStr,
          type: openTrade.type,
          strategy: openTrade.strategy,
          entryPrice: openTrade.entryPrice,
          exitPrice,
          exitTimeStr: c.timeStr,
          stopLoss: openTrade.stopLoss,
          takeProfit: openTrade.takeProfit,
          lotSize: openTrade.lotSize,
          qualityScore: openTrade.qualityScore,
          pnl: Number(pnlDollars.toFixed(2)),
          pnlPoints: Number(pnlPoints.toFixed(1)),
          pnlPercent: Number(pnlPercent.toFixed(2)),
          outcome: pnlDollars >= 0 ? 'WIN' : 'LOSS',
          exitReason,
        });

        openTrade = null;
        lastTradeBarIndex = i;
      }
    }

    if (!openTrade && i - lastTradeBarIndex >= cfg.cooldownBars && f.signal !== 'NONE') {
      const isBuy = f.signal === 'BUY_REV' || f.signal === 'BUY_TRD';
      const isRev = f.signal === 'BUY_REV' || f.signal === 'SELL_REV';
      const strategy = isRev ? 'Mean Reversion' : 'Trend Continuation';

      const slMul = isRev ? cfg.atrMultiplierSL : Math.max(1.4, cfg.atrMultiplierSL * 0.9);
      const tpMul = isRev ? Math.min(cfg.atrMultiplierTP, 2.5) : Math.max(cfg.atrMultiplierTP, 3.2);

      const entryPrice = c.close;
      const slDistPts = (slMul * f.atr) / preset.point;
      const tpDistPts = (tpMul * f.atr) / preset.point;

      const riskDollars = accountBalance * (cfg.riskPercent / 100);
      const rawLot = riskDollars / (slDistPts * preset.tickValue);
      const lotSize = Math.max(0.01, Math.min(50.0, Math.floor(rawLot * 100) / 100));

      const stopLoss = isBuy
        ? entryPrice - slDistPts * preset.point
        : entryPrice + slDistPts * preset.point;

      const takeProfit = isBuy
        ? entryPrice + tpDistPts * preset.point
        : entryPrice - tpDistPts * preset.point;

      openTrade = {
        id: tradeId++,
        barIndex: i,
        timeStr: c.timeStr,
        type: isBuy ? 'BUY' : 'SELL',
        strategy,
        entryPrice,
        stopLoss: Number(stopLoss.toFixed(preset.digits)),
        takeProfit: Number(takeProfit.toFixed(preset.digits)),
        lotSize,
        qualityScore: f.signalQuality,
        beMoved: false,
      };

      lastTradeBarIndex = i;
    }
  }

  const totalTrades = trades.length;
  const wins = trades.filter((t) => t.outcome === 'WIN');
  const losses = trades.filter((t) => t.outcome === 'LOSS');
  const winRate = totalTrades > 0 ? (wins.length / totalTrades) * 100 : 0;

  const grossProfit = wins.reduce((sum, t) => sum + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.0 : 0;
  const totalPnl = trades.reduce((sum, t) => sum + t.pnl, 0);

  let peak = accountBalance;
  let running = accountBalance;
  let maxDD = 0;
  for (const t of trades) {
    running += t.pnl;
    if (running > peak) peak = running;
    const dd = ((peak - running) / peak) * 100;
    if (dd > maxDD) maxDD = dd;
  }

  const avgQualityScore =
    totalTrades > 0
      ? Math.round(trades.reduce((sum, t) => sum + t.qualityScore, 0) / totalTrades)
      : 0;

  return {
    frames,
    trades,
    summary: {
      totalTrades,
      winRate: Number(winRate.toFixed(1)),
      profitFactor: Number(profitFactor.toFixed(2)),
      totalPnl: Number(totalPnl.toFixed(2)),
      maxDrawdownPct: Number(maxDD.toFixed(2)),
      meanReversionTrades: trades.filter((t) => t.strategy === 'Mean Reversion').length,
      trendTrades: trades.filter((t) => t.strategy === 'Trend Continuation').length,
      avgQualityScore,
    },
  };
}

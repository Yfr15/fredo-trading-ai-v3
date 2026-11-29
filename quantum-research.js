'use strict';

// Fredo Quantum: regime-aware, walk-forward research. Research only; never places orders.
function ema(values, period) {
  const alpha = 2 / (period + 1);
  let value = null;
  return values.map(x => {
    value = value === null ? x : value + alpha * (x - value);
    return value;
  });
}

function classifyRegime(candles, lookback = 30) {
  if (!Array.isArray(candles) || candles.length < lookback + 1) {
    return { name: 'INSUFFICIENT_DATA', efficiency: null, atrPct: null, relativeVolatility: null };
  }
  const rows = candles.slice(-lookback);
  const first = rows[0].close;
  const last = rows[rows.length - 1].close;
  const path = rows.slice(1).reduce((sum, c, i) => sum + Math.abs(c.close - rows[i].close), 0);
  const efficiency = path ? Math.abs(last - first) / path : 0;
  const ranges = rows.map((c, i) => {
    const prior = i ? rows[i - 1].close : c.open;
    return Math.max(c.high - c.low, Math.abs(c.high - prior), Math.abs(c.low - prior));
  });
  const atr = ranges.reduce((a, b) => a + b, 0) / ranges.length;
  const atrPct = Math.abs(last) ? atr / Math.abs(last) : 0;
  const previous = candles.slice(Math.max(0, candles.length - lookback * 3), candles.length - lookback);
  const priorRanges = previous.map((c, i) => {
    const p = i ? previous[i - 1].close : c.open;
    return Math.max(c.high - c.low, Math.abs(c.high - p), Math.abs(c.low - p));
  });
  const priorAtr = priorRanges.length ? priorRanges.reduce((a, b) => a + b, 0) / priorRanges.length : atr;
  const relativeVolatility = priorAtr > 0 ? atr / priorAtr : 1;
  let name = 'MIXED';
  if (relativeVolatility >= 1.8) name = 'HIGH_VOLATILITY';
  else if (efficiency >= 0.55) name = 'TRENDING';
  else if (efficiency <= 0.22 && relativeVolatility < 1.5) name = 'RANGING';
  else if (efficiency < 0.35) name = 'CHOPPY';
  return {
    name,
    efficiency: Number(efficiency.toFixed(3)),
    atrPct: Number(atrPct.toFixed(6)),
    relativeVolatility: Number(relativeVolatility.toFixed(2))
  };
}

function signalFor(name, history) {
  const closes = history.map(c => c.close);
  const last = history[history.length - 1];
  if (history.length < 30) return 'WAIT';
  const fast = ema(closes, 9);
  const slow = ema(closes, 21);
  const regime = classifyRegime(history);
  if (name === 'trend') {
    if (regime.name !== 'TRENDING') return 'WAIT';
    if (fast.at(-1) > slow.at(-1) && closes.at(-1) > closes.at(-4)) return 'UP';
    if (fast.at(-1) < slow.at(-1) && closes.at(-1) < closes.at(-4)) return 'DOWN';
  }
  if (name === 'momentum') {
    const change = closes.at(-1) - closes.at(-4);
    const prior = closes.at(-4) - closes.at(-7);
    if (regime.name === 'HIGH_VOLATILITY' || regime.name === 'CHOPPY') return 'WAIT';
    if (change > 0 && change > Math.abs(prior) * 0.6) return 'UP';
    if (change < 0 && -change > Math.abs(prior) * 0.6) return 'DOWN';
  }
  if (name === 'breakout') {
    if (!['TRENDING', 'MIXED'].includes(regime.name)) return 'WAIT';
    const prior = history.slice(-9, -1);
    if (last.close > Math.max(...prior.map(c => c.high))) return 'UP';
    if (last.close < Math.min(...prior.map(c => c.low))) return 'DOWN';
  }
  if (name === 'reversion') {
    if (regime.name !== 'RANGING') return 'WAIT';
    const mean = closes.slice(-20).reduce((a, b) => a + b, 0) / 20;
    const ranges = history.slice(-20).map(c => c.high - c.low);
    const scale = ranges.reduce((a, b) => a + b, 0) / ranges.length;
    if (!scale) return 'WAIT';
    if (last.close < mean - 1.25 * scale && last.close > last.open) return 'UP';
    if (last.close > mean + 1.25 * scale && last.close < last.open) return 'DOWN';
  }
  return 'WAIT';
}

function score(candles, strategy, start, end, expiry, payout) {
  const trades = [];
  for (let i = Math.max(start, 35); i + expiry < end; i++) {
    const direction = signalFor(strategy, candles.slice(0, i + 1));
    if (!['UP', 'DOWN'].includes(direction)) continue;
    const entry = candles[i + 1].open;
    const exit = candles[i + expiry].close;
    const win = direction === 'UP' ? exit > entry : exit < entry;
    const tie = exit === entry;
    trades.push({ direction, result: tie ? 'TIE' : win ? 'WIN' : 'LOSS', pnl: tie ? 0 : win ? payout : -1 });
  }
  const wins = trades.filter(t => t.result === 'WIN').length;
  const losses = trades.filter(t => t.result === 'LOSS').length;
  const ties = trades.length - wins - losses;
  let equity = 0, peak = 0, maxDrawdown = 0;
  for (const t of trades) {
    equity += t.pnl;
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, peak - equity);
  }
  const decisive = wins + losses;
  const expectancy = trades.length ? trades.reduce((s, t) => s + t.pnl, 0) / trades.length : null;
  return {
    trades: trades.length, wins, losses, ties,
    winRate: decisive ? Number((wins / decisive * 100).toFixed(1)) : null,
    expectancy: expectancy === null ? null : Number(expectancy.toFixed(4)),
    netUnits: Number(equity.toFixed(2)),
    maxDrawdownUnits: Number(maxDrawdown.toFixed(2))
  };
}

function runQuantumResearch(candles, { expiryCandles = 3, payout = 0.8, minTrainTrades = 12, minTestTrades = 8 } = {}) {
  if (!Array.isArray(candles) || candles.length < 100) {
    return { ok: false, reason: 'Collect at least 100 completed candles before research.', candleCount: Array.isArray(candles) ? candles.length : 0 };
  }
  if (!Number.isInteger(expiryCandles) || expiryCandles < 1 || expiryCandles > 6) throw new Error('expiryCandles must be 1–6');
  if (!Number.isFinite(payout) || payout <= 0 || payout > 1) throw new Error('payout must be greater than 0 and at most 1');
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (!c || ![c.time, c.open, c.high, c.low, c.close].every(Number.isFinite) ||
      c.high < Math.max(c.open, c.close) || c.low > Math.min(c.open, c.close) ||
      (i && c.time <= candles[i - 1].time)) {
      return { ok: false, reason: 'Invalid or out-of-order OHLC history; research refused.', candleCount: candles.length };
    }
  }
  const split = Math.floor(candles.length * 0.6);
  const names = ['trend', 'momentum', 'breakout', 'reversion'];
  const training = names.map(name => ({ strategy: name, ...score(candles, name, 35, split - expiryCandles, expiryCandles, payout) }))
    .sort((a, b) => (b.expectancy ?? -Infinity) - (a.expectancy ?? -Infinity));
  const eligible = training.filter(s => s.trades >= minTrainTrades && s.expectancy !== null);
  const selected = eligible[0] || null;
  const regime = classifyRegime(candles);
  if (!selected) {
    return { ok: true, status: 'INSUFFICIENT_EVIDENCE', regime, candleCount: candles.length, trainCandles: split, testCandles: candles.length - split, training, selectedStrategy: null, outOfSample: null, message: 'No strategy met the minimum training sample. Do not trade; collect more data.' };
  }
  const outOfSample = score(candles, selected.strategy, split, candles.length - expiryCandles, expiryCandles, payout);
  const sufficientlyTested = outOfSample.trades >= minTestTrades;
  const positive = sufficientlyTested && outOfSample.expectancy > 0 && outOfSample.netUnits > 0;
  return {
    ok: true,
    status: !sufficientlyTested ? 'INSUFFICIENT_OUT_OF_SAMPLE' : positive ? 'RESEARCH_PASS_NOT_A_TRADE_SIGNAL' : 'NO_EDGE_DETECTED',
    regime, candleCount: candles.length, trainCandles: split, testCandles: candles.length - split,
    training, selectedStrategy: selected.strategy, selectedTrainingExpectancy: selected.expectancy,
    outOfSample, breakEvenWinRate: Number((100 / (1 + payout) * 1).toFixed(1)),
    message: !sufficientlyTested ? 'Out-of-sample sample is too small.' : positive ? 'Positive historical out-of-sample expectancy in this sample only. Not a prediction or trade authorization.' : 'Selected strategy did not demonstrate positive out-of-sample expectancy. Stand aside.'
  };
}

module.exports = { classifyRegime, runQuantumResearch };

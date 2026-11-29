'use strict';
const assert = require('node:assert/strict');
const { classifyRegime, runQuantumResearch } = require('./quantum-research');
const now = Date.now();
function makeCandles(n, mode) {
  let p = 100;
  return Array.from({ length: n }, (_, i) => {
    const open = p;
    const delta = mode === 'trend' ? 0.04 : mode === 'chop' ? (i % 2 ? 0.025 : -0.025) : Math.sin(i / 3) * 0.02;
    p += delta;
    return { time: now - (n - i) * 5000, open, high: Math.max(open, p) + 0.01, low: Math.min(open, p) - 0.01, close: p };
  });
}
const trend = makeCandles(160, 'trend');
assert.equal(classifyRegime(trend).name, 'TRENDING');
const result = runQuantumResearch(trend);
assert.equal(result.ok, true);
assert.ok(['INSUFFICIENT_EVIDENCE','INSUFFICIENT_OUT_OF_SAMPLE','NO_EDGE_DETECTED','RESEARCH_PASS_NOT_A_TRADE_SIGNAL'].includes(result.status));
const bad = trend.map(x => ({ ...x }));
bad[20].time = bad[19].time;
assert.equal(runQuantumResearch(bad).ok, false);
assert.equal(runQuantumResearch(trend.slice(0, 50)).ok, false);
assert.throws(() => runQuantumResearch(trend, { payout: 0 }), /payout/);
console.log('PASS: regime classification, walk-forward research, insufficient history, invalid chronology, and payout validation');

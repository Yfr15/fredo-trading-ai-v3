'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const run = $('quantum-run');
  if (!run) return;
  const fmt = value => value === null || value === undefined ? '—' : String(value);
  run.addEventListener('click', async () => {
    run.disabled = true;
    $('quantum-status').textContent = 'Collecting and evaluating market history…';
    try {
      const symbol = $('quantum-symbol').value;
      const payout = Number($('quantum-payout').value);
      const expiry = Number($('quantum-expiry').value);
      const response = await fetch('/api/quantum/research?symbol=' + encodeURIComponent(symbol) + '&payout=' + encodeURIComponent(payout) + '&expiry=' + encodeURIComponent(expiry), { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Research unavailable');
      const r = data.result;
      $('quantum-regime').textContent = r.regime?.name || '—';
      $('quantum-strategy').textContent = r.selectedStrategy || 'None qualified';
      $('quantum-count').textContent = r.outOfSample ? r.outOfSample.trades : '—';
      $('quantum-expectancy').textContent = r.outOfSample?.expectancy === null || !r.outOfSample ? '—' : r.outOfSample.expectancy + ' units';
      $('quantum-status').textContent = r.status + ' · ' + r.message;
      $('quantum-ranking').innerHTML = (r.training || []).map((s, i) =>
        '<div class="trade-row"><b>' + (i + 1) + '. ' + s.strategy + '</b><span>' + s.trades + ' train</span><span>' + fmt(s.winRate) + '% wins</span><span>' + fmt(s.expectancy) + ' exp.</span></div>'
      ).join('') || 'No strategy results.';
      $('quantum-warning').textContent = data.warning || r.message;
    } catch (error) {
      $('quantum-status').textContent = error.message;
      $('quantum-regime').textContent = '—';
      $('quantum-strategy').textContent = '—';
      $('quantum-count').textContent = '—';
      $('quantum-expectancy').textContent = '—';
    } finally {
      run.disabled = false;
    }
  });
})();

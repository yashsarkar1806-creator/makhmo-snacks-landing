/* Builds the live offer-guardrail matrix on the brief page from the same logic as the landing page. */
(function () {
  'use strict';
  const M = window.Makhmo, D = M.data;
  const ranked = M.scoreFlavours({ heat: 1, tang: true, goal: 'any' });
  const rows = [];
  ['IN', 'AU'].forEach((mk) => D.boxes.forEach((b) => [false, true].forEach((sub) => {
    const q = M.priceBox(M.recommendMix(ranked, b.size), b.size, mk, { subscribe: sub });
    const o = M.decideOffer({ quote: q, isFirstOrder: true, trigger: 'exit_intent' });
    rows.push(`<tr><td>${mk}</td><td>${b.label}</td><td>${sub ? 'Yes' : 'No'}</td><td>${M.formatMoney(q.total, mk)}</td><td>${q.discountPct}%</td>
      <td>${o.code ? '<strong>' + o.code + '</strong>' : 'None'}</td><td>${o.marginAfter != null ? Math.round(o.marginAfter * 100) + '%' : '—'}</td><td class="note">${(o.rejected || []).join('<br>') || '—'}</td></tr>`);
  })));
  document.querySelector('#guard-table tbody').innerHTML = rows.join('');
})();

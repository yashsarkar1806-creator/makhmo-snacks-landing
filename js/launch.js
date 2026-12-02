/* Launch calendar page controller (synthetic plan). */
(function () {
  'use strict';
  const M = window.Makhmo, S = window.MakhmoSite, D = M.data;
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const state = { market: 'ALL', type: 'All' };
  const types = ['All'].concat([...new Set(D.launches.map((l) => l.type))]);
  $('#cal-type').innerHTML = types.map((t) => `<button type="button" data-t="${t}" aria-pressed="${t === 'All'}">${t}</button>`).join('');
  const marketLabel = { IN: 'India', AU: 'Australia', BOTH: 'India + Australia' };

  function render() {
    const items = M.upcomingLaunches(new Date(), state.market).filter((l) => state.type === 'All' || l.type === state.type);
    $('#cal-list').innerHTML = items.length ? items.map((l) => {
      const d = new Date(l.date + 'T00:00:00');
      const when = l.daysAway < 0 ? `${-l.daysAway} days ago` : l.daysAway === 0 ? 'Today' : `in ${l.daysAway} days`;
      return `<li class="${l.status}"><div class="date">${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}<small>${d.getFullYear()} · ${when}</small></div>
        <div><strong>${esc(l.title)}</strong> ${l.status === 'soon' ? '<span class="chip soon">Soon</span>' : ''}<br><span class="note">${esc(marketLabel[l.market])} · ${esc(l.type)} · ${esc(l.channel)}</span><p style="margin:6px 0 0">${esc(l.detail)}</p></div>
        <div>${l.status === 'past' ? '' : `<button class="btn small ghost" type="button" data-ics="${l.id}">Add to calendar</button>`}</div></li>`;
    }).join('') : '<li class="note">Nothing planned for this filter.</li>';
    document.querySelectorAll('[data-ics]').forEach((b) => b.addEventListener('click', () => download(b.dataset.ics)));
  }

  function download(id) {
    const ev = D.launches.find((l) => l.id === id);
    const blob = new Blob([M.buildICS(ev)], { type: 'text/calendar' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `makhmo-${ev.id}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    S.track('add_to_calendar', { launch_id: ev.id, launch_title: ev.title, launch_market: ev.market });
  }

  document.querySelectorAll('#cal-market button').forEach((b) => b.addEventListener('click', () => {
    state.market = b.dataset.f;
    document.querySelectorAll('#cal-market button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    S.track('calendar_filter', { filter: 'market', value: state.market }); render();
  }));
  document.querySelectorAll('#cal-type button').forEach((b) => b.addEventListener('click', () => {
    state.type = b.dataset.t;
    document.querySelectorAll('#cal-type button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    S.track('calendar_filter', { filter: 'type', value: state.type }); render();
  }));
  render();
})();

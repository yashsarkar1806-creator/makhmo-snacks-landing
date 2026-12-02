/* Shared site layer: market switch, UTM attribution, GA4-style dataLayer, ?debug=1 inspector.
   No real analytics tag is loaded — events are pushed to window.dataLayer only (portfolio demo). */
(function () {
  'use strict';
  const M = window.Makhmo;
  const qs = new URLSearchParams(location.search);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('makhmo_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('makhmo_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  let vid = store.get('vid', null);
  if (!vid) { vid = 'v' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); store.set('vid', vid); }

  const qMarket = (qs.get('market') || '').toUpperCase();
  let market = ['IN', 'AU'].includes(qMarket) ? qMarket : store.get('market', 'IN');
  store.set('market', market);

  const attribution = M.mergeAttribution(store.get('attr', null), M.parseUTM(location.search), new Date().toISOString());
  store.set('attr', attribution);

  window.dataLayer = window.dataLayer || [];
  const debug = qs.get('debug') === '1';
  const listeners = [];
  function track(event, params) {
    const payload = Object.assign({ event, page: location.pathname.split('/').pop() || 'index.html', market, ts: new Date().toISOString() }, params || {});
    window.dataLayer.push(payload);
    listeners.forEach((fn) => fn(payload));
    return payload;
  }

  function setMarket(m) {
    if (!['IN', 'AU'].includes(m) || m === market) return;
    market = m; store.set('market', m);
    document.querySelectorAll('[data-market-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.marketBtn === m)));
    track('market_switch', { to: m });
    document.dispatchEvent(new CustomEvent('makhmo:market', { detail: m }));
  }

  function initChrome() {
    document.querySelectorAll('[data-market-btn]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.marketBtn === market));
      b.addEventListener('click', () => setMarket(b.dataset.marketBtn));
    });
    document.querySelectorAll('a[data-keep-params]').forEach((a) => {
      const keep = new URLSearchParams();
      ['debug', 'variant'].forEach((k) => { if (qs.get(k)) keep.set(k, qs.get(k)); });
      if ([...keep].length) a.href = a.getAttribute('href').split('?')[0] + '?' + keep.toString();
    });
    if (debug) buildInspector();
  }

  function buildInspector() {
    const panel = document.createElement('aside');
    panel.className = 'debug-panel';
    panel.setAttribute('aria-label', 'dataLayer inspector');
    panel.innerHTML = '<div class="debug-head"><strong>dataLayer inspector</strong><span class="debug-count">0</span><button type="button" class="debug-toggle">Hide</button></div>' +
      '<div class="debug-attr"></div><ol class="debug-list"></ol>';
    document.body.appendChild(panel);
    const list = panel.querySelector('.debug-list');
    const count = panel.querySelector('.debug-count');
    panel.querySelector('.debug-attr').textContent = 'first touch: ' + (attribution.first.utm_source || '(direct)') + ' / ' + (attribution.first.utm_medium || '-') +
      ' · last touch: ' + (attribution.last.utm_source || '(direct)') + ' / ' + (attribution.last.utm_campaign || '-') + ' · visitor ' + vid.slice(0, 8);
    panel.querySelector('.debug-toggle').addEventListener('click', (e) => { panel.classList.toggle('collapsed'); e.target.textContent = panel.classList.contains('collapsed') ? 'Show' : 'Hide'; });
    const render = (p) => {
      const li = document.createElement('li');
      const { event, ts, page, ...rest } = p;
      li.innerHTML = '<b></b> <code></code>';
      li.querySelector('b').textContent = event;
      li.querySelector('code').textContent = JSON.stringify(rest);
      list.prepend(li);
      count.textContent = String(window.dataLayer.length);
    };
    window.dataLayer.forEach(render);
    listeners.push(render);
  }

  window.MakhmoSite = { track, store, get market() { return market; }, setMarket, vid, attribution, debug, qs };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initChrome); else initChrome();
  track('page_view', { utm_source: attribution.last.utm_source, utm_campaign: attribution.last.utm_campaign || null, first_touch_source: attribution.first.utm_source });
})();

/* Store locator page controller (synthetic stockists). */
(function () {
  'use strict';
  const M = window.Makhmo, S = window.MakhmoSite, D = M.data;
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => M.formatMoney(n, S.market);
  let origin = null, originLabel = '';

  function fillSelects() {
    const areas = D.areas.filter((a) => a.market === S.market);
    $('#loc-city').innerHTML = areas.map((a) => `<option value="${a.city}">${a.city}</option>`).join('');
    $('#loc-flavour').innerHTML = D.flavours.filter((f) => f.status === 'live').map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('');
    document.querySelectorAll('.mk-postcode').forEach((e) => { e.textContent = S.market === 'AU' ? 'Postcode' : 'Pincode'; });
    $('#loc-code').placeholder = S.market === 'AU' ? '6000' : '700019';
  }

  function resolveOrigin() {
    const code = $('#loc-code').value.trim();
    $('#loc-code-err').textContent = '';
    $('#loc-code').setAttribute('aria-invalid', 'false');
    if (code) {
      const area = M.areaForPostcode(code, S.market);
      if (!area) {
        $('#loc-code-err').textContent = M.validPostcode(code, S.market) ? 'No stockists mapped for that area yet. Showing the online option.' : (S.market === 'AU' ? 'Enter a 4-digit postcode' : 'Enter a 6-digit pincode');
        $('#loc-code').setAttribute('aria-invalid', String(!M.validPostcode(code, S.market)));
        return M.validPostcode(code, S.market) ? { lat: 0, lon: 0, label: code, none: true } : null;
      }
      $('#loc-city').value = area.city;
      return { lat: area.lat, lon: area.lon, label: `${code} (${area.city})` };
    }
    const a = D.areas.find((x) => x.market === S.market && x.city === $('#loc-city').value);
    return a ? { lat: a.lat, lon: a.lon, label: a.city + ' centre' } : null;
  }

  function search(src) {
    const o = origin && src === 'geo' ? origin : resolveOrigin();
    if (!o) return;
    origin = o; originLabel = o.label;
    const flavour = $('#loc-flavour').value;
    const qty = Math.max(1, Math.min(48, Number($('#loc-qty').value) || 1));
    const radius = Number($('#loc-radius').value);
    const all = o.none ? [] : M.findStockists(o, { market: S.market, radiusKm: radius });
    const withFlavour = all.filter((s) => s.stock.includes(flavour));
    const adv = o.none ? null : M.channelAdvice(o, flavour, qty, S.market);
    const f = M.flavourById(flavour);
    // advice card
    const online = adv ? adv.online : (function () { const q = M.channelAdvice({ lat: 0, lon: 0 }, flavour, qty, S.market); return q.online; })();
    const rec = adv ? adv.recommend : 'online';
    $('#loc-advice').innerHTML = `<div class="advice ${rec}"><strong>${rec === 'store' ? '🏪 Grab it in store' : '📦 Order online'}</strong>: ${esc(adv ? adv.reason : 'No mapped stockists near you yet.')}
      <table style="margin-top:10px"><thead><tr><th scope="col"></th><th scope="col">Per pouch</th><th scope="col">Total</th><th scope="col">When</th></tr></thead><tbody>
      ${adv && adv.store ? `<tr><th scope="row">${esc(adv.store.name)} (${adv.store.km} km)</th><td>${fmt(adv.store.perPouch)}</td><td>${fmt(adv.store.total)} for ${qty}</td><td>Today</td></tr>` : ''}
      <tr><th scope="row">Online ${online.box}-box</th><td>${fmt(online.perPouch)}</td><td>${fmt(online.total)} for ${online.pouches}</td><td>~${online.days} days</td></tr></tbody></table>
      ${rec === 'online' ? '<a class="btn small" style="margin-top:10px" href="index.html#box" data-cta="locator_to_box">Build a box</a>' : ''}</div>`;
    const cta = document.querySelector('[data-cta="locator_to_box"]');
    if (cta) cta.addEventListener('click', () => S.track('cta_click', { cta: 'locator_to_box' }));
    // list
    $('#loc-count').textContent = `${withFlavour.length} with ${f.name} · ${all.length} total within ${radius} km of ${originLabel}`;
    $('#loc-list').innerHTML = all.length ? all.map((s) => {
      const has = s.stock.includes(flavour);
      return `<li><strong>${esc(s.name)}</strong> <span class="chip">${esc(s.type)}</span> <span class="note">${s.km} km</span>${has ? ' <span class="chip">✓ ' + esc(f.name) + '</span>' : ' <span class="chip warn">No ' + esc(f.name) + '</span>'}
        <br><span class="note">Stocks: ${s.stock.map((id) => esc(M.flavourById(id).name)).join(', ')} · shelf ${fmt(s.shelf[S.market])}/pouch</span></li>`;
    }).join('') : '<li class="note">No stockists in range. Widen the radius or order online.</li>';
    renderMap(o, all, flavour, radius);
    S.track('store_search', { source: src || 'form', area: originLabel, flavour, qty, radius_km: radius, results: all.length, results_with_flavour: withFlavour.length, recommendation: rec });
  }

  function renderMap(o, stores, flavour, radius) {
    const map = $('#loc-map');
    if (o.none) { map.innerHTML = ''; return; }
    const scale = Math.max(2, Math.min(radius, Math.max(0, ...stores.map((s) => s.km)) * 1.15));
    const kmPerDegLat = 111, kmPerDegLon = 111 * Math.cos((o.lat * Math.PI) / 180);
    const pos = (s) => {
      const dx = (s.lon - o.lon) * kmPerDegLon, dy = (s.lat - o.lat) * kmPerDegLat;
      return { x: 50 + (dx / scale) * 45, y: 50 - (dy / scale) * 45 };
    };
    map.innerHTML = '<span class="pin you" style="left:50%;top:50%">You</span>' + `<span class="note" style="position:absolute;left:10px;bottom:8px">Frame ≈ ${Math.round(scale * 2)} km across</span>` + stores.map((s) => {
      const p = pos(s);
      return `<span class="pin ${s.stock.includes(flavour) ? '' : 'dim'}" style="left:${Math.max(4, Math.min(96, p.x))}%;top:${Math.max(8, Math.min(98, p.y))}%">${esc(s.name.split(' ')[0])}</span>`;
    }).join('');
  }

  $('#loc-form').addEventListener('submit', (e) => { e.preventDefault(); origin = null; search('form'); });
  $('#loc-city').addEventListener('change', () => { $('#loc-code').value = ''; origin = null; search('city'); });
  $('#loc-flavour').addEventListener('change', () => search(origin && originLabel === 'your location' ? 'geo' : 'form'));
  $('#loc-geo').addEventListener('click', () => {
    if (!navigator.geolocation) { $('#loc-geo-msg').textContent = 'Geolocation is not available in this browser.'; return; }
    $('#loc-geo-msg').textContent = 'Locating… (used only in your browser)';
    navigator.geolocation.getCurrentPosition((p) => {
      origin = { lat: p.coords.latitude, lon: p.coords.longitude, label: 'your location' };
      $('#loc-geo-msg').textContent = 'Using your location. Stockists are synthetic and sit in the launch cities only.';
      search('geo');
    }, () => { $('#loc-geo-msg').textContent = 'Location permission denied. Use a pincode/postcode or city instead.'; }, { timeout: 8000 });
  });
  document.addEventListener('makhmo:market', () => { fillSelects(); $('#loc-code').value = ''; origin = null; search('market'); });
  fillSelects();
  search('initial');
})();

/* Makhmo core logic — pure functions, no DOM. Used by the pages and by node --test.
   Fictional brand, synthetic numbers. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'));
  else root.Makhmo = factory(root.MakhmoData);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const getMarket = (m) => D.markets[m] || D.markets.IN;
  const flavourById = (id) => D.flavours.find((f) => f.id === id);

  function formatMoney(amount, market) {
    const m = getMarket(market);
    const digits = m.code === 'IN' ? 0 : 2;
    const n = Number(amount || 0).toLocaleString(m.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return m.symbol + n;
  }

  /* ---------- Experiment assignment (A/B/C hero) ---------- */
  function hashString(str) { // FNV-1a 32-bit
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  const VARIANTS = ['A', 'B', 'C'];
  function assignVariant(visitorId, override) {
    const o = String(override || '').toUpperCase();
    if (VARIANTS.includes(o)) return { variant: o, forced: true };
    return { variant: VARIANTS[hashString('hero-v1:' + visitorId) % 3], forced: false };
  }

  /* ---------- UTM capture ---------- */
  const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function parseUTM(search) {
    const p = new URLSearchParams(String(search || '').replace(/^\?/, ''));
    const out = {};
    UTM_KEYS.forEach((k) => { const v = (p.get(k) || '').trim().toLowerCase().slice(0, 100); if (v) out[k] = v; });
    return out;
  }
  // First touch is kept forever; last touch is replaced only by a visit that carries UTMs.
  function mergeAttribution(stored, current, nowIso) {
    const s = stored || {};
    const has = Object.keys(current || {}).length > 0;
    const touch = has ? Object.assign({ at: nowIso }, current) : null;
    return {
      first: s.first || touch || { utm_source: '(direct)', at: nowIso },
      last: touch || s.last || s.first || { utm_source: '(direct)', at: nowIso }
    };
  }

  /* ---------- Flavour-finder quiz ---------- */
  // answers: { heat: 0-3, sweet: bool, tang: bool, vegan: bool, avoidMilk: bool, goal: 'protein'|'light'|'treat'|'any' }
  function scoreFlavours(answers, opts) {
    const a = answers || {};
    const includeUpcoming = opts && opts.includeUpcoming;
    return D.flavours
      .filter((f) => includeUpcoming || f.status === 'live')
      .map((f) => {
        let s = 10 - Math.abs((a.heat ?? 1) - f.heat) * 3;
        if (a.sweet) s += f.sweet * 2.5; else s -= f.sweet * 1.5;
        if (a.tang) s += f.tang * 1.5;
        if (a.goal === 'protein') s += (f.protein - 6) * 4;
        if (a.goal === 'light') s += (130 - f.kcal) / 3;
        if (a.goal === 'treat') s += f.sweet + (f.allergens.includes('milk') ? 1 : 0);
        const excluded = Boolean(((a.vegan || a.avoidMilk) && f.allergens.includes('milk')) || (a.vegan && !f.vegan));
        return { id: f.id, name: f.name, score: round2(s), excluded };
      })
      .filter((r) => !r.excluded)
      .sort((x, y) => y.score - x.score || x.id.localeCompare(y.id));
  }
  // Turn quiz ranking into a 12-box mix weighted towards the top match (4/3/3/2 style split).
  function recommendMix(ranked, size) {
    const n = size || 12;
    const top = ranked.slice(0, 4);
    if (!top.length) return {};
    const weights = [0.34, 0.26, 0.22, 0.18].slice(0, top.length);
    const wsum = weights.reduce((a, b) => a + b, 0);
    const mix = {}; let used = 0;
    top.forEach((r, i) => { const q = Math.floor((weights[i] / wsum) * n); mix[r.id] = q; used += q; });
    let i = 0;
    while (used < n) { mix[top[i % top.length].id]++; used++; i++; }
    return mix;
  }

  /* ---------- Box / subscription builder with price anchoring ---------- */
  function boxForSize(size) { return D.boxes.find((b) => b.size === size) || null; }
  function countMix(mix) { return Object.values(mix || {}).reduce((a, b) => a + (Number(b) || 0), 0); }

  // Returns pricing for a mixed box. mix: { flavourId: qty }. Validates that qty === box size.
  function priceBox(mix, size, market, opts) {
    const m = getMarket(market);
    const box = boxForSize(size);
    const o = opts || {};
    const errors = [];
    if (!box) errors.push('Unknown box size');
    const count = countMix(mix);
    if (box && count !== box.size) errors.push(count < box.size ? `Add ${box.size - count} more pouch${box.size - count === 1 ? '' : 'es'}` : `Remove ${count - box.size} pouch${count - box.size === 1 ? '' : 'es'}`);
    let list = 0, shelf = 0, cost = 0;
    Object.entries(mix || {}).forEach(([id, q]) => {
      const f = flavourById(id);
      if (!f) { errors.push('Unknown flavour ' + id); return; }
      if (f.status !== 'live' && q > 0) errors.push(f.name + ' is not available yet');
      list += f.price[m.code] * q; shelf += f.shelf[m.code] * q; cost += f.cost[m.code] * q;
    });
    const boxDisc = box ? box.discount : 0;
    const subDisc = o.subscribe ? D.subscription.discount : 0;
    // discounts compound: box ladder first, then subscribe & save
    const subtotal = round2(list * (1 - boxDisc) * (1 - subDisc));
    const shipping = subtotal >= m.freeShipAt || subtotal === 0 ? 0 : m.shipFee;
    const total = round2(subtotal + shipping);
    return {
      ok: errors.length === 0, errors, market: m.code, size, count,
      anchor: round2(shelf), list: round2(list), subtotal, shipping, total,
      perPouch: count ? round2(subtotal / count) : 0,
      savingsVsShelf: round2(shelf - subtotal),
      savingsPct: shelf ? round2(((shelf - subtotal) / shelf) * 100) : 0,
      discountPct: round2((1 - (1 - boxDisc) * (1 - subDisc)) * 100),
      toFreeShipping: shipping ? round2(m.freeShipAt - subtotal) : 0,
      cogs: round2(cost),
      subscribe: !!o.subscribe, frequency: o.subscribe ? (o.frequency || 4) : null
    };
  }

  // Contribution margin after an extra discount (and shipping cost absorbed by brand when free).
  function marginAfter(quote, extraDiscountPct, absorbShipping, market) {
    const m = getMarket(market || quote.market);
    const revenue = quote.subtotal * (1 - extraDiscountPct);
    const shipCost = absorbShipping ? m.shipFee : 0;
    if (revenue <= 0) return -1;
    return round2((revenue - quote.cogs - shipCost) / revenue);
  }

  /* ---------- First-order / cart-abandonment offer engine ---------- */
  // ctx: { quote, isFirstOrder, trigger: 'exit_intent'|'idle'|'cart_view'|'none', offersShownThisSession, consentEmail }
  // Picks the most generous offer that keeps contribution margin >= floor and total discount <= cap.
  function decideOffer(ctx) {
    const c = ctx || {};
    const q = c.quote;
    const m = getMarket(q && q.market);
    const none = (reason) => ({ type: 'none', code: null, value: 0, reason });
    if (!q || !q.ok || q.count === 0) return none('Cart is empty or incomplete');
    if (!c.trigger || c.trigger === 'none') return none('No trigger');
    if ((c.offersShownThisSession || 0) >= 1) return none('Frequency cap: one offer per session');
    const already = q.discountPct / 100;
    const candidates = [];
    if (c.isFirstOrder) candidates.push({ type: 'percent', value: 0.15, code: 'HELLO15', label: '15% off your first box' });
    if (c.isFirstOrder || c.trigger === 'exit_intent') candidates.push({ type: 'percent', value: 0.1, code: 'CRUNCH10', label: '10% off this order' });
    if (q.shipping > 0) candidates.push({ type: 'free_shipping', value: 0, code: 'SHIPFREE', label: 'Free shipping on this order' });
    candidates.push({ type: 'free_pouch', value: 1, code: 'EXTRAPOUCH', label: 'A free Pink Salt & Pepper pouch in your box' });
    const rejected = [];
    for (const cand of candidates) {
      let mgn, totalDisc = already;
      if (cand.type === 'percent') {
        totalDisc = 1 - (1 - already) * (1 - cand.value);
        mgn = marginAfter(q, cand.value, q.shipping === 0, m.code);
      } else if (cand.type === 'free_shipping') {
        mgn = marginAfter(q, 0, true, m.code);
      } else {
        const extra = flavourById('salt').cost[m.code];
        const rev = q.subtotal;
        mgn = round2((rev - q.cogs - extra - (q.shipping === 0 ? m.shipFee : 0)) / rev);
      }
      if (totalDisc > m.maxTotalDiscount + 1e-9) { rejected.push(`${cand.code}: total discount ${Math.round(totalDisc * 100)}% > cap ${Math.round(m.maxTotalDiscount * 100)}%`); continue; }
      if (mgn < m.marginFloor) { rejected.push(`${cand.code}: margin ${Math.round(mgn * 100)}% < floor ${Math.round(m.marginFloor * 100)}%`); continue; }
      return Object.assign({}, cand, { marginAfter: mgn, totalDiscountPct: round2(totalDisc * 100), trigger: c.trigger, rejected, reason: 'Best offer within margin floor and discount cap' });
    }
    return Object.assign(none('No offer clears the margin guardrail'), { rejected });
  }

  // Abandoned-cart reminder schedule (only with marketing consent). Offer only on the 2nd touch and only if eligible.
  function abandonmentSequence(abandonedAtIso, hasConsent, offer) {
    if (!hasConsent) return [];
    const t0 = new Date(abandonedAtIso).getTime();
    const at = (h) => new Date(t0 + h * 3600e3).toISOString();
    const seq = [
      { step: 1, at: at(1), channel: 'email', message: 'You left some crunch behind — your box is saved.', offer: null },
      { step: 2, at: at(24), channel: 'email', message: 'Still thinking? Here is what people pair with your top flavour.', offer: offer && offer.type !== 'none' ? offer.code : null },
      { step: 3, at: at(72), channel: 'email', message: 'Last call: your saved box expires tonight.', offer: null }
    ];
    return seq;
  }

  /* ---------- Validation (lead capture + sampling) ---------- */
  const reEmail = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
  function normPhone(p) { return String(p || '').replace(/[\s()-]/g, ''); }
  function validPhone(phone, market) {
    const p = normPhone(phone);
    if (market === 'AU') return /^(\+614|04)\d{8}$/.test(p);
    return /^(\+91)?[6-9]\d{9}$/.test(p);
  }
  function validPostcode(code, market) {
    const c = String(code || '').trim();
    return market === 'AU' ? /^\d{4}$/.test(c) : /^[1-9]\d{5}$/.test(c);
  }
  function areaForPostcode(code, market) {
    const c = String(code || '').trim();
    if (!validPostcode(c, market)) return null;
    return D.areas.find((a) => a.market === market && c.startsWith(a.prefix)) || null;
  }

  function validateLead(form) {
    const f = form || {}; const errors = {};
    const market = f.market === 'AU' ? 'AU' : 'IN';
    if (!f.name || String(f.name).trim().length < 2) errors.name = 'Please enter your name';
    if (!reEmail.test(String(f.email || '').trim())) errors.email = 'Enter a valid email';
    if (f.phone && !validPhone(f.phone, market)) errors.phone = market === 'AU' ? 'Use an AU mobile, e.g. 0412 345 678' : 'Use a 10-digit Indian mobile';
    if (!f.consent) errors.consent = 'Tick the box so we can email you';
    return { ok: Object.keys(errors).length === 0, errors };
  }

  // Household key used for one-sample-per-household dedupe (lower-cased, punctuation-stripped address + postcode + phone tail).
  function householdKey(f) {
    const addr = String(f.address || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return hashString(addr + '|' + String(f.postcode || '').trim() + '|' + normPhone(f.phone).slice(-8)).toString(36);
  }

  // Sampling request: eligibility + validation. state: { seenHouseholds: Set|array, emailsUsed: Set|array, todayCount, dailyCap }
  function validateSampleRequest(form, state) {
    const f = form || {}; const s = state || {};
    const market = f.market === 'AU' ? 'AU' : 'IN';
    const errors = {};
    if (!f.name || String(f.name).trim().length < 2) errors.name = 'Please enter your name';
    if (!reEmail.test(String(f.email || '').trim())) errors.email = 'Enter a valid email';
    if (!validPhone(f.phone, market)) errors.phone = market === 'AU' ? 'Use an AU mobile, e.g. 0412 345 678' : 'Use a 10-digit Indian mobile';
    if (!f.address || String(f.address).trim().length < 8) errors.address = 'Enter a full delivery address';
    if (!validPostcode(f.postcode, market)) errors.postcode = market === 'AU' ? 'Enter a 4-digit postcode' : 'Enter a 6-digit pincode';
    const fl = flavourById(f.flavour);
    if (!fl || fl.status !== 'live') errors.flavour = 'Pick a sample flavour';
    else if (fl.allergens.length && !f.allergenAck) errors.allergenAck = `This flavour contains ${fl.allergens.join(', ')} — please confirm`;
    if (!f.consent) errors.consent = 'Consent is needed to send your sample';
    if (Object.keys(errors).length) return { ok: false, status: 'invalid', errors };

    const area = areaForPostcode(f.postcode, market);
    if (!area) return { ok: false, status: 'not_serviceable', errors: { postcode: 'Sampling is live in Kolkata, Bengaluru, Mumbai, Delhi, Perth, Sydney and Melbourne for now — join the waitlist instead' } };
    const has = (coll, v) => (coll instanceof Set ? coll.has(v) : (coll || []).includes(v));
    const key = householdKey(f);
    const email = String(f.email).trim().toLowerCase();
    if (has(s.seenHouseholds, key) || has(s.emailsUsed, email)) return { ok: false, status: 'duplicate', errors: { form: 'Looks like this household already has a sample on the way — one per home keeps it fair' } };
    if ((s.todayCount || 0) >= (s.dailyCap || 200)) return { ok: false, status: 'cap_reached', errors: { form: "Today's sample packs are gone — you're on tomorrow's list" } };
    const dispatchDays = market === 'AU' ? 4 : 2;
    return { ok: true, status: 'accepted', errors: {}, householdKey: key, city: area.city, flavour: fl.id, dispatchDays,
      followUp: { day: dispatchDays + 5, message: `How was ${fl.name}? Here is ${market === 'AU' ? 'A$5' : '₹100'} off a first box.` } };
  }

  /* ---------- Retail vs DTC store locator ---------- */
  function haversineKm(a, b) {
    const R = 6371, toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function findStockists(origin, opts) {
    const o = opts || {};
    const radius = o.radiusKm || 25;
    return D.stockists
      .filter((s) => !o.market || s.market === o.market)
      .map((s) => Object.assign({}, s, { km: round2(haversineKm(origin, s)) }))
      .filter((s) => s.km <= radius && (!o.flavour || s.stock.includes(o.flavour)))
      .sort((a, b) => a.km - b.km);
  }
  // Recommend store vs online for a shopper wanting `qty` pouches of `flavourId`.
  function channelAdvice(origin, flavourId, qty, market) {
    const m = getMarket(market);
    const f = flavourById(flavourId);
    const n = Math.max(1, qty || 1);
    const near = findStockists(origin, { market: m.code, flavour: flavourId, radiusKm: 25 });
    const nearest = near[0] || null;
    // Online: best box price per pouch for this quantity (no subscription), shipping when under threshold.
    const size = n >= 24 ? 24 : n >= 12 ? 12 : 6;
    const box = boxForSize(size);
    const onlinePer = f.price[m.code] * (1 - box.discount);
    const onlineSub = onlinePer * Math.max(n, 6);
    const onlineShip = onlineSub >= m.freeShipAt ? 0 : m.shipFee;
    const online = { total: round2(onlineSub + onlineShip), perPouch: round2((onlineSub + onlineShip) / Math.max(n, 6)), days: m.deliveryDays, box: size, pouches: Math.max(n, 6) };
    if (!nearest) return { recommend: 'online', nearest: null, online, store: null, reason: 'No stockist with this flavour within 25 km — order online.' };
    const shelf = nearest.shelf[m.code];
    const store = { total: round2(shelf * n), perPouch: shelf, km: nearest.km, name: nearest.name };
    const perDiffPct = (shelf - online.perPouch) / online.perPouch;
    let recommend, reason;
    if (n <= 3) { recommend = 'store'; reason = `Just ${n} pouch${n > 1 ? 'es' : ''}? ${nearest.name} is ${nearest.km} km away — grab it today.`; }
    else if (perDiffPct > 0.08) { recommend = 'online'; reason = `Online works out ${Math.round(perDiffPct * 100)}% cheaper per pouch for ${n}+ pouches and arrives in ~${m.deliveryDays} days.`; }
    else if (nearest.km <= 5) { recommend = 'store'; reason = perDiffPct <= 0 ? `${nearest.name} is cheaper per pouch than online and only ${nearest.km} km away.` : `Shelf price is within 8% of online and the store is only ${nearest.km} km away.`; }
    else { recommend = 'online'; reason = `Nearest stockist is ${nearest.km} km away; delivery saves the trip.`; }
    return { recommend, nearest, online, store, reason };
  }

  /* ---------- Launch calendar ---------- */
  function daysUntil(dateIso, now) {
    const d = new Date(dateIso + 'T00:00:00');
    const n = new Date(now); n.setHours(0, 0, 0, 0);
    return Math.round((d - n) / 864e5);
  }
  function upcomingLaunches(now, market) {
    return D.launches
      .filter((l) => !market || market === 'ALL' || l.market === market || l.market === 'BOTH')
      .map((l) => Object.assign({}, l, { daysAway: daysUntil(l.date, now) }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((l) => Object.assign(l, { status: l.daysAway < 0 ? 'past' : l.daysAway <= 14 ? 'soon' : 'planned' }));
  }
  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function buildICS(ev, stampIso) {
    const d = ev.date.replace(/-/g, '');
    const next = new Date(ev.date + 'T00:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
    const end = next.toISOString().slice(0, 10).replace(/-/g, '');
    const stamp = (stampIso || new Date().toISOString()).replace(/[-:]/g, '').replace(/\.\d+/, '').slice(0, 15) + 'Z';
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Makhmo (fictional)//Launch Calendar//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT', `UID:${ev.id}@makhmo.example`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${icsEscape('Makhmo: ' + ev.title)}`, `DESCRIPTION:${icsEscape(ev.detail + ' (fictional brand)')}`,
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n') + '\r\n';
  }

  return {
    formatMoney, hashString, assignVariant, VARIANTS, parseUTM, mergeAttribution, UTM_KEYS,
    scoreFlavours, recommendMix, priceBox, countMix, marginAfter, decideOffer, abandonmentSequence,
    validPhone, validPostcode, areaForPostcode, validateLead, householdKey, validateSampleRequest,
    haversineKm, findStockists, channelAdvice, daysUntil, upcomingLaunches, buildICS, flavourById, data: D
  };
});

// Unit tests for the pure marketing logic in js/core.js (run: node --test)
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/core.js');
const D = M.data;

const fullMix = (size) => M.recommendMix(M.scoreFlavours({ heat: 1, tang: true }), size);

test('data integrity: flavours, stockists and launches are consistent', () => {
  D.flavours.forEach((f) => ['IN', 'AU'].forEach((m) => {
    assert.ok(f.price[m] > f.cost[m], `${f.id} price > cost in ${m}`);
    assert.ok(f.shelf[m] >= f.price[m], `${f.id} shelf >= DTC list in ${m}`);
  }));
  D.stockists.forEach((s) => {
    s.stock.forEach((id) => assert.equal(M.flavourById(id).status, 'live', `${s.id} stocks live flavour ${id}`));
    assert.ok(s.shelf[s.market] > 0);
    assert.ok(D.areas.some((a) => a.city === s.city && a.market === s.market));
  });
  D.launches.forEach((l) => assert.match(l.date, /^\d{4}-\d{2}-\d{2}$/));
});

test('formatMoney uses ₹ with no decimals and A$ with cents', () => {
  assert.equal(M.formatMoney(1609.2, 'IN'), '₹1,609');
  assert.equal(M.formatMoney(70.16, 'AU'), 'A$70.16');
});

test('assignVariant is sticky, roughly balanced and can be forced', () => {
  assert.equal(M.assignVariant('abc').variant, M.assignVariant('abc').variant);
  const counts = { A: 0, B: 0, C: 0 };
  for (let i = 0; i < 3000; i++) counts[M.assignVariant('visitor-' + i).variant]++;
  Object.values(counts).forEach((n) => assert.ok(n > 850 && n < 1150, JSON.stringify(counts)));
  assert.deepEqual(M.assignVariant('abc', 'c'), { variant: 'C', forced: true });
  assert.equal(M.assignVariant('abc', 'Z').forced, false);
});

test('parseUTM lower-cases, trims and ignores unknown keys', () => {
  assert.deepEqual(M.parseUTM('?utm_source=Instagram&utm_medium=Paid_Social&utm_campaign=%20holi_box%20&foo=1'),
    { utm_source: 'instagram', utm_medium: 'paid_social', utm_campaign: 'holi_box' });
  assert.deepEqual(M.parseUTM(''), {});
});

test('mergeAttribution keeps first touch and updates last touch only with UTMs', () => {
  const a1 = M.mergeAttribution(null, { utm_source: 'google' }, 't1');
  assert.equal(a1.first.utm_source, 'google');
  const a2 = M.mergeAttribution(a1, {}, 't2');
  assert.equal(a2.last.utm_source, 'google');
  const a3 = M.mergeAttribution(a2, { utm_source: 'meta' }, 't3');
  assert.equal(a3.first.utm_source, 'google');
  assert.equal(a3.last.utm_source, 'meta');
  assert.equal(M.mergeAttribution(null, {}, 't').first.utm_source, '(direct)');
});

test('quiz: heat lovers get Peri Peri first, sweet tooth gets Jaggery, vegan/no-milk excludes cheese', () => {
  assert.equal(M.scoreFlavours({ heat: 3 })[0].id, 'peri');
  assert.equal(M.scoreFlavours({ heat: 0, sweet: true })[0].id, 'jaggery');
  assert.ok(!M.scoreFlavours({ vegan: true }).some((r) => r.id === 'cheese'));
  assert.ok(!M.scoreFlavours({ avoidMilk: true }).some((r) => r.id === 'cheese'));
  assert.ok(!M.scoreFlavours({}).some((r) => r.id === 'tandoori'), 'upcoming flavours excluded by default');
});

test('recommendMix fills the box exactly, weighted to the top match', () => {
  [6, 12, 24].forEach((n) => {
    const ranked = M.scoreFlavours({ heat: 3, tang: true });
    const mix = M.recommendMix(ranked, n);
    assert.equal(M.countMix(mix), n);
    const top = ranked[0].id;
    assert.ok(Object.values(mix).every((q) => q <= mix[top]));
  });
  assert.deepEqual(M.recommendMix([], 12), {});
});

test('priceBox: incomplete box errors, discounts compound, anchor > price', () => {
  const bad = M.priceBox({ peri: 5 }, 6, 'IN');
  assert.equal(bad.ok, false);
  assert.match(bad.errors[0], /Add 1 more pouch$/);
  assert.equal(M.priceBox({ peri: 7 }, 6, 'IN').errors[0], 'Remove 1 pouch');
  assert.equal(M.priceBox({ tandoori: 6 }, 6, 'IN').ok, false, 'upcoming flavour not buyable');
  const q = M.priceBox({ peri: 12 }, 12, 'IN', { subscribe: true });
  assert.equal(q.list, 1788);
  assert.equal(q.subtotal, 1448.28); // 1788 × 0.9 × 0.9
  assert.equal(q.discountPct, 19);
  assert.ok(q.anchor > q.subtotal && q.savingsVsShelf > 0);
  assert.equal(q.frequency, 4);
});

test('priceBox: free-shipping threshold per market', () => {
  const au6 = M.priceBox({ salt: 6 }, 6, 'AU'); // 35.94 < A$49
  assert.equal(au6.shipping, 8.95);
  assert.equal(au6.toFreeShipping, 13.06);
  const in6 = M.priceBox({ salt: 6 }, 6, 'IN'); // ₹834 >= ₹599
  assert.equal(in6.shipping, 0);
  assert.equal(in6.total, 834);
});

test('decideOffer: first-time buyer gets HELLO15 on a small box', () => {
  const q = M.priceBox(fullMix(6), 6, 'IN');
  const o = M.decideOffer({ quote: q, isFirstOrder: true, trigger: 'exit_intent' });
  assert.equal(o.code, 'HELLO15');
  assert.ok(o.marginAfter >= D.markets.IN.marginFloor);
});

test('decideOffer: discount cap skips stacked percent offers on a subscribed 12-box', () => {
  const q = M.priceBox(fullMix(12), 12, 'IN', { subscribe: true }); // 19% base
  const o = M.decideOffer({ quote: q, isFirstOrder: true, trigger: 'idle' });
  assert.equal(o.code, 'CRUNCH10'); // 1-(0.81×0.9)=27.1% ≤ 30%; HELLO15 → 31.2% rejected
  assert.match(o.rejected[0], /^HELLO15: total discount 31% > cap 30%/);
});

test('decideOffer: returning customer on idle gets no percent offer, frequency cap and empty cart suppress', () => {
  const q = M.priceBox(fullMix(6), 6, 'AU'); // under A$49 → shipping charged
  const o = M.decideOffer({ quote: q, isFirstOrder: false, trigger: 'idle' });
  assert.equal(o.type, 'free_shipping');
  assert.equal(M.decideOffer({ quote: q, isFirstOrder: true, trigger: 'idle', offersShownThisSession: 1 }).type, 'none');
  assert.equal(M.decideOffer({ quote: M.priceBox({}, 6, 'IN'), isFirstOrder: true, trigger: 'idle' }).type, 'none');
  assert.equal(M.decideOffer({ quote: q, isFirstOrder: true, trigger: 'none' }).reason, 'No trigger');
});

test('decideOffer: margin floor blocks offers when costs are high', () => {
  const q = M.priceBox(fullMix(24), 24, 'AU', { subscribe: true });
  const pricey = Object.assign({}, q, { cogs: q.subtotal * 0.62 }); // 38% margin before offer and absorbed shipping
  const o = M.decideOffer({ quote: pricey, isFirstOrder: true, trigger: 'exit_intent' });
  assert.equal(o.type, 'none');
  assert.ok(o.rejected.some((r) => /margin \d+% < floor 35%/.test(r)));
});

test('abandonmentSequence needs consent and only puts the offer in step 2', () => {
  assert.deepEqual(M.abandonmentSequence('2026-12-02T10:00:00.000Z', false, null), []);
  const seq = M.abandonmentSequence('2026-12-02T10:00:00.000Z', true, { type: 'percent', code: 'HELLO15' });
  assert.deepEqual(seq.map((s) => s.at), ['2026-12-02T11:00:00.000Z', '2026-12-03T10:00:00.000Z', '2026-12-05T10:00:00.000Z']);
  assert.deepEqual(seq.map((s) => s.offer), [null, 'HELLO15', null]);
});

test('phone and postcode validation by market', () => {
  assert.ok(M.validPhone('98300 12345', 'IN'));
  assert.ok(M.validPhone('+919830012345', 'IN'));
  assert.ok(!M.validPhone('5830012345', 'IN'));
  assert.ok(M.validPhone('0412 345 678', 'AU'));
  assert.ok(M.validPhone('+61412345678', 'AU'));
  assert.ok(!M.validPhone('0312345678', 'AU'));
  assert.ok(M.validPostcode('700019', 'IN') && !M.validPostcode('070001', 'IN'));
  assert.ok(M.validPostcode('6000', 'AU') && !M.validPostcode('600', 'AU'));
  assert.equal(M.areaForPostcode('560038', 'IN').city, 'Bengaluru');
  assert.equal(M.areaForPostcode('6008', 'AU').city, 'Perth');
  assert.equal(M.areaForPostcode('4000', 'AU'), null);
});

test('validateLead requires name, email and consent; phone optional but checked', () => {
  assert.equal(M.validateLead({ name: 'Asha', email: 'asha@example.com', consent: true }).ok, true);
  const r = M.validateLead({ name: 'A', email: 'nope', phone: '123', consent: false });
  assert.deepEqual(Object.keys(r.errors).sort(), ['consent', 'email', 'name', 'phone']);
});

const goodSample = { market: 'IN', name: 'Asha Roy', email: 'asha@example.com', phone: '9830012345', address: '12 Lake Road, Ballygunge', postcode: '700019', flavour: 'pudina', consent: true };

test('sampling: accepted request returns city, dispatch and follow-up', () => {
  const r = M.validateSampleRequest(goodSample, {});
  assert.equal(r.status, 'accepted');
  assert.equal(r.city, 'Kolkata');
  assert.equal(r.dispatchDays, 2);
  assert.match(r.followUp.message, /₹100 off/);
});

test('sampling: allergen acknowledgement, serviceability, household dedupe and daily cap', () => {
  const cheese = M.validateSampleRequest(Object.assign({}, goodSample, { flavour: 'cheese' }), {});
  assert.equal(cheese.status, 'invalid');
  assert.match(cheese.errors.allergenAck, /milk/);
  assert.equal(M.validateSampleRequest(Object.assign({}, goodSample, { flavour: 'cheese', allergenAck: true }), {}).ok, true);
  assert.equal(M.validateSampleRequest(Object.assign({}, goodSample, { postcode: '226001' }), {}).status, 'not_serviceable');
  const key = M.householdKey(goodSample);
  // same address with different punctuation/case and a new email is still the same household
  const sneaky = Object.assign({}, goodSample, { email: 'other@example.com', address: '12, LAKE ROAD Ballygunge' });
  assert.equal(M.validateSampleRequest(sneaky, { seenHouseholds: new Set([key]) }).status, 'duplicate');
  assert.equal(M.validateSampleRequest(goodSample, { emailsUsed: ['asha@example.com'] }).status, 'duplicate');
  assert.equal(M.validateSampleRequest(goodSample, { todayCount: 200, dailyCap: 200 }).status, 'cap_reached');
  const bad = M.validateSampleRequest({ market: 'AU', flavour: 'tandoori' }, {});
  assert.deepEqual(Object.keys(bad.errors).sort(), ['address', 'consent', 'email', 'flavour', 'name', 'phone', 'postcode']);
});

test('haversineKm matches a known distance (Kolkata to Mumbai ≈ 1,650 km)', () => {
  const d = M.haversineKm({ lat: 22.5726, lon: 88.3639 }, { lat: 19.076, lon: 72.8777 });
  assert.ok(d > 1630 && d < 1670, String(d));
});

test('findStockists filters by market, flavour and radius and sorts by distance', () => {
  const kol = { lat: 22.5726, lon: 88.3639 };
  const all = M.findStockists(kol, { market: 'IN', radiusKm: 25 });
  assert.deepEqual(all.map((s) => s.city), ['Kolkata', 'Kolkata', 'Kolkata']);
  for (let i = 1; i < all.length; i++) assert.ok(all[i].km >= all[i - 1].km);
  assert.deepEqual(M.findStockists(kol, { market: 'IN', flavour: 'cheese' }).map((s) => s.id), ['k3']);
  assert.equal(M.findStockists(kol, { market: 'AU' }).length, 0);
});

test('channelAdvice: store for a couple of pouches, online for bulk, online when no stockist', () => {
  const kol = { lat: 22.55, lon: 88.36 };
  assert.equal(M.channelAdvice(kol, 'peri', 2, 'IN').recommend, 'store');
  const bulk = M.channelAdvice(kol, 'peri', 12, 'IN');
  assert.equal(bulk.recommend, 'online');
  assert.equal(bulk.online.box, 12);
  assert.ok(bulk.online.perPouch < bulk.store.perPouch);
  const none = M.channelAdvice({ lat: 26.85, lon: 80.95 }, 'peri', 2, 'IN'); // Lucknow: no stockists
  assert.equal(none.recommend, 'online');
  assert.equal(none.nearest, null);
  const perth = M.channelAdvice({ lat: -31.95, lon: 115.86 }, 'cheese', 6, 'AU');
  assert.equal(perth.recommend, 'store'); // shelf cheaper than online once shipping is added
  assert.match(perth.reason, /cheaper per pouch than online/);
});

test('upcomingLaunches: market filter, sort order and status', () => {
  const now = new Date('2026-12-02T09:00:00');
  const inOnly = M.upcomingLaunches(now, 'IN');
  assert.ok(inOnly.every((l) => l.market === 'IN' || l.market === 'BOTH'));
  const all = M.upcomingLaunches(now, 'ALL');
  assert.equal(all.length, D.launches.length);
  assert.deepEqual(all.map((l) => l.date), [...all.map((l) => l.date)].sort());
  assert.equal(all[0].daysAway, 10);
  assert.equal(all[0].status, 'soon');
  assert.equal(M.upcomingLaunches(new Date('2027-02-01T09:00:00'), 'ALL')[0].status, 'past');
});

test('buildICS produces a valid all-day VEVENT with escaped text', () => {
  const ics = M.buildICS({ id: 'x1', date: '2027-01-31', title: 'Drop; with, commas', detail: 'Line' }, '2026-12-02T03:30:00.000Z');
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201\r\n/);
  assert.match(ics, /DTSTAMP:20261202T033000Z/);
  assert.match(ics, /SUMMARY:Makhmo: Drop\\; with\\, commas/);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

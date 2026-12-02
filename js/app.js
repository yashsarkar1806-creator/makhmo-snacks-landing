/* Makhmo landing page controller. Logic lives in core.js; this file only wires the DOM. */
(function () {
  'use strict';
  const M = window.Makhmo, S = window.MakhmoSite, D = M.data;
  const $ = (sel) => document.querySelector(sel);
  const fmt = (n) => M.formatMoney(n, S.market);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const live = D.flavours.filter((f) => f.status === 'live');

  /* ---------- A/B/C hero ---------- */
  const HERO = {
    A: { angle: 'protein', eyebrow: 'Roasted makhana · 6 g protein a pouch', title: 'The crunch that pulls its weight.', sub: 'Popped fox nuts, slow-roasted in a little cold-pressed oil and dusted with big Indian flavours. A snack you reach for at 4 pm and don\'t regret at 5.', cta: 'Find my flavour' },
    B: { angle: 'swap', eyebrow: 'The 4 pm swap', title: 'Keep the crunch. Lose the fried.', sub: 'Everything you like about a bag of chips (salty, loud, moreish) with roughly 20% fewer calories and more protein. Same aisle habit, better pouch.', cta: 'Build a swap box' },
    C: { angle: 'flavour', eyebrow: 'Big desi flavour, popped', title: 'Pudina chaat. Peri peri. Gur caramel.', sub: 'Street-food flavours on roasted makhana: tangy, smoky, a little sweet. Pick a heat level and we\'ll pick the pouches.', cta: 'Take the flavour quiz' }
  };
  const assign = M.assignVariant(S.vid, S.qs.get('variant'));
  const hero = HERO[assign.variant];
  $('#hero-eyebrow').textContent = hero.eyebrow;
  $('#hero-title').textContent = hero.title;
  $('#hero-sub').textContent = hero.sub;
  $('#hero-cta').textContent = hero.cta;
  if (assign.variant === 'B') $('#hero-cta').setAttribute('href', '#box');
  $('#variant-tag').textContent = S.debug ? `Experiment hero_v1 · variant ${assign.variant} (${hero.angle})${assign.forced ? ' · forced via ?variant=' : ''}` : '';
  S.track('experiment_impression', { experiment_id: 'hero_v1', variant: assign.variant, angle: hero.angle, forced: assign.forced });
  document.querySelectorAll('[data-cta]').forEach((a) => a.addEventListener('click', () => S.track('cta_click', { cta: a.dataset.cta, variant: assign.variant })));

  /* ---------- Market-dependent copy ---------- */
  function applyMarketCopy() {
    document.querySelectorAll('.mk-name').forEach((e) => { e.textContent = S.market === 'AU' ? 'Australia' : 'India'; });
    document.querySelectorAll('.mk-postcode').forEach((e) => { e.textContent = S.market === 'AU' ? 'Postcode' : 'Pincode'; });
    $('#s-phone').placeholder = S.market === 'AU' ? '0412 345 678' : '98300 12345';
    $('#s-postcode').placeholder = S.market === 'AU' ? '6000' : '700019';
  }

  /* ---------- Flavour grid ---------- */
  function renderFlavours() {
    $('#flavour-grid').innerHTML = D.flavours.map((f) => `
      <article class="flavour" style="--c:${f.color}">
        <h3>${esc(f.name)}</h3><p class="note">${esc(f.tagline)}</p>
        <div class="meta"><span class="heat" aria-label="heat ${f.heat} of 3">${'🌶'.repeat(f.heat) || 'no heat'}</span><span>${f.protein} g protein / pouch*</span><span>${f.kcal} kcal / 30 g*</span></div>
        <div>${f.vegan ? '<span class="chip">Vegan</span> ' : ''}${f.allergens.map((a) => `<span class="chip warn">Contains ${esc(a)}</span>`).join(' ')}${f.status !== 'live' ? '<span class="chip soon">Coming soon</span>' : ''}</div>
        <p><strong>${fmt(f.price[S.market])}</strong> <span class="note">· shelf ${fmt(f.shelf[S.market])}</span></p>
      </article>`).join('') + '<p class="note" style="grid-column:1/-1">*Synthetic, illustrative nutrition for a fictional product.</p>';
  }

  /* ---------- Quiz ---------- */
  let lastRanking = null;
  $('#quiz-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const answers = { heat: Number(fd.get('heat')), sweet: fd.has('sweet'), tang: fd.has('tang'), goal: fd.get('goal'), vegan: fd.has('vegan'), avoidMilk: fd.has('avoidMilk') };
    lastRanking = M.scoreFlavours(answers);
    const max = Math.max(...lastRanking.map((r) => r.score), 1);
    $('#quiz-results').innerHTML = lastRanking.map((r, i) => `<li><span>${i + 1}. ${esc(r.name)}</span><span class="bar" aria-hidden="true"><span style="width:${Math.max(4, (r.score / max) * 100)}%"></span></span></li>`).join('');
    $('#quiz-apply').disabled = !lastRanking.length;
    S.track('quiz_complete', { top_match: lastRanking[0] && lastRanking[0].id, heat: answers.heat, goal: answers.goal, vegan: answers.vegan });
    const top = lastRanking[0];
    if (top && $('#s-flavour').value === live[0].id) { $('#s-flavour').value = top.id; syncAllergen(); }
  });
  $('#quiz-apply').addEventListener('click', () => {
    if (!lastRanking) return;
    state.size = 12; state.mix = M.recommendMix(lastRanking, 12); state.offer = null;
    S.track('quiz_mix_applied', { mix: JSON.stringify(state.mix) });
    renderBuilder();
    $('#box').scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------- Box builder ---------- */
  const state = { size: 12, mix: {}, offer: null, offersShown: 0, checkedOut: false };
  live.forEach((f) => { state.mix[f.id] = 0; });
  state.mix.peri = 3; state.mix.pudina = 3; state.mix.salt = 3; state.mix.jaggery = 3;

  function quote() { return M.priceBox(state.mix, state.size, S.market, { subscribe: $('#sub-toggle').checked, frequency: Number($('#sub-freq').value) }); }

  function renderSizes() {
    $('#size-picker').innerHTML = D.boxes.map((b) => {
      const perPouch = live.reduce((a, f) => a + f.price[S.market], 0) / live.length * (1 - b.discount);
      return `<button type="button" class="size-btn" data-size="${b.size}" aria-pressed="${b.size === state.size}">${b.badge ? `<span class="badge">${b.badge}</span>` : ''}<strong>${b.label}</strong><br><span class="note">${b.discount ? `${Math.round(b.discount * 100)}% off · ` : ''}~${fmt(perPouch)}/pouch</span></button>`;
    }).join('');
    document.querySelectorAll('.size-btn').forEach((btn) => btn.addEventListener('click', () => {
      const size = Number(btn.dataset.size);
      if (size === state.size) return;
      // rescale the current mix to the new size, keeping proportions
      const count = M.countMix(state.mix) || 1;
      const next = {}; let used = 0;
      const ids = Object.keys(state.mix).sort((a, b) => state.mix[b] - state.mix[a]);
      ids.forEach((id) => { next[id] = Math.floor((state.mix[id] / count) * size); used += next[id]; });
      let i = 0; while (used < size) { next[ids[i % ids.length]]++; used++; i++; }
      state.mix = next; state.size = size; state.offer = null;
      S.track('box_size_select', { box_size: size });
      renderBuilder();
    }));
  }

  function renderBuilder() {
    renderSizes();
    const count = M.countMix(state.mix);
    $('#mix-rows').innerHTML = live.map((f) => `
      <div class="mix-row" style="--c:${f.color}"><span class="dot"></span><span><strong>${esc(f.name)}</strong><br><span class="note">${fmt(f.price[S.market])} list${f.allergens.length ? ' · contains ' + f.allergens.join(', ') : ''}</span></span>
      <button type="button" class="step" data-dec="${f.id}" aria-label="Remove one ${esc(f.name)}" ${state.mix[f.id] ? '' : 'disabled'}>−</button>
      <span class="qty" aria-live="polite">${state.mix[f.id] || 0}</span>
      <button type="button" class="step" data-inc="${f.id}" aria-label="Add one ${esc(f.name)}" ${count >= state.size ? 'disabled' : ''}>+</button></div>`).join('');
    document.querySelectorAll('[data-inc]').forEach((b) => b.addEventListener('click', () => changeQty(b.dataset.inc, 1)));
    document.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', () => changeQty(b.dataset.dec, -1)));
    renderSummary();
  }

  function changeQty(id, d) {
    const count = M.countMix(state.mix);
    if (d > 0 && count >= state.size) return;
    state.mix[id] = Math.max(0, (state.mix[id] || 0) + d);
    state.offer = null;
    if (d > 0) S.track('add_to_cart', { currency: D.markets[S.market].currency, value: M.flavourById(id).price[S.market], items: [{ item_id: id, quantity: 1 }] });
    else S.track('remove_from_cart', { items: [{ item_id: id, quantity: 1 }] });
    renderBuilder();
  }

  function renderSummary() {
    const q = quote();
    $('#mix-status').textContent = q.ok ? `✓ ${q.count}/${q.size} pouches: box complete` : `${q.count}/${q.size} pouches · ${q.errors.join('; ')}`;
    $('#mix-status').className = q.ok ? 'note ok' : 'note';
    $('#sum-anchor').textContent = fmt(q.anchor);
    $('#sum-list').textContent = fmt(q.list);
    $('#sum-disc').textContent = q.discountPct ? `−${fmt(q.list - q.subtotal)} (${q.discountPct}%)` : '—';
    let subtotal = q.subtotal, shipping = q.shipping;
    if (state.offer && q.ok) {
      $('#sum-offer-line').hidden = false;
      $('#sum-offer-code').textContent = state.offer.code;
      if (state.offer.type === 'percent') { const off = Math.round(q.subtotal * state.offer.value * 100) / 100; subtotal -= off; $('#sum-offer').textContent = '−' + fmt(off); }
      else if (state.offer.type === 'free_shipping') { shipping = 0; $('#sum-offer').textContent = 'Free shipping'; }
      else $('#sum-offer').textContent = '+1 free pouch';
    } else $('#sum-offer-line').hidden = true;
    $('#sum-ship').textContent = shipping ? fmt(shipping) : 'Free';
    const m = D.markets[S.market];
    $('#ship-bar').style.width = Math.min(100, (q.subtotal / m.freeShipAt) * 100) + '%';
    $('#ship-msg').textContent = q.toFreeShipping > 0 ? `Add ${fmt(q.toFreeShipping)} more for free shipping (free over ${fmt(m.freeShipAt)}). Try a bigger box.` : `Free shipping unlocked (over ${fmt(m.freeShipAt)}).`;
    $('#sum-total').textContent = fmt(subtotal + shipping);
    $('#sum-per').textContent = fmt(q.count ? subtotal / q.count : 0);
    $('#sum-save').textContent = fmt(Math.max(0, q.anchor - subtotal));
    $('#checkout-btn').disabled = !q.ok;
    return q;
  }

  $('#sub-toggle').addEventListener('change', (e) => {
    $('#sub-freq').disabled = !e.target.checked; state.offer = null;
    S.track('subscription_toggle', { subscribe: e.target.checked, frequency_weeks: Number($('#sub-freq').value) });
    renderSummary();
  });
  $('#sub-freq').addEventListener('change', () => { S.track('subscription_frequency', { frequency_weeks: Number($('#sub-freq').value) }); renderSummary(); });
  $('#returning-toggle').addEventListener('change', () => { state.offer = null; renderSummary(); });

  $('#checkout-btn').addEventListener('click', () => {
    const q = renderSummary();
    if (!q.ok) return;
    state.checkedOut = true;
    S.track('begin_checkout', { currency: D.markets[S.market].currency, value: q.total, box_size: q.size, subscribe: q.subscribe, coupon: state.offer ? state.offer.code : null, items: Object.entries(state.mix).filter(([, n]) => n).map(([id, n]) => ({ item_id: id, quantity: n })) });
    $('#checkout-msg').textContent = 'Demo only: this is a fictional brand, so checkout stops here. The begin_checkout event (with coupon and items) has been pushed to the dataLayer.';
  });

  /* ---------- Offer engine triggers: exit intent, idle, manual simulation ---------- */
  function maybeOffer(trigger) {
    if (state.checkedOut || $('#offer-modal').classList.contains('open')) return;
    const q = quote();
    const offer = M.decideOffer({ quote: q, isFirstOrder: !$('#returning-toggle').checked, trigger, offersShownThisSession: state.offersShown });
    if (offer.type === 'none') {
      S.track('offer_suppressed', { trigger, reason: offer.reason });
      if (trigger === 'manual') $('#checkout-msg').textContent = 'No offer shown: ' + offer.reason + (offer.rejected && offer.rejected.length ? ' (' + offer.rejected.join('; ') + ')' : '') + '.';
      return;
    }
    state.offersShown++;
    state.pendingOffer = offer;
    $('#offer-trigger').textContent = trigger === 'exit_intent' ? 'Before you go' : trigger === 'idle' ? 'Still deciding?' : 'Leaving already?';
    $('#offer-body').textContent = `${offer.label}. Your ${q.size}-pouch box is saved on this device.`;
    $('#offer-code').textContent = offer.code;
    const log = (offer.rejected || []).map((r) => `Skipped ${r}`).concat([`Chose ${offer.code}: margin after offer ${Math.round(offer.marginAfter * 100)}% (floor ${Math.round(D.markets[S.market].marginFloor * 100)}%), total discount ${offer.totalDiscountPct}% (cap ${Math.round(D.markets[S.market].maxTotalDiscount * 100)}%)`]);
    $('#offer-log').innerHTML = log.map((l) => `<li>${esc(l)}</li>`).join('');
    $('#offer-consent').checked = false; $('#offer-seq').innerHTML = '';
    $('#offer-modal').classList.add('open');
    $('#offer-apply').focus();
    S.track('view_promotion', { promotion_id: offer.code, promotion_name: offer.label, trigger, margin_after: offer.marginAfter });
  }
  function closeOffer() { $('#offer-modal').classList.remove('open'); }
  $('#offer-close').addEventListener('click', () => { S.track('offer_dismiss', { promotion_id: state.pendingOffer && state.pendingOffer.code }); closeOffer(); });
  $('#offer-modal').addEventListener('click', (e) => { if (e.target.id === 'offer-modal') closeOffer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeOffer(); });
  $('#offer-apply').addEventListener('click', () => {
    state.offer = state.pendingOffer;
    S.track('select_promotion', { promotion_id: state.offer.code, coupon: state.offer.code });
    closeOffer(); renderSummary();
    $('#box').scrollIntoView({ behavior: 'smooth' });
  });
  $('#offer-consent').addEventListener('change', (e) => {
    const seq = M.abandonmentSequence(new Date().toISOString(), e.target.checked, state.pendingOffer);
    $('#offer-seq').innerHTML = seq.map((s) => `<li>+${s.step === 1 ? '1 h' : s.step === 2 ? '24 h' : '72 h'}: ${esc(s.message)}${s.offer ? ` (includes <b>${esc(s.offer)}</b>)` : ''}</li>`).join('');
    if (e.target.checked) S.track('cart_reminder_optin', { steps: seq.length });
  });
  $('#abandon-btn').addEventListener('click', () => maybeOffer('manual'));
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget && e.clientY <= 0) maybeOffer('exit_intent'); });
  let idleTimer;
  const resetIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (quote().ok) maybeOffer('idle'); }, 45000); };
  ['click', 'keydown', 'scroll'].forEach((ev) => document.addEventListener(ev, resetIdle, { passive: true }));
  resetIdle();

  /* ---------- Sampling form ---------- */
  function syncAllergen() {
    const f = M.flavourById($('#s-flavour').value);
    const row = $('#s-allergen').closest('div');
    row.hidden = !(f && f.allergens.length);
    if (row.hidden) $('#s-allergen').checked = false;
  }
  $('#s-flavour').innerHTML = live.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('');
  $('#s-flavour').addEventListener('change', syncAllergen);
  syncAllergen();
  let sampleStarted = false;
  $('#sample-form').addEventListener('input', () => { if (!sampleStarted) { sampleStarted = true; S.track('form_start', { form_id: 'sample_request' }); } });
  $('#sample-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = { market: S.market, name: $('#s-name').value, email: $('#s-email').value, phone: $('#s-phone').value, postcode: $('#s-postcode').value, address: $('#s-address').value, flavour: $('#s-flavour').value, allergenAck: $('#s-allergen').checked, consent: $('#s-consent').checked };
    const st = { seenHouseholds: S.store.get('households', []), emailsUsed: S.store.get('sampleEmails', []), todayCount: S.store.get('sampleCount', 0), dailyCap: 200 };
    const r = M.validateSampleRequest(form, st);
    ['name', 'email', 'phone', 'postcode', 'address', 'flavour', 'allergenAck', 'consent', 'form'].forEach((k) => {
      const el = $('#s-' + k + '-err'); if (el) el.textContent = r.errors[k] || '';
      const input = { name: '#s-name', email: '#s-email', phone: '#s-phone', postcode: '#s-postcode', address: '#s-address', flavour: '#s-flavour' }[k];
      if (input) $(input).setAttribute('aria-invalid', String(!!r.errors[k]));
    });
    const out = $('#sample-result');
    if (!r.ok) {
      S.track(r.status === 'invalid' ? 'form_error' : 'sample_ineligible', { form_id: 'sample_request', status: r.status, fields: Object.keys(r.errors).join(',') });
      out.innerHTML = r.status === 'invalid' ? '' : `<div class="toast bad">${esc(Object.values(r.errors)[0])}</div>`;
      return;
    }
    S.store.set('households', st.seenHouseholds.concat(r.householdKey));
    S.store.set('sampleEmails', st.emailsUsed.concat(form.email.trim().toLowerCase()));
    S.store.set('sampleCount', st.todayCount + 1);
    S.track('sample_request', { form_id: 'sample_request', flavour: r.flavour, city: r.city, utm_source: S.attribution.last.utm_source, first_touch_source: S.attribution.first.utm_source });
    out.innerHTML = `<div class="toast"><strong>You're in!</strong> A ${esc(M.flavourById(r.flavour).name)} sample ships to ${esc(r.city)} in about ${r.dispatchDays} days. Day ${r.followUp.day} follow-up: “${esc(r.followUp.message)}” <span class="note">(Demo: nothing was sent.)</span></div>`;
    e.target.reset(); syncAllergen(); sampleStarted = false;
  });

  /* ---------- Waitlist lead form ---------- */
  let leadStarted = false;
  $('#lead-form').addEventListener('input', () => { if (!leadStarted) { leadStarted = true; S.track('form_start', { form_id: 'drop_waitlist' }); } });
  $('#lead-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const r = M.validateLead({ market: S.market, name: $('#l-name').value, email: $('#l-email').value, consent: $('#l-consent').checked });
    ['name', 'email', 'consent'].forEach((k) => { $('#l-' + k + '-err').textContent = r.errors[k] || ''; });
    $('#l-name').setAttribute('aria-invalid', String(!!r.errors.name));
    $('#l-email').setAttribute('aria-invalid', String(!!r.errors.email));
    if (!r.ok) { S.track('form_error', { form_id: 'drop_waitlist', fields: Object.keys(r.errors).join(',') }); return; }
    S.track('generate_lead', { form_id: 'drop_waitlist', lead_type: 'tandoori_waitlist', utm_source: S.attribution.last.utm_source, utm_campaign: S.attribution.last.utm_campaign || null });
    $('#lead-msg').textContent = "You're on the list for 48-hour early access (demo: nothing was sent).";
    e.target.reset(); leadStarted = false;
  });

  /* ---------- Next launch teaser ---------- */
  function renderNext() {
    const next = M.upcomingLaunches(new Date(), S.market).find((l) => l.daysAway >= 0);
    $('#next-launch').textContent = next ? `${next.title}: ${next.daysAway === 0 ? 'today' : 'in ' + next.daysAway + ' days'} (${next.date}).` : 'No launches scheduled.';
  }

  function renderAll() { applyMarketCopy(); renderFlavours(); renderBuilder(); renderNext(); }
  document.addEventListener('makhmo:market', () => { state.offer = null; renderAll(); });
  renderAll();
  S.track('view_item_list', { item_list_id: 'range', currency: D.markets[S.market].currency, items: live.map((f) => ({ item_id: f.id, price: f.price[S.market] })) });
})();

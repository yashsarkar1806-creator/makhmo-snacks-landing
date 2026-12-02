// Static checks on the HTML/JS so SEO, accessibility and tracking hooks don't silently break.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const pages = { 'index.html': 'js/app.js', 'stores.html': 'js/stores.js', 'launch.html': 'js/launch.js', 'brief.html': 'js/brief.js' };

test('every page has title, description, canonical, OG image, lang and a skip link', () => {
  Object.keys(pages).forEach((p) => {
    const html = read(p);
    for (const re of [/<title>[^<]{20,}<\/title>/, /name="description"/, /rel="canonical"/, /property="og:image"/, /name="twitter:card"/, /<html lang="en">/, /class="skip-link"/, /<main id="main"/])
      assert.match(html, re, `${p} missing ${re}`);
  });
  assert.match(read('index.html'), /application\/ld\+json/);
});

test('every page is labelled as a fictional brand with synthetic data', () => {
  Object.keys(pages).forEach((p) => {
    const html = read(p);
    assert.match(html, /fictional brand/i, p);
    assert.match(html, /synthetic/i, p);
  });
});

test('shared header/footer were injected (no empty partial markers)', () => {
  Object.keys(pages).forEach((p) => {
    const html = read(p);
    assert.doesNotMatch(html, /<!--HEADER--><!--\/HEADER-->/);
    assert.match(html, /data-market-btn="AU"/);
    assert.match(html, /<footer>/);
  });
});

test('every element id referenced by a page script exists in that page, and ids are unique', () => {
  Object.entries(pages).forEach(([p, js]) => {
    const html = read(p);
    const src = read(js);
    const refs = new Set([...src.matchAll(/\$\('#([a-zA-Z0-9-]+)'\)/g)].map((m) => m[1]));
    if (src.includes("const $ =")) assert.ok(refs.size >= 2, `${js} references ids`);
    refs.forEach((id) => assert.ok(html.includes('id="' + id + '"'), `${p} missing #${id} used by ${js}`));
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${p} has duplicate ids`);
  });
});

test('every text input/select has a label (explicit for= or wrapping label)', () => {
  Object.keys(pages).forEach((p) => {
    const html = read(p);
    [...html.matchAll(/<(?:input|select)([^>]*)>/g)].forEach((m) => {
      const id = (m[1].match(/\sid="([^"]+)"/) || [])[1];
      const type = (m[1].match(/type="([^"]+)"/) || [])[1];
      if (type === 'radio' || type === 'checkbox') return; // wrapped in <label>
      assert.ok(id, `${p}: control without id: ${m[0]}`);
      assert.match(html, new RegExp('for="' + id + '"'), `${p}: missing label for #${id}`);
    });
  });
});

test('scripts load in dependency order: data → core → analytics → page', () => {
  Object.entries(pages).forEach(([p, js]) => {
    const html = read(p);
    const order = ['js/data.js', 'js/core.js', 'js/analytics.js', js].map((s) => html.indexOf(`src="${s}"`));
    order.forEach((i) => assert.ok(i > 0, `${p} missing script`));
    assert.deepEqual([...order].sort((a, b) => a - b), order, p);
  });
});

test('tracking: GA4-style events are wired across the site', () => {
  const all = Object.values(pages).map(read).join('\n') + read('js/analytics.js');
  ['page_view', 'experiment_impression', 'cta_click', 'quiz_complete', 'add_to_cart', 'remove_from_cart', 'box_size_select', 'subscription_toggle',
    'view_promotion', 'select_promotion', 'offer_suppressed', 'begin_checkout', 'form_start', 'form_error', 'sample_request', 'generate_lead',
    'store_search', 'add_to_calendar', 'market_switch', 'view_item_list'].forEach((e) => assert.match(all, new RegExp("'" + e + "'"), e));
});

test('OG image is a 1200x630 PNG and favicon exists', () => {
  const buf = fs.readFileSync(path.join(root, 'assets/og-image.png'));
  assert.equal(buf.toString('ascii', 1, 4), 'PNG');
  assert.equal(buf.readUInt32BE(16), 1200);
  assert.equal(buf.readUInt32BE(20), 630);
  assert.ok(fs.existsSync(path.join(root, 'assets/favicon.svg')));
});

test('local links between pages resolve to files', () => {
  Object.keys(pages).forEach((p) => {
    [...read(p).matchAll(/href="([a-z]+\.html)(?:[#?][^"]*)?"/g)].forEach((m) => assert.ok(fs.existsSync(path.join(root, m[1])), `${p} → ${m[1]}`));
  });
});

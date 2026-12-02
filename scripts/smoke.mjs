// Headless browser smoke test: serves the site locally, opens every page in headless Chrome via the
// DevTools protocol, fails on any JS exception / console error, and drives the key flows.
// Run: node scripts/smoke.mjs   (needs Google Chrome/Chromium; set CHROME=/path/to/chrome if not on PATH)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(root, p === '/' ? 'index.html' : p);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/`;

const chromeBin = process.env.CHROME || 'google-chrome';
const port = 9300 + Math.floor(Math.random() * 500);
const userDir = fs.mkdtempSync('/tmp/makhmo-chrome-');
const chrome = spawn(chromeBin, ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${userDir}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;
for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(200); } }
if (!ver) throw new Error('Chrome did not start');

async function openPage(url) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); const errors = []; let loaded;
  const loadedP = new Promise((r) => { loaded = r; });
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map((a) => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url || '')) errors.push('log: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
    if (m.method === 'Page.loadEventFired') loaded();
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Page.navigate', { url });
  await loadedP; await sleep(300);
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error('evaluate failed: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result.result.value;
  };
  return { evaluate, errors, close: () => ws.close() };
}

const checks = [];
const ok = (cond, msg) => { checks.push([!!cond, msg]); };
const events = 'return window.dataLayer.map(e => e.event)';

try {
  // Landing page: hero, quiz → mix, box builder, offer engine, sampling + lead forms, market switch
  let p = await openPage(base + 'index.html?debug=1&variant=B&utm_source=Instagram&utm_medium=paid_social&utm_campaign=swap_test');
  let r = await p.evaluate(`return { title: document.querySelector('#hero-title').textContent, cards: document.querySelectorAll('.flavour').length, panel: !!document.querySelector('.debug-panel'), ev: window.dataLayer.map(e=>e.event), utm: window.dataLayer[0].utm_source }`);
  ok(r.title === 'Keep the crunch. Lose the fried.', 'variant B hero rendered');
  ok(r.cards === 6, 'six flavour cards');
  ok(r.panel, 'debug panel visible with ?debug=1');
  ok(r.utm === 'instagram', 'UTM captured on page_view');
  ok(['page_view', 'experiment_impression', 'view_item_list'].every((e) => r.ev.includes(e)), 'initial events fired');
  r = await p.evaluate(`document.querySelector('input[name=heat][value="3"]').click(); document.querySelector('#quiz-form').requestSubmit();
    document.querySelector('#quiz-apply').click(); await new Promise(r=>setTimeout(r,100));
    return { first: document.querySelector('#quiz-results li').textContent, status: document.querySelector('#mix-status').textContent, total: document.querySelector('#sum-total').textContent, can: !document.querySelector('#checkout-btn').disabled }`);
  ok(/Peri Peri/.test(r.first), 'quiz ranks Peri Peri first for max heat');
  ok(/12\/12/.test(r.status) && r.can, 'quiz mix fills a 12-box and enables checkout');
  ok(/^₹/.test(r.total), 'INR total shown');
  r = await p.evaluate(`document.querySelector('#abandon-btn').click(); await new Promise(r=>setTimeout(r,50));
    const open = document.querySelector('#offer-modal').classList.contains('open'); const code = document.querySelector('#offer-code').textContent;
    document.querySelector('#offer-consent').click(); const seq = document.querySelectorAll('#offer-seq li').length;
    document.querySelector('#offer-apply').click(); await new Promise(r=>setTimeout(r,50));
    document.querySelector('#abandon-btn').click();
    return { open, code, seq, applied: !document.querySelector('#sum-offer-line').hidden, again: document.querySelector('#offer-modal').classList.contains('open'), msg: document.querySelector('#checkout-msg').textContent }`);
  ok(r.open && r.code === 'HELLO15', 'first-order offer modal shows HELLO15 on a 12-box');
  ok(r.seq === 3, 'abandonment schedule preview has 3 steps');
  ok(r.applied, 'offer applied to summary');
  ok(!r.again && /Frequency cap/.test(r.msg), 'second offer suppressed by frequency cap');
  r = await p.evaluate(`document.querySelector('#checkout-btn').click(); const e = window.dataLayer.filter(e=>e.event==='begin_checkout').pop(); return { coupon: e.coupon, items: e.items.length, value: e.value }`);
  ok(r.coupon === 'HELLO15' && r.items > 0 && r.value > 0, 'begin_checkout carries coupon, items, value');
  r = await p.evaluate(`const f = document.querySelector('#sample-form'); f.requestSubmit(); const errs = [...f.querySelectorAll('.err')].filter(e=>e.textContent).length;
    const set = (id,v)=>{ const el=document.querySelector(id); el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); };
    set('#s-name','Asha Roy'); set('#s-email','asha@example.com'); set('#s-phone','9830012345'); set('#s-postcode','700019'); set('#s-address','12 Lake Road, Ballygunge');
    document.querySelector('#s-flavour').value='pudina'; document.querySelector('#s-consent').checked=true; f.requestSubmit();
    const ok1 = document.querySelector('#sample-result').textContent;
    set('#s-name','Asha Roy'); set('#s-email','asha@example.com'); set('#s-phone','9830012345'); set('#s-postcode','700019'); set('#s-address','12 Lake Road, Ballygunge'); document.querySelector('#s-consent').checked=true; f.requestSubmit();
    return { errs, ok1, dup: document.querySelector('#sample-result').textContent }`);
  ok(r.errs >= 5, 'empty sample form shows field errors');
  ok(/Kolkata/.test(r.ok1), 'valid sample request accepted for Kolkata');
  ok(/already/.test(r.dup), 'duplicate household blocked');
  r = await p.evaluate(`const f=document.querySelector('#lead-form'); document.querySelector('#l-name').value='Ravi'; document.querySelector('#l-email').value='ravi@example.com'; document.querySelector('#l-consent').checked=true; f.requestSubmit(); return document.querySelector('#lead-msg').textContent`);
  ok(/on the list/.test(r), 'waitlist lead accepted');
  r = await p.evaluate(`document.querySelector('[data-market-btn="AU"]').click(); await new Promise(r=>setTimeout(r,50)); return { total: document.querySelector('#sum-total').textContent, pc: document.querySelector('.mk-postcode').textContent }`);
  ok(/^A\$/.test(r.total) && r.pc === 'Postcode', 'market switch to AU re-prices in A$');
  r = await p.evaluate(events);
  ok(['quiz_complete', 'view_promotion', 'select_promotion', 'offer_suppressed', 'begin_checkout', 'sample_request', 'generate_lead', 'market_switch', 'form_error'].every((e) => r.includes(e)), 'landing-page funnel events fired');
  ok(p.errors.length === 0, 'index.html: no JS errors ' + p.errors.join(' | '));
  p.close();

  // Store locator
  p = await openPage(base + 'stores.html?market=IN');
  r = await p.evaluate(`document.querySelector('#loc-code').value='560038'; document.querySelector('#loc-qty').value='12'; document.querySelector('#loc-form').requestSubmit();
    return { advice: document.querySelector('#loc-advice').textContent, list: document.querySelectorAll('#loc-list li').length, pins: document.querySelectorAll('#loc-map .pin').length, city: document.querySelector('#loc-city').value }`);
  ok(r.city === 'Bengaluru' && r.list === 3 && r.pins === 4, 'pincode 560038 → 3 Bengaluru stockists on map');
  ok(/Order online/.test(r.advice), 'bulk quantity recommends online');
  r = await p.evaluate(`document.querySelector('#loc-qty').value='2'; document.querySelector('#loc-form').requestSubmit(); return document.querySelector('#loc-advice').textContent`);
  ok(/Grab it in store/.test(r), 'two pouches recommends store');
  r = await p.evaluate(`document.querySelector('#loc-code').value='12'; document.querySelector('#loc-form').requestSubmit(); return document.querySelector('#loc-code-err').textContent`);
  ok(/6-digit/.test(r), 'invalid pincode error');
  ok(p.errors.length === 0, 'stores.html: no JS errors ' + p.errors.join(' | '));
  p.close();

  // Launch calendar
  p = await openPage(base + 'launch.html');
  r = await p.evaluate(`const all = document.querySelectorAll('#cal-list li').length; document.querySelector('#cal-market [data-f="AU"]').click(); const au = document.querySelectorAll('#cal-list li').length;
    document.querySelector('[data-ics]').click(); return { all, au, ev: window.dataLayer.map(e=>e.event) }`);
  ok(r.all === 7 && r.au === 4, 'calendar renders and filters by market');
  ok(r.ev.includes('add_to_calendar'), 'ics download tracked');
  ok(p.errors.length === 0, 'launch.html: no JS errors ' + p.errors.join(' | '));
  p.close();

  // Brief
  p = await openPage(base + 'brief.html');
  r = await p.evaluate(`return document.querySelectorAll('#guard-table tbody tr').length`);
  ok(r === 12, 'brief guardrail matrix renders 12 rows');
  ok(p.errors.length === 0, 'brief.html: no JS errors ' + p.errors.join(' | '));
  p.close();
} finally {
  chrome.kill('SIGKILL'); server.close();
  fs.rmSync(userDir, { recursive: true, force: true });
}
let fail = 0;
for (const [pass, msg] of checks) { console.log((pass ? '✔ ' : '✖ ') + msg); if (!pass) fail++; }
console.log(`\n${checks.length - fail}/${checks.length} smoke checks passed`);
process.exit(fail ? 1 : 0);

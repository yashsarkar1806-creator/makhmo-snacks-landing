# Makhmo: roasted makhana snacks (fictional FMCG/DTC landing page)

**Live demo:** https://yashsarkar1806-creator.github.io/makhmo-snacks-landing/
· [with the dataLayer inspector](https://yashsarkar1806-creator.github.io/makhmo-snacks-landing/?debug=1)
· [store locator](https://yashsarkar1806-creator.github.io/makhmo-snacks-landing/stores.html)
· [launch calendar](https://yashsarkar1806-creator.github.io/makhmo-snacks-landing/launch.html)
· [GTM brief](https://yashsarkar1806-creator.github.io/makhmo-snacks-landing/brief.html)

> **Portfolio concept.** Makhmo is a **fictional brand** I created to show how I'd position, launch and measure a better-for-you snack sold direct-to-consumer in India and Australia. All prices, costs, nutrition figures, stockists and launch dates are **synthetic**. Nothing is for sale, and no personal data leaves your browser.

## What it is

A conversion-focused website for a DTC snack brand (roasted fox nuts in big Indian flavours, priced in ₹ INR and A$ AUD). It goes beyond a pretty page. Every growth mechanic on it runs on real, tested logic: a hero message test, a quiz that pre-fills a box, price anchoring, offers that respect margin, a free-sampling flow, an honest "buy in store or online?" locator and a launch calendar. A strategy brief explains the thinking behind each one.

## Marketing skills it shows

| Skill | Where to see it |
|---|---|
| Positioning & messaging | Positioning statement, insight/JTBD and a three-angle messaging house (protein · swap · flavour) in the [brief](brief.html) |
| Experimentation | Sticky A/B/C hero test (hash-bucketed; force one with `?variant=B` for QA), with primary, secondary and guardrail metrics defined |
| Pricing & offer strategy | Box ladder (6/12/24) + subscribe & save, shelf-price anchor, free-shipping nudge, plus an offer engine with a **35% contribution-margin floor** and a **30% total-discount cap** |
| CRM / lifecycle | First-order and exit-intent offers (one per session), consent-gated abandoned-cart schedule (+1 h, +24 h with offer, +72 h) |
| Sampling & trial | One-per-household sample flow: pincode/postcode serviceability, address-normalised dedupe, daily cap, allergen check, timed follow-up offer |
| Omnichannel / retail | Retail-vs-DTC store locator recommending the shop for 1–3 pouches and the online box when bulk is meaningfully cheaper |
| GTM planning | Phased India/Australia plan with exit criteria, plus a launch calendar (DTC-first drops, sampling before sell-in, .ics downloads) |
| Analytics & measurement | GA4-style `dataLayer` ecommerce/funnel events, first- and last-touch UTM capture, and a live `?debug=1` inspector |

## Features

- **Hero A/B/C test** (protein / swap / flavour angles) with `experiment_impression` and `cta_click` events
- **Flavour finder quiz** (heat, sweet/tangy, goal, vegan/no-milk) that ranks the range and builds a weighted 12-box
- **Mix-a-box builder** with box-size ladder, subscription (2/4/6 weeks), shelf-price anchor, per-pouch price and a free-shipping progress bar
- **Offer engine** (exit intent, 45 s idle, or "simulate leaving"): picks HELLO15 → CRUNCH10 → SHIPFREE → EXTRAPOUCH, skips anything that breaks the margin floor or discount cap, and shows a guardrail log explaining why
- **Abandoned-cart schedule preview** (only with consent; the offer appears in step 2 only)
- **Free sampling flow** with validation and eligibility (serviceable cities, one per household, daily cap, milk-allergen acknowledgement)
- **Store locator** (synthetic stockists in Kolkata, Bengaluru, Mumbai, Delhi, Perth, Sydney, Melbourne): pincode/postcode/city/geolocation, schematic map, shelf vs online per-pouch comparison and a channel recommendation
- **Launch calendar** with market/type filters, countdowns and add-to-calendar `.ics` files
- **Drop waitlist** lead form, INR/AUD market switch, SEO/OG/JSON-LD and accessible labelled forms
- **GTM brief** with a live offer-guardrail matrix computed by the same code as the landing page

## Run it locally

```bash
python3 -m http.server 8000      # then open http://localhost:8000/?debug=1
npm test                          # node --test: unit tests for the logic + static site checks
npm run smoke                     # headless Chrome: loads every page, fails on JS errors, drives the key flows
```

No build step or dependencies. It's plain HTML, CSS and JavaScript (Node 18+ for tests; Chrome/Chromium for the smoke test).

## Project structure

```
index.html  stores.html  launch.html  brief.html   pages
styles.css                                         styles
js/data.js       synthetic brand data (flavours, prices, costs, stockists, launches)
js/core.js       pure logic: variants, UTM, quiz, pricing, offers, sampling, locator, calendar/ICS
js/analytics.js  dataLayer, UTM attribution, market switch, ?debug=1 inspector
js/app.js · js/stores.js · js/launch.js · js/brief.js   page controllers
test/            node --test suites
scripts/         smoke.mjs (headless Chrome), make_og.py (OG image), partials.py (shared header/footer)
```

## Data note

All data is **synthetic** and made up for this demo: prices, unit costs, margins, nutrition, store names, stock and launch plans. Store names are fictional, and city coordinates are approximate public centroids. Makhmo isn't affiliated with any real company or retailer.

## Licence

MIT © 2026 Yash Sarkar

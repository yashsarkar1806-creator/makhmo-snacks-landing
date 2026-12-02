/* Makhmo — SYNTHETIC data for a fictional brand (portfolio concept by Yash Sarkar).
   Prices, costs, stockists, coordinates-to-store mapping and launch dates are invented
   for demonstration. Store names are fictional; city coordinates are approximate public centroids. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MakhmoData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const markets = {
    IN: { code: 'IN', currency: 'INR', symbol: '₹', locale: 'en-IN', freeShipAt: 599, shipFee: 49, deliveryDays: 3, marginFloor: 0.35, maxTotalDiscount: 0.3 },
    AU: { code: 'AU', currency: 'AUD', symbol: 'A$', locale: 'en-AU', freeShipAt: 49, shipFee: 8.95, deliveryDays: 5, marginFloor: 0.35, maxTotalDiscount: 0.3 }
  };

  // One 70 g pouch. protein = g per pouch, kcal = per 30 g serve (illustrative). price = DTC list price per pouch; shelf = typical retail shelf price; cost = landed unit cost (synthetic).
  const flavours = [
    { id: 'peri', name: 'Peri Peri Blaze', tagline: 'Smoky chilli, proper heat', heat: 3, sweet: 0, tang: 1, protein: 6.1, kcal: 128, vegan: true, allergens: [], color: '#e2552f',
      price: { IN: 149, AU: 6.5 }, shelf: { IN: 160, AU: 6.99 }, cost: { IN: 52, AU: 2.3 }, status: 'live' },
    { id: 'pudina', name: 'Pudina Chaat', tagline: 'Mint, amchur & black salt', heat: 1, sweet: 0, tang: 3, protein: 6.0, kcal: 124, vegan: true, allergens: [], color: '#2f9e6b',
      price: { IN: 149, AU: 6.5 }, shelf: { IN: 160, AU: 6.99 }, cost: { IN: 50, AU: 2.25 }, status: 'live' },
    { id: 'salt', name: 'Pink Salt & Pepper', tagline: 'The clean classic', heat: 1, sweet: 0, tang: 0, protein: 6.3, kcal: 120, vegan: true, allergens: [], color: '#c98fa0',
      price: { IN: 139, AU: 5.99 }, shelf: { IN: 150, AU: 6.5 }, cost: { IN: 46, AU: 2.1 }, status: 'live' },
    { id: 'cheese', name: 'Cheddar & Herbs', tagline: 'Cheesy, crunchy, oregano-dusted', heat: 0, sweet: 1, tang: 1, protein: 6.8, kcal: 136, vegan: false, allergens: ['milk'], color: '#e9a92a',
      price: { IN: 159, AU: 6.99 }, shelf: { IN: 170, AU: 7.5 }, cost: { IN: 58, AU: 2.6 }, status: 'live' },
    { id: 'jaggery', name: 'Jaggery Caramel', tagline: 'Gur-glazed, a little salty', heat: 0, sweet: 3, tang: 0, protein: 5.4, kcal: 142, vegan: true, allergens: [], color: '#9a5b2b',
      price: { IN: 159, AU: 6.99 }, shelf: { IN: 170, AU: 7.5 }, cost: { IN: 57, AU: 2.55 }, status: 'live' },
    { id: 'tandoori', name: 'Tandoori Smoke', tagline: 'Limited drop · launches Jan 2027', heat: 2, sweet: 0, tang: 2, protein: 6.2, kcal: 126, vegan: true, allergens: [], color: '#b8322c',
      price: { IN: 159, AU: 6.99 }, shelf: { IN: 170, AU: 7.5 }, cost: { IN: 56, AU: 2.5 }, status: 'upcoming' }
  ];

  // Box sizes: per-pouch discount vs list price (price-anchoring ladder).
  const boxes = [
    { size: 6, discount: 0, label: 'Starter 6' },
    { size: 12, discount: 0.1, label: 'Pantry 12', badge: 'Most popular' },
    { size: 24, discount: 0.18, label: 'Office 24', badge: 'Best value' }
  ];
  const subscription = { discount: 0.1, frequencies: [2, 4, 6] }; // weeks

  // Pincode / postcode prefix → approximate city centroid (public, approximate) for the locator.
  const areas = [
    { market: 'IN', city: 'Kolkata', prefix: '700', lat: 22.5726, lon: 88.3639 },
    { market: 'IN', city: 'Bengaluru', prefix: '560', lat: 12.9716, lon: 77.5946 },
    { market: 'IN', city: 'Mumbai', prefix: '400', lat: 19.076, lon: 72.8777 },
    { market: 'IN', city: 'Delhi', prefix: '110', lat: 28.6139, lon: 77.209 },
    { market: 'AU', city: 'Perth', prefix: '60', lat: -31.9523, lon: 115.8613 },
    { market: 'AU', city: 'Sydney', prefix: '20', lat: -33.8688, lon: 151.2093 },
    { market: 'AU', city: 'Melbourne', prefix: '30', lat: -37.8136, lon: 144.9631 }
  ];

  // SYNTHETIC stockists — fictional store names, plausible coordinates near each city.
  const stockists = [
    { id: 'k1', market: 'IN', city: 'Kolkata', name: 'Gariahat Fresh Mart', type: 'Modern trade', lat: 22.5178, lon: 88.3657, stock: ['peri', 'pudina', 'salt'], shelf: { IN: 160 } },
    { id: 'k2', market: 'IN', city: 'Kolkata', name: 'Salt Lake Daily Needs', type: 'Kirana', lat: 22.5867, lon: 88.4171, stock: ['pudina', 'salt'], shelf: { IN: 155 } },
    { id: 'k3', market: 'IN', city: 'Kolkata', name: 'Park Street Gourmet Co.', type: 'Gourmet', lat: 22.5535, lon: 88.3525, stock: ['peri', 'cheese', 'jaggery', 'salt'], shelf: { IN: 175 } },
    { id: 'b1', market: 'IN', city: 'Bengaluru', name: 'Indiranagar Organic Pantry', type: 'Gourmet', lat: 12.9784, lon: 77.6408, stock: ['peri', 'pudina', 'salt', 'cheese', 'jaggery'], shelf: { IN: 170 } },
    { id: 'b2', market: 'IN', city: 'Bengaluru', name: 'Koramangala SuperSaver', type: 'Modern trade', lat: 12.9352, lon: 77.6245, stock: ['peri', 'salt'], shelf: { IN: 160 } },
    { id: 'b3', market: 'IN', city: 'Bengaluru', name: 'HSR Corner Stores', type: 'Kirana', lat: 12.9116, lon: 77.6474, stock: ['pudina'], shelf: { IN: 155 } },
    { id: 'm1', market: 'IN', city: 'Mumbai', name: 'Bandra Bazaar Fine Foods', type: 'Gourmet', lat: 19.0596, lon: 72.8295, stock: ['peri', 'cheese', 'jaggery'], shelf: { IN: 175 } },
    { id: 'm2', market: 'IN', city: 'Mumbai', name: 'Andheri Value Mart', type: 'Modern trade', lat: 19.1136, lon: 72.8697, stock: ['peri', 'pudina', 'salt'], shelf: { IN: 160 } },
    { id: 'd1', market: 'IN', city: 'Delhi', name: 'Khan Market Provisions', type: 'Gourmet', lat: 28.6003, lon: 77.2270, stock: ['salt', 'cheese', 'jaggery'], shelf: { IN: 175 } },
    { id: 'd2', market: 'IN', city: 'Delhi', name: 'Lajpat Nagar Kirana Hub', type: 'Kirana', lat: 28.5677, lon: 77.2433, stock: ['peri', 'pudina'], shelf: { IN: 155 } },
    { id: 'p1', market: 'AU', city: 'Perth', name: 'Northbridge Spice Grocer', type: 'Indian grocer', lat: -31.9475, lon: 115.8580, stock: ['peri', 'pudina', 'salt', 'jaggery'], shelf: { AU: 6.99 } },
    { id: 'p2', market: 'AU', city: 'Perth', name: 'Subiaco Wholefoods', type: 'Health food', lat: -31.9490, lon: 115.8250, stock: ['salt', 'cheese'], shelf: { AU: 7.5 } },
    { id: 'p3', market: 'AU', city: 'Perth', name: 'Cannington Asian Mart', type: 'Indian grocer', lat: -32.0170, lon: 115.9350, stock: ['peri', 'pudina'], shelf: { AU: 6.5 } },
    { id: 's1', market: 'AU', city: 'Sydney', name: 'Harris Park Masala Store', type: 'Indian grocer', lat: -33.8230, lon: 151.0080, stock: ['peri', 'pudina', 'salt', 'cheese', 'jaggery'], shelf: { AU: 6.99 } },
    { id: 's2', market: 'AU', city: 'Sydney', name: 'Surry Hills Pantry', type: 'Health food', lat: -33.8860, lon: 151.2110, stock: ['salt', 'cheese'], shelf: { AU: 7.5 } },
    { id: 'me1', market: 'AU', city: 'Melbourne', name: 'Dandenong Spice Bazaar', type: 'Indian grocer', lat: -37.9870, lon: 145.2150, stock: ['peri', 'pudina', 'salt'], shelf: { AU: 6.5 } },
    { id: 'me2', market: 'AU', city: 'Melbourne', name: 'Fitzroy Better Snacks Co.', type: 'Health food', lat: -37.7980, lon: 144.9780, stock: ['salt', 'cheese', 'jaggery'], shelf: { AU: 7.5 } }
  ];

  // Launch calendar (SYNTHETIC plan). Dates are ISO (local date).
  const launches = [
    { id: 'l1', date: '2026-12-12', market: 'IN', title: 'Winter Gifting Tin pre-orders open', type: 'Product', channel: 'DTC + Instagram', detail: 'Six-flavour gift tin for office Secret Santa season; corporate bulk quote form goes live.' },
    { id: 'l2', date: '2026-12-18', market: 'AU', title: 'Summer sampling at Perth & Sydney grocers', type: 'Sampling', channel: 'Retail', detail: 'In-store tasting weekends at three synthetic partner stores; QR to the sample flow for follow-up.' },
    { id: 'l3', date: '2027-01-15', market: 'BOTH', title: 'Tandoori Smoke limited drop', type: 'Product', channel: 'DTC first, retail +2 weeks', detail: 'Waitlist gets 48-hour early access; retail sell-in two weeks later to protect DTC launch demand.' },
    { id: 'l4', date: '2027-01-26', market: 'AU', title: 'Long-weekend picnic bundle', type: 'Promo', channel: 'DTC + Meta', detail: 'Picnic 12-box with a free reusable tote; tested against a 10% code on the same audience.' },
    { id: 'l5', date: '2027-03-04', market: 'IN', title: 'Holi “Colour Crunch” box', type: 'Seasonal', channel: 'DTC + quick commerce', detail: 'Limited sleeve on the 12-box; quick-commerce listing in Kolkata and Bengaluru.' },
    { id: 'l6', date: '2027-03-22', market: 'IN', title: 'Cricket season watch-party pack', type: 'Promo', channel: 'DTC + creators', detail: 'Match-day 24-box; creator codes tracked with UTM + unique codes for incrementality reads.' },
    { id: 'l7', date: '2027-06-20', market: 'AU', title: 'EOFY office-pantry push', type: 'B2B', channel: 'LinkedIn + email', detail: 'Office 24-box subscription for teams; invoice billing and pantry-restock reminders.' }
  ];

  return { markets, flavours, boxes, subscription, areas, stockists, launches };
});

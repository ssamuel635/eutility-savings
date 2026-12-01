// Search and sharing tags for every page, from one table.
//
//   node tools/seo.mjs            (or: npm run seo)
//
// Writes each page's <title>, meta description, robots, canonical link,
// social-share (Open Graph) tags and structured data (schema.org JSON-LD:
// the company on the home and About pages, the questions on the FAQ), plus
// sitemap.xml. Titles are what Google shows as the blue link, so they lead
// with what people search for; the on-page headings keep the brand's voice.
//
// Plan and retailer counts come from assets/js/data/plans.js and company
// facts from config.js, so re-run after the weekly price check is applied.
//
// LAUNCH DAY (the site is hidden from search until then):
//   1. Set SITE_URL below to the real domain and run `npm run seo`.
//   2. robots.txt: replace with  User-agent: *  /  Allow: /  /  Sitemap: <SITE_URL>/sitemap.xml
//   3. vercel.json: remove the X-Robots-Tag "noindex, nofollow" header.
//   4. Submit the sitemap in Google Search Console and Bing Webmaster Tools.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE_URL = (process.env.SITE_URL || 'https://eutility-savings.vercel.app').replace(/\/$/, '');

const load = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const { META } = await load('assets/js/data/plans.js');
const { CONFIG } = await load('assets/js/config.js');
const { FAQ } = await load('assets/js/data/faq.js');
const { homeFacts } = await load('assets/js/widgets/guides.js');
const { fmtMoney } = await load('assets/js/calc.js');
const { planCount: plans, retailerCount: retailers, regulatedTariff: tariff, tariffPeriod } = META;

// "a 4-room HDB flat" -> "a 4-Room HDB Flat" (titles only)
const titleCase = (t) => t.split(' ').map((w) => (/^(a|an)$/.test(w) ? w : w.replace(/(^|-)([a-z])/g, (m, sep, ch) => sep + ch.toUpperCase()))).join(' ');

// One page per home type ("Electricity plans for a 4-room HDB flat"), from the
// presets in config.js and the pages listed in widgets/home-story.js. The titles
// use the "bill" wording people search ("4-room HDB electricity bill"); "flat"
// is dropped after HDB to stay under 60 characters.
const HOME_TYPE_PAGES = Object.fromEntries(CONFIG.homePresets.map((p) => homeFacts(p.label)).filter((f) => f?.href).map((f) => [f.href, {
  title: `${titleCase(f.name.replace(/ HDB flat$/, ' HDB'))} Electricity Bill & Cheapest Plans — Eutility`,
  description: `${f.inSentence.charAt(0).toUpperCase()}${f.inSentence.slice(1)} uses about ${f.kwh} kWh a month: a bill of about ${fmtMoney(f.onTariff)} a month on SP Group’s tariff. See the plans that cost least for that usage.`,
}]));

// The search each page is written to answer (Oct 2026 plan), so new copy and
// titles stay on topic:
//   index.html           compare electricity plans Singapore
//   calculator.html      electricity savings calculator / cheapest electricity plan
//   how-it-works.html    how to switch electricity retailer Singapore
//   electricity-tariff   SP Group electricity tariff <quarter>
//   electricity-plans-*  4-room HDB / condo / landed electricity bill, cheapest plan
//   faq.html             switching electricity retailer questions
//   news.html            Singapore electricity news, SP tariff updates
// Nov 2026: phrases taken from the FAQ and the market news (Kenneth, 5 Nov).
// index: false keeps a page out of search results (account pages, errors).
const PAGES = {
  'index.html': {
    title: 'Compare Singapore Electricity Plans — Eutility',
    description: `Compare all ${plans} home electricity plans from Singapore’s ${retailers} retailers for your usage, or send us your bill on WhatsApp and we’ll handle the switch. Free.`,
  },
  'calculator.html': {
    title: 'Singapore Electricity Savings Calculator — Eutility',
    description: 'Enter your usage and current rate to see the cheapest Singapore electricity plans for your home and your yearly saving against SP Group’s tariff.',
  },
  'how-it-works.html': {
    title: 'How to Switch Electricity Retailer in Singapore — Eutility',
    description: 'Switch from SP Group to a cheaper electricity retailer in one WhatsApp chat: send a photo of your bill, see your savings, switch with no break in supply.',
  },
  'faq.html': {
    title: 'Switching Electricity Retailer in Singapore: FAQ — Eutility',
    description: 'Switching electricity retailer in Singapore: savings against SP Group’s tariff, the retailers we compare, contracts, deposits, WhatsApp and referrals.',
  },
  'about.html': {
    title: 'About Eutility: Independent Energy Experts Since 1979',
    description: 'Eutility is an independent energy and utility management company, founded in Australia in 1979, with an office in Singapore since 2016.',
  },
  'testimonials.html': {
    title: 'What Switching Could Save Your Home — Eutility',
    description: 'What switching electricity plan could save a typical HDB flat, condo or landed home in Singapore, worked out from today’s rates.',
  },
  'referrals.html': {
    title: 'Refer a Friend, You Both Win — Eutility',
    description: 'Refer a friend to Eutility. When their new electricity plan starts, you both get a lucky draw, and every draw wins a grocery voucher.',
  },
  'electricity-tariff.html': {
    title: `SP Electricity Tariff ${tariffPeriod}: ${tariff}¢/kWh — Eutility`,
    description: `The latest SP Group tariff revision: ${tariff}¢/kWh incl. GST for ${tariffPeriod}. What it costs each type of home, why it changes, and plans that cost less.`,
  },
  ...HOME_TYPE_PAGES,
  'news.html': {
    title: 'Singapore Electricity News & Tariff Updates — Eutility',
    description: 'SP Group tariff updates, electricity price news and market headlines for Singapore homes, from SP Group, the Open Electricity Market and local news sites.',
  },
  'legal.html': {
    title: 'Privacy Policy & Terms — Eutility',
    description: 'Eutility Singapore’s Privacy Statement, Website Terms and Conditions and Master Services Agreement terms.',
  },
  'draw.html': { title: 'Lucky Draw — Eutility', description: 'Spin for your Eutility referral prize. Every draw wins a voucher. Read the draw rules here.', index: false },
  'login.html': { title: 'Log in — Eutility', description: 'Log in to your Eutility account to see your savings checks, bills and rewards.', index: false },
  'signup.html': { title: 'Create your account — Eutility', description: 'Set up your Eutility account: your details, your home, your electricity details and, if you like, your latest bill.', index: false },
  'account.html': { title: 'My account — Eutility', description: 'Your Eutility account: profile, electricity details, saved savings checks, bills and rewards.', index: false },
  'switch.html': { title: 'Switch your plan — Eutility', description: 'Switch to the plan you picked: confirm your number, add your details and we arrange the rest with the retailer.', index: false },
  '404.html': { title: 'Page not found — Eutility', description: 'Page not found.', index: false, canonical: false },
};

// ── Structured data (schema.org) ──────────────────────────────────────────────
const ENTITIES = { amp: '&', nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…', quot: '"', lt: '<', gt: '>' };
const plainText = (html) => html.replace(/<[^>]+>/g, ' ')
  .replace(/&(#\d+|[a-z]+);/g, (m, e) => (e[0] === '#' ? String.fromCharCode(+e.slice(1)) : ENTITIES[e] ?? m))
  .replace(/\s+/g, ' ').trim();

function organization() {
  const c = CONFIG.company;
  const [, street, postal] = c.sgAddress.match(/^(.*), Singapore (\d{6})$/) || [];
  return {
    '@type': 'Organization', '@id': `${SITE_URL}/#organization`,
    name: 'Eutility Singapore', legalName: c.sgEntity, url: `${SITE_URL}/`,
    logo: `${SITE_URL}/assets/img/eutility-logo.png`, slogan: c.tagline,
    description: `Eutility is an ${c.role}, founded in Australia in ${c.foundedAu}, with an office in Singapore since ${c.sgIncorporated}.`,
    identifier: { '@type': 'PropertyValue', propertyID: 'UEN', value: c.sgUen },
    address: { '@type': 'PostalAddress', streetAddress: street || c.sgAddress, postalCode: postal, addressLocality: 'Singapore', addressCountry: 'SG' },
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: CONFIG.phone.replace(/ /g, '-'), email: CONFIG.email, areaServed: 'SG', availableLanguage: 'English' },
    sameAs: [CONFIG.links.website],
  };
}

function structuredData(file) {
  const graph = [];
  if (file === 'index.html' || file === 'about.html') graph.push(organization());
  if (file === 'index.html') {
    graph.push({ '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: `${SITE_URL}/`, name: 'Eutility', inLanguage: 'en-SG', publisher: { '@id': `${SITE_URL}/#organization` } });
  }
  if (file === 'faq.html') {
    graph.push({
      '@type': 'FAQPage', url: urlOf(file),
      mainEntity: FAQ.flatMap((g) => g.items).map((it) => ({
        '@type': 'Question', name: plainText(it.q), acceptedAnswer: { '@type': 'Answer', text: plainText(it.a) },
      })),
    });
  }
  if (!graph.length) return [];
  // < is escaped so text inside the JSON can never close the script tag.
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  return [`<script type="application/ld+json">${json}</script>`];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const urlOf = (file) => `${SITE_URL}/${file === 'index.html' ? '' : file}`;

function block(file, p) {
  const tags = [];
  if (p.index === false) tags.push('<meta name="robots" content="noindex">');
  if (p.canonical !== false) tags.push(`<link rel="canonical" href="${urlOf(file)}">`);
  tags.push(
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Eutility Singapore">',
    '<meta property="og:locale" content="en_SG">',
    `<meta property="og:title" content="${esc(p.title)}">`,
    `<meta property="og:description" content="${esc(p.description)}">`,
    `<meta property="og:url" content="${urlOf(file)}">`,
    '<meta name="twitter:card" content="summary">',
    ...structuredData(file),
  );
  return ['<!-- social -->', ...tags, '<!-- /social -->'].join('\n  ');
}

const problems = [];
for (const [file, p] of Object.entries(PAGES)) {
  const full = path.join(ROOT, file);
  let s = fs.readFileSync(full, 'utf8');
  const before = s;
  s = s.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`);
  s = s.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(p.description)}">`);
  s = s.replace(/[ \t]*<meta name="robots"[^>]*>\n/g, '');
  // The block runs from the marker to its end marker (or, the first time, to the twitter:card line).
  const end = s.includes('<!-- /social -->') ? /<!-- social -->[\s\S]*?<!-- \/social -->/ : /<!-- social -->[\s\S]*?<meta name="twitter:card"[^>]*>/;
  s = s.replace(end, block(file, p));
  if (!s.includes('<!-- /social -->')) problems.push(`${file}: no <!-- social --> block`);
  if (p.title.length > 60) problems.push(`${file}: title is ${p.title.length} characters (Google cuts off around 60)`);
  if (p.description.length > 160) problems.push(`${file}: description is ${p.description.length} characters (aim for 160 or fewer)`);
  if (s !== before) fs.writeFileSync(full, s);
  console.log(`${file.padEnd(18)} ${p.index === false ? 'noindex ' : ''}${p.title}`);
}

// sitemap.xml: the pages search engines may list. Only the price-driven pages
// carry a date, because a lastmod that changes on every build gets ignored.
const PRICE_PAGES = new Set(['index.html', 'calculator.html', 'electricity-tariff.html', ...Object.keys(HOME_TYPE_PAGES)]);
const urls = Object.entries(PAGES).filter(([, p]) => p.index !== false).map(([file]) =>
  `  <url><loc>${urlOf(file)}</loc>${PRICE_PAGES.has(file) ? `<lastmod>${META.ratesAsAt}</lastmod>` : ''}</url>`);
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
console.log(`sitemap.xml        ${urls.length} pages`);

const missing = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && !PAGES[f]);
if (missing.length) problems.push(`not in the table: ${missing.join(', ')}`);
if (problems.length) {
  console.error(`\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`\nSite address: ${SITE_URL}`);

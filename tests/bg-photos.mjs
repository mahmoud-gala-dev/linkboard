import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = process.argv[2] || '/downloads/lb-shots';
fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:8099';
const errors = [];
const bad = [];
const broken = [];

const b = await chromium.launch({ channel: 'chrome' });

async function ctx(w, h, mobile) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!mobile, hasTouch: !!mobile, locale: 'ar-EG' });
  const p = await c.newPage();
  p.on('console', m => { if (m.type() === 'error') errors.push(w + ' :: ' + m.text().slice(0, 160)); });
  p.on('pageerror', e => errors.push(w + ' pageerror: ' + e.message.slice(0, 160)));
  p.on('requestfailed', r => { if (!/supabase|googleapis|gstatic/.test(r.url())) bad.push('FAILED ' + r.url().slice(0, 120) + ' ' + (r.failure() && r.failure().errorText)); });
  p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 120)); });
  return p;
}

async function openPhotos(p) {
  await p.click('#bg-btn');
  await p.waitForSelector('.bg-gallery .bg-tab', { timeout: 8000 });
  await p.click('.bg-gallery [data-tab="photos"]');
  await p.waitForSelector('.bg-ph-grid .bg-ph', { timeout: 8000 });
  await p.waitForTimeout(1200);
}

async function scanImages(p, label) {
  // scroll the modal body so every lazy image gets a chance to load
  const box = await p.$('.bg-gallery .bg-body');
  for (let i = 0; i < 12; i++) {
    await box.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await p.waitForTimeout(250);
  }
  await box.evaluate(el => { el.scrollTop = 0; });
  await p.waitForTimeout(600);
  const res = await p.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('.bg-ph-grid img'));
    return imgs.map(im => ({ src: im.currentSrc || im.src, ok: im.complete && im.naturalWidth > 0, w: im.naturalWidth }));
  });
  res.filter(r => !r.ok).forEach(r => broken.push(label + ' ' + r.src));
  return res.length;
}

/* ---------- desktop 1440 ---------- */
const d = await ctx(1440, 950, false);
await d.goto(BASE + '/index.html?demo=1', { waitUntil: 'networkidle' });
await d.waitForSelector('#bg-btn', { timeout: 15000 });
await d.waitForTimeout(800);
await openPhotos(d);
const total1440 = await scanImages(d, '1440');
await d.screenshot({ path: OUT + '/01-photos-1440.png' });

// category filter
await d.click('.bg-gallery [data-cat="tech"]');
await d.waitForTimeout(700);
const techCount = await d.$$eval('.bg-ph-grid .bg-ph', els => els.length);
await d.screenshot({ path: OUT + '/02-cat-tech-1440.png' });
await d.click('.bg-gallery [data-cat="all"]');
await d.waitForTimeout(400);

// search
await d.fill('.bg-gallery [data-phq]', 'كود');
await d.waitForTimeout(700);
const searchCount = await d.$$eval('.bg-ph-grid .bg-ph', els => els.length);
await d.screenshot({ path: OUT + '/03-search-1440.png' });
await d.fill('.bg-gallery [data-phq]', '');
await d.waitForTimeout(500);

// one-click apply (live preview)
const firstSrc = await d.$eval('.bg-ph-grid .bg-ph img', el => el.src);
await d.click('.bg-ph-grid .bg-ph');
await d.waitForTimeout(1500);
const applied = await d.evaluate(() => ({
  has: document.body.classList.contains('has-bg'),
  bg: getComputedStyle(document.body).backgroundImage.slice(0, 120),
  live: !!document.querySelector('.bg-ph.on')
}));
await d.screenshot({ path: OUT + '/04-applied-live-1440.png' });

// cancel must restore the previous background
await d.keyboard.press('Escape');
await d.waitForTimeout(600);
const afterCancel = await d.evaluate(() => getComputedStyle(document.body).backgroundImage);

// pick again and save
await openPhotos(d);
await d.click('.bg-gallery [data-cat="dark"]');
await d.waitForTimeout(600);
await d.click('.bg-ph-grid .bg-ph');
await d.waitForTimeout(900);
const darkPick = await d.$eval('.bg-ph-grid .bg-ph img', el => el.src);
await d.click('.bg-gallery [data-act="save"]');
await d.waitForTimeout(1200);
const saved = await d.evaluate(() => {
  const p = DB.currentPage();
  return { kind: p.background && p.background.kind, css: String((p.background || {}).css || '').slice(0, 90), open: !!document.querySelector('.bg-gallery') };
});
await d.screenshot({ path: OUT + '/05-saved-1440.png', fullPage: false });

// dark theme with the dialog open
await d.click('#theme-btn');
await d.waitForTimeout(700);
await openPhotos(d);
await d.screenshot({ path: OUT + '/06-photos-dark-1440.png' });
await d.keyboard.press('Escape');
await d.waitForTimeout(400);
await d.screenshot({ path: OUT + '/07-page-dark-1440.png' });

// english mode labels
await d.evaluate(() => localStorage.setItem('lb-lang', 'en'));
await d.reload({ waitUntil: 'networkidle' });
await d.waitForTimeout(1200);
await openPhotos(d);
await d.screenshot({ path: OUT + '/08-photos-en-1440.png' });
const enLabels = await d.evaluate(() => Array.from(document.querySelectorAll('.bg-tab, .bg-chip, .bg-sites-h b')).map(e => e.textContent.trim()));
await d.evaluate(() => localStorage.removeItem('lb-lang'));

/* ---------- old paths still work ---------- */
await d.reload({ waitUntil: 'networkidle' });
await d.waitForTimeout(1000);
await d.click('#bg-btn');
await d.waitForSelector('.bg-gallery .bg-tab');
await d.click('.bg-gallery [data-tab="grad"]');
await d.waitForTimeout(400);
await d.click('.bg-gallery [data-g="12"]');
await d.waitForTimeout(400);
await d.screenshot({ path: OUT + '/09-grad-1440.png' });
await d.click('.bg-gallery [data-tab="pat"]');
await d.waitForTimeout(400);
await d.click('.bg-gallery [data-p="2"]');
await d.waitForTimeout(300);
await d.screenshot({ path: OUT + '/10-pat-1440.png' });
await d.click('.bg-gallery [data-tab="img"]');
await d.waitForTimeout(300);
await d.fill('.bg-gallery [data-img]', 'https://images.unsplash.com/photo-1533130061792-64b345e4a833?auto=format&fit=crop&w=1920&q=80');
await d.click('.bg-gallery [data-useimg]');
await d.waitForTimeout(400);
await d.screenshot({ path: OUT + '/11-custom-img-1440.png' });
await d.click('.bg-gallery [data-act="cancel"]');
await d.waitForTimeout(400);
const restored = await d.evaluate(() => getComputedStyle(document.body).backgroundImage);

/* ---------- mobile 390 ---------- */
const m = await ctx(390, 844, true);
await m.goto(BASE + '/index.html?demo=1', { waitUntil: 'networkidle' });
await m.waitForSelector('#bg-btn', { timeout: 15000, state: 'visible' });
const mobileTopbar = await m.evaluate(() => {
  const bar = document.querySelector('.topbar');
  return { scrollW: bar.scrollWidth, clientW: bar.clientWidth, docW: document.documentElement.scrollWidth };
});
await m.waitForTimeout(800);
await openPhotos(m);
const total390 = await scanImages(m, '390');
await m.screenshot({ path: OUT + '/12-photos-390.png' });
await m.click('.bg-ph-grid .bg-ph');
await m.waitForTimeout(1400);
await m.screenshot({ path: OUT + '/13-applied-390.png' });
await m.click('.bg-gallery [data-act="save"]');
await m.waitForTimeout(1200);
await m.screenshot({ path: OUT + '/14-page-390.png', fullPage: false });
const mobSaved = await m.evaluate(() => (DB.currentPage().background || {}).kind);
await m.click('#theme-btn');
await m.waitForTimeout(700);
await m.screenshot({ path: OUT + '/15-page-390-dark.png', fullPage: false });
const overflow = await m.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }));

await b.close();
const report = { mobileTopbar, total1440, techCount, searchCount, firstSrc, applied, afterCancel, darkPick, saved, enLabels, restored, total390, mobSaved, overflow, errors, bad, broken };
fs.writeFileSync(OUT + '/report.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));

import { chromium } from 'playwright';
const b = await chromium.launch({ channel:'chrome' });
const ctx = await b.newContext({ viewport:{width:1440,height:900} });
const p = await ctx.newPage();
const bad = [];
p.on('response', r => { if (r.status() >= 400) bad.push(r.status()+' '+r.url().slice(0,90)); });
const errs=[]; p.on('pageerror', e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8099/index.html?demo=1',{waitUntil:'networkidle'});
await p.waitForTimeout(1500);
// add a link to a domain with no favicon
await p.evaluate(async () => {
  await DB.insert('links', { page_id: DB.S.pageId, title: 'موقع بلا فافيكون', url: 'https://no-such-site-zzz.example', position: 99 });
  UI.render();
});
await p.waitForTimeout(2500);
const letters = await p.$$eval('.fav-letter', els => els.map(e=>e.textContent));
console.log('first load 4xx:', bad.length); console.log(bad.slice(0,6).join('\n'));
console.log('letter fallbacks:', letters);
// reload: cache should prevent refetch
bad.length = 0;
await p.reload({waitUntil:'networkidle'});
await p.waitForTimeout(2000);
console.log('after reload 4xx:', bad.length); console.log(bad.slice(0,6).join('\n'));
console.log('pageerrors', errs.length);
await b.close();

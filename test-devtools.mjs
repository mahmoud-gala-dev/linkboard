import { chromium } from 'playwright';
import fs from 'node:fs';
const out = '/workspace/shots/dev'; fs.mkdirSync(out,{recursive:true});
const b = await chromium.launch({ channel:'chrome' });
const ctx = await b.newContext({ viewport:{width:1440,height:1000}, locale:'ar-EG' });
const p = await ctx.newPage();
const errs = [];
p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
p.on('pageerror', e => errs.push('pageerror: '+e.message));
await p.goto('http://127.0.0.1:8099/index.html?demo=1',{waitUntil:'networkidle'});
await p.waitForTimeout(1000);
// add dev widgets
const kinds = ['dev-code','dev-json','dev-regex','dev-md','dev-hash','dev-uuid','dev-time','dev-cron','dev-color','dev-jwt','dev-diff','dev-api','dev-scratch'];
const res = await p.evaluate(async (kinds) => {
  const pg = DB.S.pageId;
  for (const k of kinds) {
    await DB.insert('widgets', { page_id: pg, type: 'embed', config: { kind: k }, position: 99 });
  }
  UI.render();
  return DB.S.widgets.filter(w=>w.config&&String(w.config.kind||'').startsWith('dev-')).length;
}, kinds);
await p.waitForTimeout(1200);
console.log('dev widgets:', res);
await p.screenshot({ path: out+'/01-widgets.png', fullPage:true });
// exercise tools
const checks = await p.evaluate(async () => {
  const R = {};
  const q = s => document.querySelector(s);
  // json format
  const jsonNode = [...document.querySelectorAll('.widget')].find(n => n.textContent.includes('JSON'));
  if (jsonNode) { const ta = jsonNode.querySelector('[data-ta]'); ta.value='{"b":2,"a":[1,2]}'; jsonNode.querySelector('[data-act="fmt"]').click(); R.json = jsonNode.querySelector('[data-msg]').textContent; }
  // hash md5
  const hNode = [...document.querySelectorAll('.widget')].find(n => n.textContent.includes('Hash'));
  if (hNode) { hNode.querySelector('[data-ta]').value='abc'; hNode.querySelector('[data-act="go"]').click(); await new Promise(r=>setTimeout(r,200)); R.md5 = hNode.querySelector('[data-out]').textContent.trim(); }
  // uuid
  const uNode = [...document.querySelectorAll('.widget')].find(n => n.textContent.includes('UUID'));
  if (uNode) R.uuid = uNode.querySelector('[data-out]').textContent.trim().slice(0,40);
  // regex count
  const rNode = [...document.querySelectorAll('.widget')].find(n => n.textContent.includes('Regex'));
  if (rNode) R.regex = rNode.querySelector('.dv-count')?.textContent;
  // color contrast
  const cNode = [...document.querySelectorAll('.widget')].find(n => n.textContent.includes('تباين'));
  if (cNode) R.color = cNode.querySelector('[data-out]').textContent.slice(0,120);
  // cron
  const crNode = [...document.querySelectorAll('.widget')].find(n => n.textContent.includes('Cron'));
  if (crNode) R.cron = crNode.querySelector('.dv-count')?.textContent;
  // timestamp
  const tNode = [...document.querySelectorAll('.widget')].find(n => n.textContent.includes('Unix'));
  if (tNode) { tNode.querySelector('[data-ts]').value='1700000000'; tNode.querySelector('[data-act="fromts"]').click(); R.ts = tNode.querySelector('[data-out]').textContent.slice(0,80); }
  // markdown preview
  const mNode = [...document.querySelectorAll('.widget')].find(n => n.textContent.includes('Markdown'));
  if (mNode) R.md = mNode.querySelector('[data-out]').innerHTML.slice(0,120);
  return R;
});
console.log(JSON.stringify(checks,null,1));
// scroll to widgets and shoot a couple of close-ups
await p.evaluate(()=>document.querySelector('#widgets').scrollIntoView({block:'start'}));
await p.waitForTimeout(400);
await p.screenshot({ path: out+'/02-widgets-top.png' });
// code preview
const codeNode = await p.$('.widget.wide');
if (codeNode) { await codeNode.scrollIntoViewIfNeeded(); await codeNode.screenshot({ path: out+'/03-code.png' }); }
await p.evaluate(()=>window.scrollTo(0, 900));
await p.waitForTimeout(300);
await p.screenshot({ path: out+'/04-mid.png' });
// mobile
const m = await (await b.newContext({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, locale:'ar-EG'})).newPage();
m.on('pageerror', e => errs.push('m pageerror: '+e.message));
await m.goto('http://127.0.0.1:8099/index.html?demo=1',{waitUntil:'networkidle'});
await m.waitForTimeout(900);
await m.evaluate(async (kinds) => { const pg = DB.S.pageId; for (const k of kinds.slice(0,4)) await DB.insert('widgets',{page_id:pg,type:'embed',config:{kind:k},position:99}); UI.render(); }, kinds);
await m.waitForTimeout(800);
await m.screenshot({ path: out+'/05-mobile.png', fullPage:true });
console.log('ERRORS', errs.length, errs.slice(0,10).join(' | '));
await b.close();

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { writeFile } from 'node:fs/promises';
import { weatherFixture } from '../fixtures/weather.js';
import { todayDubai } from '../../src/conditions.js';
import { newRound, STORAGE_KEY } from '../../src/logic.js';
const proof='/tmp/yas-acres-auto-course-proof';
test.use({hasTouch:true});
async function mockWeather(page){await page.route('https://api.open-meteo.com/**',r=>r.fulfill({json:weatherFixture(new URL(r.request().url()).searchParams.get('start_date'))}));await page.addInitScript(()=>Object.defineProperty(navigator,'share',{value:undefined,configurable:true}));}
async function go(page,tab){await page.locator('.bottom-nav a[href="#'+tab+'"]').tap();await expect(page.locator('[data-screen="'+tab+'"]')).toBeVisible();await expect(page.locator('.bottom-nav a[href="#'+tab+'"]').getAttribute('aria-current')).resolves.toBe('page');}
async function overflow(page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
for(const viewport of [{width:320,height:844},{width:360,height:800},{width:390,height:844},{width:430,height:932},{width:844,height:390},{width:768,height:1024},{width:1440,height:1000}]){
 test('layout, touch navigation and bottom clearance '+viewport.width,async({page})=>{
  await page.setViewportSize(viewport);await mockWeather(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('./');await expect(page.locator('#weather-compact')).toContainText('28°C');
  const measures=[];
  for(const tab of ['scorecard','course','bag']){
   await go(page,tab);await overflow(page);await expect(page.locator('[data-screen]:visible')).toHaveCount(1);
   expect(await page.evaluate(()=>[...document.querySelectorAll('input,select,textarea')].filter(e=>e.getClientRects().length&&parseFloat(getComputedStyle(e).fontSize)<16).length)).toBe(0);
   const measure=await page.evaluate(()=>({nav:document.querySelector('.bottom-nav').getBoundingClientRect().toJSON(),score:document.querySelector('#score').getBoundingClientRect().toJSON(),width:innerWidth,height:innerHeight}));measures.push({tab,...measure});
   expect(measure.nav.bottom).toBe(viewport.height);
   if(tab==='scorecard'&&viewport.height>=800)expect((await page.locator('#next-hole').boundingBox()).y+48).toBeLessThan(measure.nav.top);
   if([390,1440].includes(viewport.width))await page.screenshot({path:proof+'/after-'+viewport.width+'-'+tab+'.png',fullPage:false});
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   expect(await page.locator('.bottom-nav').evaluate(e=>e.getBoundingClientRect().bottom)).toBe(viewport.height);
   expect(await page.locator('footer').evaluate(e=>e.getBoundingClientRect().bottom)).toBeLessThan(await page.locator('.bottom-nav').evaluate(e=>e.getBoundingClientRect().top));
  }
  await writeFile(proof+'/measurements-'+viewport.width+'.json',JSON.stringify(measures,null,2));
  await page.locator('#add-club').tap();await expect(page.locator('#bag-count')).toHaveText('5 / 14 clubs');await page.getByLabel('Club 5 name',{exact:true}).fill('Hybrid');
  await go(page,'scorecard');await page.locator('#plus').tap();await expect(page.locator('#score')).toHaveValue('5');
  expect(errors).toEqual([]);
 });
}
for(const width of [390,1440])test('full round, settings, bag, share and preference-preserving reset '+width,async({page})=>{
 await page.setViewportSize({width,height:width===390?844:1000});await mockWeather(page);await page.goto('./');
 await page.locator('#score').fill('4');await page.locator('#next-hole').tap();await page.locator('#score').fill('5');await expect(page.locator('#total-strokes')).toHaveText('9');await expect(page.locator('#to-par')).toHaveText('E');
 await page.locator('#score').fill('0');await expect(page.locator('#score-error')).toContainText('1 to 30');await page.locator('.bottom-nav a[href="#course"]').tap();await expect(page.locator('#score')).toHaveAttribute('aria-invalid','true');await expect(page.locator('[data-screen="scorecard"]')).toBeVisible();await page.locator('#score').fill('3');
 await go(page,'course');await page.getByLabel('Par for hole 2',{exact:true}).selectOption('3');await page.getByLabel('Hole 2 length in yards',{exact:true}).fill('160');await page.locator('#tee-label').fill('Sample tee');
 await go(page,'bag');await page.getByRole('button',{name:'Add club',exact:true}).tap();await page.getByLabel('Club 5 name',{exact:true}).fill('6 iron');await page.getByLabel('6 iron carry in yards',{exact:true}).fill('160');
 const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('yas-acres-scramble:v1')).conditions);
 for(let i=0;i<3;i++){await page.getByLabel('Distance units',{exact:true}).selectOption('m');await expect(page.getByLabel('6 iron carry in metres',{exact:true})).toHaveValue('146');await page.getByLabel('Distance units',{exact:true}).selectOption('yd');}
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('yas-acres-scramble:v1')).conditions)).toEqual(before);
 await page.getByLabel('Distance units',{exact:true}).selectOption('m');await page.getByLabel('6 iron carry in metres',{exact:true}).fill('0');await page.locator('.bottom-nav a[href="#scorecard"]').tap();await expect(page.locator('[data-screen="bag"]')).toBeVisible();await expect(page.locator('#draft-error')).toContainText('Correct');await page.getByLabel('6 iron carry in metres',{exact:true}).fill('150');
 await go(page,'course');await page.getByLabel('Hole 2 length in metres',{exact:true}).fill('150');await page.getByLabel('Hole 2 landing target in metres',{exact:true}).fill('170');await go(page,'scorecard');await expect(page.locator('#tee-advice>strong')).toContainText('6 iron');await expect(page.locator('#tee-advice')).toContainText('150 m');await expect(page.locator('#total-strokes')).toHaveText('7');await expect(page.locator('#to-par')).toHaveText('−1');
 await page.reload();await expect(page.locator('#tee-advice>strong')).toContainText('6 iron');await expect(page.locator('#total-strokes')).toHaveText('7');
 await page.locator('.wind-details summary').tap();await page.getByLabel('Optional manual wind override').selectOption('head');await expect(page.locator('#tee-advice')).toContainText('headwind');await page.locator('#next-hole').tap();await expect(page.locator('#relative-wind')).toHaveValue('unknown');
 await page.getByRole('button',{name:'Add team',exact:true}).tap();await expect(page.locator('#total-strokes')).toHaveText('—');await page.locator('.team-details summary').tap();await page.getByLabel('Team name',{exact:true}).fill('Fairway Friends');await page.getByLabel('Players (optional)',{exact:true}).fill('Player A, Player B');await page.locator('#score').fill('6');await page.getByRole('button',{name:'Team 1',exact:true}).tap();await expect(page.locator('#total-strokes')).toHaveText('7');
 await page.getByRole('button',{name:'Edit hole 1',exact:true}).tap();await page.locator('#plus').tap();await expect(page.locator('#score')).toHaveValue('5');await page.getByRole('button',{name:'Clear',exact:true}).tap();await expect(page.locator('#progress')).toContainText('1 / 9');
 await page.getByRole('button',{name:'Share round',exact:true}).tap();await expect(page.locator('#share-dialog')).toBeVisible();await expect(page.locator('.bottom-nav')).toBeHidden();await expect(page.locator('#share-text')).toHaveValue(/Fairway Friends/);
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}},configurable:true}));await page.getByRole('button',{name:'Copy summary',exact:true}).tap();await expect(page.locator('#copy-status')).toContainText('Copied');expect(await page.evaluate(()=>window.copied)).toContain('Custom / saved pars');
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error();}},configurable:true}));await page.getByRole('button',{name:'Copy summary',exact:true}).tap();await expect(page.locator('#copy-status')).toContainText('selected');await page.getByRole('button',{name:'Close',exact:true}).tap();
 const prefs=await page.evaluate(()=>{const r=JSON.parse(localStorage.getItem('yas-acres-scramble:v1'));return {pars:r.pars,c:r.conditions};});
 await page.getByRole('button',{name:'Start a new round',exact:true}).tap();await expect(page.locator('#reset-dialog')).toContainText('Keep your pars');await page.getByRole('button',{name:'Keep playing'}).tap();await expect(page.locator('#total-strokes')).toHaveText('3');await page.getByRole('button',{name:'Start a new round',exact:true}).tap();await page.getByRole('button',{name:'Start new round',exact:true}).tap();await expect(page.locator('#total-strokes')).toHaveText('—');await expect(page.locator('.team-tabs button')).toHaveCount(1);await page.reload();
 const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('yas-acres-scramble:v1')));expect(after.pars).toEqual(prefs.pars);for(const k of ['tee','unit','lengths','targets','clubs'])expect(after.conditions[k]).toEqual(prefs.c[k]);
 await go(page,'bag');await expect(page.getByLabel('Distance units',{exact:true})).toHaveValue('m');for(let i=5;i<14;i++)await page.getByRole('button',{name:'Add club',exact:true}).tap();await expect(page.getByRole('button',{name:'Add club',exact:true})).toBeDisabled();for(let i=14;i>1;i--)await page.getByRole('button',{name:'Remove club '+i,exact:true}).tap();await expect(page.getByRole('button',{name:'Remove club 1',exact:true})).toBeDisabled();await page.reload();await expect(page.locator('[data-club-name]')).toHaveCount(1);
});
test('published version1 and unitless save upgrade, deep link and browser back',async({page})=>{
 const old=newRound();delete old.courseDataVersion;old.teams[0].name='Sample team';old.teams[0].scores[0]=5;old.pars[0]=5;old.conditions.tee='Sample tee';old.conditions.unit='m';old.conditions.lengths[0]=410;old.conditions.targets[0]=190;old.conditions.clubs=[{name:'Hybrid',carry:170}];
 await mockWeather(page);await page.addInitScript(({key,round})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(round));},{key:STORAGE_KEY,round:old});await page.goto('./#bag');await expect(page.getByLabel('Club 1 name',{exact:true})).toHaveValue('Hybrid');await expect(page.getByLabel('Hybrid carry in metres',{exact:true})).toHaveValue('155');
 await go(page,'course');await expect(page.getByLabel('Hole 1 length in metres',{exact:true})).toHaveValue('375');await page.goBack();await expect(page.locator('[data-screen="bag"]')).toBeVisible();await expect(page.locator('#bag-title')).toBeFocused();await go(page,'scorecard');await expect(page.locator('#total-strokes')).toHaveText('5');await expect(page.locator('#to-par')).toHaveText('E');await expect(page.getByRole('button',{name:'Sample team',exact:true})).toBeVisible();
 await page.evaluate(()=>{const key='yas-acres-scramble:v1';const r=JSON.parse(localStorage.getItem(key));delete r.conditions.unit;localStorage.setItem(key,JSON.stringify(r));});await page.reload();await go(page,'bag');await expect(page.getByLabel('Distance units',{exact:true})).toHaveValue('yd');await expect(page.getByLabel('Hybrid carry in yards',{exact:true})).toHaveValue('170');await expect(page.locator('.notice').filter({hasText:'could not be read'})).toHaveCount(0);
});
test('keyboard focus, modal escape and 200 percent text',async({page})=>{
 await page.setViewportSize({width:390,height:844});await mockWeather(page);await page.goto('./');await page.locator('.bottom-nav a[href="#course"]').focus();await page.keyboard.press('Enter');await expect(page.locator('#course-title')).toBeFocused();await page.keyboard.press('Tab');await expect(page.locator('#round-day')).toBeFocused();expect(await page.locator('#round-day').evaluate(e=>getComputedStyle(e).outlineStyle)).not.toBe('none');
 await page.locator('.bottom-nav a[href="#scorecard"]').focus();await page.keyboard.press('Enter');await expect(page.locator('#scorecard-title')).toBeFocused();await page.locator('#share').focus();await page.keyboard.press('Enter');await expect(page.locator('#share-dialog')).toBeVisible();for(let i=0;i<8;i++){await page.keyboard.press('Tab');expect(await page.evaluate(()=>document.activeElement?.closest('dialog')?.id)).toBe('share-dialog');}await page.keyboard.press('Escape');await expect(page.locator('#share')).toBeFocused();
 await page.addStyleTag({content:':root{font-size:200%}'});for(const tab of ['scorecard','course','bag']){await go(page,tab);await overflow(page);}await page.getByRole('button',{name:'Add club',exact:true}).tap();await expect(page.locator('#bag-count')).toHaveText('5 / 14 clubs');await page.screenshot({path:proof+'/text-200-bag.png'});
});
test('weather loading, range, latest date and failed stale cache without score blockage',async({page})=>{
 let release,first=true;await page.route('https://api.open-meteo.com/**',async route=>{const day=new URL(route.request().url()).searchParams.get('start_date');if(first){first=false;await new Promise(r=>release=r);}const fixture=weatherFixture(day);fixture.hourly.temperature_2m.fill(day===todayDubai()?99:25);await route.fulfill({json:fixture});});
 await page.goto('./');await expect(page.locator('#weather-compact')).toContainText('Loading');await go(page,'course');const tomorrow=new Date(Date.parse(todayDubai()+'T00:00:00Z')+86400000).toISOString().slice(0,10);await page.locator('#round-day').fill(tomorrow);await page.locator('#round-day').dispatchEvent('change');await expect(page.locator('#weather-compact')).toContainText('25°C');release();await expect(page.locator('#weather-compact')).not.toContainText('99');
 await page.locator('#round-day').fill('2000-01-01');await page.locator('#round-day').dispatchEvent('change');await expect(page.locator('#weather-content')).toContainText('next 15 days');await go(page,'scorecard');await page.locator('#score').fill('4');await expect(page.locator('#total-strokes')).toHaveText('4');
});
test('corrupt save, denied storage, native share stub and stale forecast recovery',async({page})=>{
 await page.route('https://api.open-meteo.com/**',r=>r.abort());await page.addInitScript(({day,data})=>{localStorage.setItem('yas-acres-scramble:v1','{broken');localStorage.setItem('yas-weather:course-centre-v2:'+day,JSON.stringify({day,updated:Date.now()-31*60000,data}));Object.defineProperty(navigator,'share',{value:async value=>{window.shared=value.text;}});},{day:todayDubai(),data:weatherFixture(todayDubai())});await page.goto('./');await expect(page.locator('.notice[role="status"]')).toContainText('could not be read');await expect(page.locator('#weather-compact')).toContainText('stale');await expect(page.locator('.weather-updated')).toContainText('Not used for carry');await page.locator('#score').fill('4');await page.locator('#share').tap();expect(await page.evaluate(()=>window.shared)).toContain('4 strokes');await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error();};});await page.locator('#score').fill('5');await expect(page.locator('#save-status')).toContainText('Storage unavailable');
});
test('touch swipe within the nine-hole strip and tap hole9',async({page})=>{
 await page.setViewportSize({width:390,height:844});await mockWeather(page);await page.goto('./');
 const strip=page.locator('.score-table-wrap');await strip.evaluate(e=>e.scrollIntoView({block:'center'}));const box=await strip.boundingBox();
 const session=await page.context().newCDPSession(page);const x=Math.round(box.x+box.width-25),y=Math.round(box.y+70);
 expect(await strip.evaluate((e,{x,y})=>e.contains(document.elementFromPoint(x,y)),{x,y})).toBe(true);
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let dx=20;dx<=220;dx+=20)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-dx,y}]});
 await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 expect(await strip.evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);await page.getByRole('button',{name:'Edit hole 9',exact:true}).tap();await expect(page.locator('#current-hole')).toHaveText('9');await page.locator('#plus').tap();await expect(page.locator('#score')).toHaveValue('5');await expect(page.locator('#next-hole')).toBeDisabled();await overflow(page);
});
test('long names, empty carry, invalid field focus and corrected recovery at320',async({page})=>{
 await page.setViewportSize({width:320,height:844});await mockWeather(page);await page.goto('./');
 await page.locator('.team-details summary').tap();await page.getByLabel('Team name',{exact:true}).fill('X'.repeat(32));await overflow(page);
 await go(page,'course');await page.getByLabel('Hole 1 length in yards',{exact:true}).fill('380');await page.getByLabel('Hole 1 length in yards',{exact:true}).fill('1.5');await page.locator('.bottom-nav a[href="#bag"]').tap();await expect(page.locator('[data-screen="course"]')).toBeVisible();await expect(page.getByLabel('Hole 1 length in yards',{exact:true})).toBeFocused();await page.getByLabel('Hole 1 length in yards',{exact:true}).fill('380');
 await go(page,'bag');await page.getByLabel('Club 1 name',{exact:true}).fill('W'.repeat(24));await go(page,'scorecard');await expect(page.locator('#tee-advice>strong')).toContainText('W'.repeat(24));await overflow(page);
 await go(page,'bag');for(const input of await page.locator('[data-carry]').all())await input.fill('');await go(page,'scorecard');await expect(page.locator('#tee-advice')).toContainText('Add carry distances');await overflow(page);
});
test('axe all screens, expanded states, contrast and standalone metadata',async({page})=>{
 await mockWeather(page);await page.goto('./');const results={};for(const tab of ['scorecard','course','bag']){await go(page,tab);if(tab==='scorecard'){await page.locator('.weather summary').tap();await page.locator('.team-details summary').tap();await page.locator('.wind-details summary').tap();}const result=await new AxeBuilder({page}).analyze();results[tab]=result;expect(result.violations).toEqual([]);}
 await writeFile(proof+'/final-axe.json',JSON.stringify(results,null,2));
 const manifest=await (await page.request.get('manifest.webmanifest')).json();expect(manifest.display).toBe('standalone');expect(manifest.scope).toBe('./');expect(manifest.start_url).toBe('./#scorecard');for(const icon of manifest.icons){const data=await (await page.request.get(icon.src)).body();expect(data.subarray(1,4).toString()).toBe('PNG');expect(data.readUInt32BE(16)).toBe(Number(icon.sizes.split('x')[0]));}expect(await page.locator('meta[name="viewport"]').getAttribute('content')).toContain('viewport-fit=cover');expect(await page.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute('content')).toBe('yes');expect((await page.request.get('icons/apple-touch-icon.png')).ok()).toBe(true);
});

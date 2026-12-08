import { test, expect } from '@playwright/test';
import { newRound, STORAGE_KEY } from '../../src/logic.js';
import { COURSE } from '../../src/course.js';
import { weatherFixture } from '../fixtures/weather.js';
const proof='/tmp/yas-acres-auto-course-proof';
test.use({viewport:{width:390,height:844},hasTouch:true});
async function weather(page){await page.route('https://api.open-meteo.com/**',r=>r.fulfill({json:weatherFixture(new URL(r.request().url()).searchParams.get('start_date'))}));}
async function tab(page,name){await page.locator('.bottom-nav a[href="#'+name+'"]').tap();}
test('automatic Black card, mapped relative wind, units, tee restoration and proof',async({page})=>{
 await weather(page);await page.goto('./');await expect(page.locator('#weather-compact')).toContainText('from NW');
 await expect(page.locator('#current-par')).toContainText('Par 5');await expect(page.locator('#tee-advice>strong')).toContainText('Driver');
 await expect(page.locator('.relative-wind-status')).toContainText('14.2 km/h headwind');await expect(page.locator('.relative-wind-status')).toContainText('14.1 km/h from left');await expect(page.locator('#tee-advice')).toContainText('headwind allowance');
 await page.screenshot({path:proof+'/relative-390-scorecard.png',fullPage:true});
 await page.locator('.relative-wind-status').scrollIntoViewIfNeeded();await page.screenshot({path:proof+'/relative-390-wind.png'});
 await page.locator('#next-hole').tap();await expect(page.locator('.relative-wind-status')).toContainText('Hole 2');
 await tab(page,'bag');await page.locator('#distance-unit').selectOption('m');await tab(page,'course');
 for(let i=0;i<9;i++){await expect(page.locator('[data-par="'+i+'"]')).toHaveValue(String(COURSE.pars[i]));await expect(page.locator('[data-length="'+i+'"]')).toHaveValue(String(COURSE.lengthsMetres[i]));}
 await expect(page.locator('#published-tee')).toHaveValue('black');await expect(page.locator('#tee-label')).toHaveValue('Black');
 await page.locator('.course-sources summary').tap();await expect(page.locator('.course-sources')).toContainText('metric');
 await expect(page.locator('.course-sources')).toContainText('© OpenStreetMap contributors');await expect(page.locator('.course-sources')).toContainText('tee positions');
 const data=await (await page.request.get(await page.locator('#geometry-download').getAttribute('href'))).json();expect(data.license).toBe('ODbL-1.0');expect(data.holes).toHaveLength(9);
 await page.screenshot({path:proof+'/relative-390-course.png',fullPage:true});
 await page.locator('#published-tee').selectOption('custom');await page.locator('[data-length="0"]').fill('300');await page.locator('[data-par="0"]').selectOption('4');
 await page.locator('#published-tee').selectOption('black');await expect(page.locator('[data-length="0"]')).toHaveValue('497');await expect(page.locator('[data-par="0"]')).toHaveValue('4');
 page.once('dialog',d=>d.accept());await page.locator('#use-published-card').tap();await expect(page.locator('[data-par="0"]')).toHaveValue('5');
 await tab(page,'scorecard');await page.locator('#score').fill('4');await tab(page,'course');await page.locator('[data-par="1"]').selectOption('3');await page.locator('#published-tee').selectOption('custom');await page.locator('#published-tee').selectOption('black');await expect(page.locator('[data-par="1"]')).toHaveValue('3');
 await page.reload();await expect(page.locator('[data-par="1"]')).toHaveValue('3');
});
for(const scored of [false,true])test('real legacy placeholder migration '+(scored?'scored':'unscored'),async({page})=>{
 const old=newRound();delete old.courseDataVersion;old.pars=Array(9).fill(4);old.conditions.lengths=Array(9).fill(null);old.conditions.tee='My tee (unverified)';old.teams[0].name='Saved team';if(scored)old.teams[0].scores[0]=4;
 await weather(page);await page.addInitScript(({key,round})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(round));},{key:STORAGE_KEY,round:old});await page.goto('./');
 await expect(page.locator('.notice[role="status"]')).toContainText('placeholders filled');await expect(page.locator('#current-par')).toContainText(scored?'Par 4':'Par 5');
 if(scored){await expect(page.locator('#total-strokes')).toHaveText('4');await expect(page.locator('#to-par')).toHaveText('E');}
 await tab(page,'course');await expect(page.locator('[data-length="0"]')).toHaveValue('544');await page.locator('#tee-time').fill('09:00');await page.locator('#tee-time').dispatchEvent('change');await page.reload();await expect(page.locator('.notice[role="status"]')).toHaveCount(0);
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORAGE_KEY);expect(saved.courseDataVersion).toBe(COURSE.version);expect(saved.teams).toEqual(old.teams);
});
test('old area cache cannot be mistaken for new course-centre forecast',async({page})=>{
 await page.route('https://api.open-meteo.com/**',r=>r.abort());await page.addInitScript(()=>{const day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Dubai'});localStorage.setItem('yas-weather:'+day,JSON.stringify({day,updated:Date.now(),data:{}}));});
 await page.goto('./');await expect(page.locator('#weather-compact')).toContainText('Weather unavailable');await expect(page.locator('.relative-wind-status')).toContainText('fresh forecast needed');await expect(page.locator('#tee-advice')).toContainText('No wind carry adjustment');await page.locator('#score').fill('5');await expect(page.locator('#to-par')).toHaveText('E');
});

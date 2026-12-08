import { test, expect } from '@playwright/test';
import { newRound, STORAGE_KEY } from '../../src/logic.js';
import { COURSE } from '../../src/course.js';
import { weatherFixture } from '../fixtures/weather.js';
import { todayDubai } from '../../src/conditions.js';
test.use({viewport:{width:390,height:844},hasTouch:true});
async function tab(page,name){await page.locator('.bottom-nav a[href="#'+name+'"]').tap();}
async function fixture(page,change=()=>{}){await page.route('https://api.open-meteo.com/**',r=>{const day=new URL(r.request().url()).searchParams.get('start_date'),data=weatherFixture(day);change(data,day);return r.fulfill({json:data});});}
test('selected mapped hole automatically changes head/left to tail/right and allowance; units and override reset',async({page})=>{
 await fixture(page);await page.goto('./');await expect(page.locator('.relative-wind-status')).toContainText('14.2 km/h headwind');await expect(page.locator('.relative-wind-status')).toContainText('from left');await expect(page.locator('#tee-advice>strong')).toContainText('211 yd');
 await page.getByRole('button',{name:'Edit hole 4',exact:true}).tap();await expect(page.locator('.relative-wind-status')).toContainText('12.4 km/h tailwind');await expect(page.locator('.relative-wind-status')).toContainText('15.7 km/h from right');await expect(page.locator('#tee-advice')).toContainText('tailwind allowance');await expect(page.locator('#tee-advice>strong')).toContainText('228 yd');
 await expect(page.locator('.mapped-heading')).toContainText('~187° true');await expect(page.locator('.mapped-heading')).toContainText('tee colour unverified');
 await page.locator('.relative-wind-status').scrollIntoViewIfNeeded();await page.screenshot({path:'/tmp/yas-acres-auto-course-proof/relative-390-hole4.png'});
 await tab(page,'bag');await page.locator('#distance-unit').selectOption('m');await tab(page,'scorecard');await expect(page.locator('.relative-wind-status')).toContainText('12.4 km/h tailwind');await expect(page.locator('#tee-advice>strong')).toContainText('209 m');
 await page.locator('.wind-details summary').tap();await expect(page.locator('#relative-wind')).toHaveValue('unknown');await expect(page.locator('.wind-details')).toContainText('shot ↑');await page.locator('#relative-wind').selectOption('head');await expect(page.locator('#tee-advice')).toContainText('Optional manual override active');await expect(page.locator('#tee-advice')).toContainText('headwind allowance');
 await page.locator('#next-hole').tap();await expect(page.locator('#relative-wind')).toHaveValue('unknown');await expect(page.locator('.relative-wind-status')).not.toContainText('override active');await expect(page.locator('#tee-advice')).toContainText('tailwind allowance');
});
test('calm forecast has no invented wind side or allowance',async({page})=>{
 await fixture(page,d=>d.hourly.wind_speed_10m.fill(0));await page.goto('./');await expect(page.locator('.relative-wind-status')).toContainText('Calm · no wind allowance');await expect(page.locator('.relative-wind-status')).not.toContainText('headwind');await expect(page.locator('#tee-advice>strong')).toContainText('220 yd');await expect(page.locator('#tee-advice')).toContainText('No wind carry adjustment');
});
test('new selected day changes projection; failed refresh is labelled stale and removes carry adjustment',async({page})=>{
 await fixture(page,(data,day)=>data.hourly.wind_direction_10m.fill(day===todayDubai()?0:180));await page.goto('./');await expect(page.locator('.relative-wind-status')).toContainText('20.0 km/h headwind');
 const tomorrow=new Date(Date.parse(todayDubai()+'T00:00:00Z')+86400000).toISOString().slice(0,10);await tab(page,'course');await page.locator('#round-day').fill(tomorrow);await page.locator('#round-day').dispatchEvent('change');await expect(page.locator('.relative-wind-status')).toContainText('20.0 km/h tailwind');
 await page.unroute('https://api.open-meteo.com/**');await page.route('https://api.open-meteo.com/**',r=>r.abort());await tab(page,'scorecard');await page.locator('.weather summary').tap();await page.locator('#refresh-weather').tap();await expect(page.locator('#weather-compact')).toContainText('stale');await expect(page.locator('.relative-wind-status')).toContainText('stale forecast');await expect(page.locator('#tee-advice')).toContainText('No wind carry adjustment');await expect(page.locator('#tee-advice>strong')).toContainText('220 yd');
});
test('one published-card action confirms recalculation, preserves scored/custom data on cancel and keeps gross scores on accept',async({page})=>{
 const old=newRound();delete old.courseDataVersion;old.pars=Array(9).fill(4);old.teams[0].name='Saved team';old.teams[0].scores[0]=4;old.conditions.tee='Custom';old.conditions.lengths[0]=300;old.conditions.targets[0]=180;old.conditions.unit='m';old.conditions.clubs=[{name:'Hybrid',carry:170}];
 await fixture(page);await page.addInitScript(({key,round})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(round));},{key:STORAGE_KEY,round:old});await page.goto('./');await expect(page.locator('#to-par')).toHaveText('E');await tab(page,'course');
 page.once('dialog',async dialog=>{expect(dialog.message()).toContain('To-par totals will be recalculated');expect(dialog.message()).toContain('Gross scores and teams will be retained');await dialog.dismiss();});await page.locator('#use-published-card').tap();await expect(page.locator('[data-par="0"]')).toHaveValue('4');await expect(page.locator('[data-length="0"]')).toHaveValue('274');
 page.once('dialog',dialog=>dialog.accept());await page.locator('#use-published-card').tap();for(let i=0;i<9;i++){await expect(page.locator('[data-par="'+i+'"]')).toHaveValue(String(COURSE.pars[i]));await expect(page.locator('[data-length="'+i+'"]')).toHaveValue(String(COURSE.lengthsMetres[i]));}
 await tab(page,'scorecard');await expect(page.locator('#to-par')).toHaveText('−1');await expect(page.locator('#total-strokes')).toHaveText('4');await expect(page.locator('#par-provenance')).toContainText('Published Hole19');await page.reload();await expect(page.locator('#to-par')).toHaveText('−1');
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORAGE_KEY);expect(saved.teams).toEqual(old.teams);expect(saved.conditions.targets).toEqual(old.conditions.targets);expect(saved.conditions.clubs).toEqual(old.conditions.clubs);expect(saved.conditions.unit).toBe('m');
});

import { test, expect } from '@playwright/test';
import { weatherFixture } from '../fixtures/weather.js';
import { todayDubai } from '../../src/conditions.js';
import { newRound, STORAGE_KEY } from '../../src/logic.js';
const proof='/tmp/yas-acres-scorecard-proof';
async function mockWeather(page) {
  await page.route('https://api.open-meteo.com/**',route=>{
    const day=new URL(route.request().url()).searchParams.get('start_date');
    return route.fulfill({json:weatherFixture(day)});
  });
  await page.addInitScript(()=>Object.defineProperty(navigator,'share',{value:undefined,configurable:true}));
}
async function noOverflow(page) {
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
for(const viewport of [{width:390,height:844},{width:1440,height:1000}]) {
  test('scorekeeping, planning and sharing at '+viewport.width,async({page})=>{
    await page.setViewportSize(viewport);await mockWeather(page);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const requests=[];page.on('request',r=>requests.push(r.url()));
    await page.goto('./');
    await expect(page.locator('.weather-stats')).toBeVisible();
    await expect(page.locator('#total-strokes')).toHaveText('—');
    await expect(page.locator('#to-par')).toHaveText('—');
    await expect(page.locator('.stroke-row button')).toHaveCount(9);
    await noOverflow(page);
    if(viewport.width===390)await page.screenshot({path:proof+'/mobile-390-initial.png',fullPage:true});
    await page.getByLabel('Team strokes for hole 1').fill('4');
    await expect(page.locator('#to-par')).toHaveText('E');
    await page.getByRole('button',{name:'Next hole',exact:false}).click();
    await page.getByLabel('Team strokes for hole 2').fill('5');
    await expect(page.locator('#total-strokes')).toHaveText('9');
    await expect(page.locator('#to-par')).toHaveText('+1');
    await page.getByLabel('Team strokes for hole 2').fill('0');
    await expect(page.locator('#score-error')).toContainText('1 to 30');
    await expect(page.locator('#total-strokes')).toHaveText('9');
    await page.getByLabel('Team strokes for hole 2').fill('3');
    await expect(page.locator('#to-par')).toHaveText('−1');
    await page.getByRole('button',{name:'Add team'}).click();
    await expect(page.locator('#total-strokes')).toHaveText('—');
    await page.locator('#setup summary').click();
    await page.getByLabel('Team name',{exact:true}).fill('The Fairway Friends');
    await page.getByLabel('Players (optional)').fill('Player A, Player B');
    await page.getByLabel('Par for hole 2',{exact:true}).selectOption('5');
    await page.locator('#setup summary').click();
    await page.getByLabel('Team strokes for hole 2').fill('6');
    await expect(page.locator('#to-par')).toHaveText('+1');
    await page.getByRole('button',{name:'Team 1',exact:true}).click();
    await expect(page.locator('#total-strokes')).toHaveText('7');
    await expect(page.locator('#to-par')).toHaveText('−2');
    await page.getByRole('button',{name:'Edit hole 1',exact:true}).click();
    await page.getByRole('button',{name:'Increase strokes'}).click();
    await expect(page.locator('#total-strokes')).toHaveText('8');
    await page.getByRole('button',{name:'Clear',exact:true}).click();
    await expect(page.locator('#progress')).toContainText('1 / 9');
    await page.getByRole('button',{name:'Increase strokes'}).click();
    await page.reload();
    await expect(page.locator('#total-strokes')).toHaveText('7');
    await expect(page.locator('.weather-updated')).toContainText('Cached forecast');
    await expect(page.getByRole('button',{name:'The Fairway Friends',exact:true})).toBeVisible();
    await page.locator('#tee-planner summary').click();
    await page.getByLabel('Hole 1 length in yards',{exact:true}).fill('380');
    await expect(page.locator('#tee-advice>strong')).toContainText('Driver');
    await page.getByLabel('Hole 1 landing target in yards',{exact:true}).fill('200');
    await expect(page.locator('#tee-advice>strong')).toContainText('5 wood');
    await page.getByLabel('Wind relative to this tee shot').selectOption('head');
    await expect(page.locator('#tee-advice')).toContainText('headwind');
    await page.reload();
    await expect(page.locator('#tee-advice')).toContainText('headwind');
    await expect(page.locator('#tee-advice>strong')).toContainText('5 wood');
    await page.getByRole('button',{name:'Next hole',exact:false}).click();
    await expect(page.locator('#relative-wind')).toHaveValue('unknown');
    await page.getByRole('button',{name:'Edit hole 1',exact:true}).click();
    await page.getByRole('button',{name:'Share round'}).click();
    await expect(page.locator('#share-dialog')).toBeVisible();
    await expect(page.locator('#share-text')).toHaveValue(/The Fairway Friends/);
    await page.evaluate(()=>{window.copied='';Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}},configurable:true});});
    await page.getByRole('button',{name:'Copy summary',exact:true}).click();
    await expect(page.locator('#copy-status')).toContainText('Copied.');
    expect(await page.evaluate(()=>window.copied)).toContain('provisional');
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error();}},configurable:true}));
    await page.getByRole('button',{name:'Copy summary',exact:true}).click();
    await expect(page.locator('#copy-status')).toContainText('selected');
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await page.getByRole('button',{name:'Start a new round',exact:true}).click();
    await expect(page.locator('#reset-dialog')).toContainText('club bag and units');
    await page.getByRole('button',{name:'Keep playing'}).click();
    await expect(page.locator('#total-strokes')).toHaveText('7');
    await noOverflow(page);
    const filename=viewport.width===390?'mobile-390-round.png':'desktop-1440-round.png';
    await page.screenshot({path:proof+'/'+filename,fullPage:true});
    if(viewport.width===390){
      await page.locator('#tee-planner summary').click();
      await noOverflow(page);
      await page.screenshot({path:proof+'/mobile-390-planner.png',fullPage:true});
    }
    await page.getByRole('button',{name:'Start a new round',exact:true}).click();
    await page.getByRole('button',{name:'Start new round',exact:true}).click();
    await expect(page.locator('#total-strokes')).toHaveText('—');
    await expect(page.locator('.team-tab')).toHaveCount(1);
    await page.reload();await expect(page.locator('#total-strokes')).toHaveText('—');
    expect(errors).toEqual([]);
    expect(requests.filter(u=>u.startsWith('http')&&!u.includes('127.0.0.1')&&!u.startsWith('https://api.open-meteo.com/'))).toEqual([]);
  });
}
for(const viewport of [{width:390,height:844},{width:1440,height:1000}]) {
  test('saved units and editable full bag at '+viewport.width,async({page})=>{
    await page.setViewportSize(viewport);await mockWeather(page);await page.goto('./');
    await expect(page.locator('.weather-stats')).toBeVisible();
    await page.locator('#setup summary').click();
    await page.getByLabel('Par for hole 1',{exact:true}).selectOption('3');
    await page.locator('#setup summary').click();
    // Entering strokes and then editing the planner must save both, without a rerender.
    await page.getByLabel('Team strokes for hole 1').fill('4');
    await page.locator('#tee-planner summary').click();
    await page.getByLabel('Hole 1 length in yards',{exact:true}).fill('160');
    await page.getByLabel('Hole 1 landing target in yards',{exact:true}).fill('170');
    await page.getByLabel('Club 1 name',{exact:true}).fill('Tee driver');
    await expect(page.getByLabel('Tee driver carry in yards',{exact:true})).toHaveValue('220');
    await page.getByRole('button',{name:'Add club',exact:false}).click();
    await page.getByLabel('Club 5 name',{exact:true}).fill('6 iron');
    await page.getByLabel('6 iron carry in yards',{exact:true}).fill('160');
    await expect(page.locator('#tee-advice>strong')).toContainText('6 iron');
    const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('yas-acres-scramble:v1')).conditions);
    for(let i=0;i<3;i++){
      await page.getByLabel('Distance units',{exact:true}).selectOption('m');
      await expect(page.getByLabel('Hole 1 length in metres',{exact:true})).toHaveValue('146');
      await expect(page.getByLabel('6 iron carry in metres',{exact:true})).toHaveValue('146');
      await expect(page.locator('#tee-advice')).toContainText('146 m');
      await expect(page.locator('#tee-advice')).not.toContainText(' yd');
      await page.getByLabel('Distance units',{exact:true}).selectOption('yd');
      await expect(page.getByLabel('Hole 1 length in yards',{exact:true})).toHaveValue('160');
    }
    const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('yas-acres-scramble:v1')).conditions);
    expect(after).toEqual(before);
    await page.getByLabel('Distance units',{exact:true}).selectOption('m');
    const carry=page.getByLabel('6 iron carry in metres',{exact:true});
    await carry.fill('0');
    await expect(carry).toHaveAttribute('aria-invalid','true');
    await page.getByLabel('Distance units',{exact:true}).selectOption('yd');
    await expect(page.getByLabel('Distance units',{exact:true})).toHaveValue('m');
    await expect(page.locator('#planner-error')).toContainText('Fix');
    await carry.fill('150');
    await page.getByLabel('Hole 1 length in metres',{exact:true}).fill('150');
    await expect(page.locator('#tee-advice>strong')).toContainText('6 iron');
    await expect(page.locator('#tee-advice')).toContainText('150 m');
    await page.reload();
    await expect(page.locator('#total-strokes')).toHaveText('4');
    await expect(page.locator('#tee-advice>strong')).toContainText('6 iron');
    await expect(page.locator('#tee-advice')).toContainText('150 m');
    await page.locator('#tee-planner summary').click();
    await expect(page.getByLabel('Distance units',{exact:true})).toHaveValue('m');
    await expect(page.getByLabel('Hole 1 length in metres',{exact:true})).toHaveValue('150');
    await expect(page.getByLabel('6 iron carry in metres',{exact:true})).toHaveValue('150');
    await expect(page.getByLabel('Club 1 name',{exact:true})).toHaveValue('Tee driver');
    await expect(page.locator('#bag-count')).toHaveText('5 / 14 clubs');
    await noOverflow(page);
    const prefix=viewport.width===390?'mobile-390':'desktop-1440';
    await page.locator('#tee-planner').screenshot({path:proof+'/'+prefix+'-planner-units-bag.png'});
    await page.screenshot({path:proof+'/'+prefix+'-units-bag.png',fullPage:true});
    for(let i=5;i<14;i++)await page.getByRole('button',{name:'Add club',exact:false}).click();
    await expect(page.locator('[data-club-name]')).toHaveCount(14);
    await expect(page.locator('#bag-count')).toHaveText('14 / 14 clubs');
    await expect(page.getByRole('button',{name:'Add club',exact:false})).toBeDisabled();
    await noOverflow(page);
    for(let i=14;i>1;i--)await page.getByRole('button',{name:'Remove club '+i,exact:true}).click();
    await expect(page.locator('[data-club-name]')).toHaveCount(1);
    await expect(page.getByRole('button',{name:'Remove club 1',exact:true})).toBeDisabled();
    await page.reload();
    await page.locator('#tee-planner summary').click();
    await expect(page.locator('[data-club-name]')).toHaveCount(1);
    await expect(page.getByLabel('Distance units',{exact:true})).toHaveValue('m');
    await expect(page.locator('#total-strokes')).toHaveText('4');
  });
}
test('legacy unitless saved round restores as yards without losing scores or course edits',async({page})=>{
  const legacy=newRound();delete legacy.conditions.unit;
  legacy.teams[0].scores[0]=5;legacy.conditions.lengths[0]=380;
  await mockWeather(page);
  await page.addInitScript(({key,round})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(round));
  },{key:STORAGE_KEY,round:legacy});
  await page.goto('./');
  await expect(page.locator('#total-strokes')).toHaveText('5');
  await expect(page.locator('.notice')).toHaveCount(0);
  await page.locator('#tee-planner summary').click();
  await expect(page.getByLabel('Distance units',{exact:true})).toHaveValue('yd');
  await expect(page.getByLabel('Hole 1 length in yards',{exact:true})).toHaveValue('380');
  await expect(page.getByLabel('Driver carry in yards',{exact:true})).toHaveValue('220');
  await page.getByLabel('Distance units',{exact:true}).selectOption('m');
  await page.reload();
  await expect(page.locator('#total-strokes')).toHaveText('5');
  await expect(page.locator('#tee-advice')).toContainText('201 m');
});
test('weather loading, errors, date guard and forecast range',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  let release;let first=true;
  await page.route('https://api.open-meteo.com/**',async route=>{
    const day=new URL(route.request().url()).searchParams.get('start_date');
    if(first){first=false;await new Promise(r=>release=r);}
    const data=weatherFixture(day);data.hourly.temperature_2m.fill(day===todayDubai()?99:25);
    await route.fulfill({json:data});
  });
  await page.goto('./');await expect(page.locator('#weather-content')).toContainText('Loading');
  const tomorrow=new Date(Date.parse(todayDubai()+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  await page.getByLabel('Round day',{exact:true}).fill(tomorrow);
  await page.getByLabel('Round day',{exact:true}).dispatchEvent('change');
  await expect(page.locator('.weather-stats')).toContainText('25');
  release();
  await expect(page.locator('.weather-stats')).not.toContainText('99');
  await page.getByLabel('Round day',{exact:true}).fill('2000-01-01');
  await page.getByLabel('Round day',{exact:true}).dispatchEvent('change');
  await expect(page.locator('#weather-content')).toContainText('next 15 days');
  await page.getByLabel('Team strokes for hole 1').fill('4');
  await expect(page.locator('#total-strokes')).toHaveText('4');
});
test('weather failure, corrupt round recovery, native share and unavailable storage',async({page})=>{
  await page.route('https://api.open-meteo.com/**',r=>r.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('yas-acres-scramble:v1','{broken');
    Object.defineProperty(navigator,'share',{value:async data=>{window.shared=data.text;}});
  });
  await page.goto('./');
  await expect(page.locator('.notice')).toContainText('could not be read');
  await expect(page.locator('#weather-content')).toContainText('Weather unavailable');
  await page.getByLabel('Team strokes for hole 1').fill('4');
  await page.getByRole('button',{name:'Share round'}).click();
  expect(await page.evaluate(()=>window.shared)).toContain('4 strokes');
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('blocked');};});
  await page.getByLabel('Team strokes for hole 1').fill('5');
  await expect(page.locator('#save-status')).toContainText('Storage unavailable');
});

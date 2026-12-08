import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultConditions, validConditions, distanceInput, clubAdvice, weatherUrl, direction, extractWeather, inForecastRange, todayDubai, createWeatherService, latestOnly, displayDistance, formatDistance, migrateConditions, addBagClub, removeBagClub } from '../src/conditions.js';
import { weatherFixture } from './fixtures/weather.js';
test('sample profile and distance input have explicit yards and bounds',()=>{
  const c=defaultConditions();assert.ok(validConditions(c));assert.equal(c.lengths.length,9);assert.equal(displayDistance(c.lengths[0],'m'),497);
  for(const x of ['-2','1.2','Infinity','0','900',' '])assert.throws(()=>distanceInput(x));
  assert.equal(distanceInput(''),null);assert.equal(distanceInput('150'),150);
  assert.throws(()=>distanceInput('401',400,20));
  assert.equal(validConditions({...c,clubs:[]}),false);
});
test('par 3 nearest carry; long holes full shot; target constrains tee club',()=>{
  const clubs=defaultConditions().clubs;
  assert.equal(clubAdvice({par:3,length:145,target:null,clubs}).club,'7 iron');
  assert.equal(clubAdvice({par:4,length:380,target:null,clubs}).club,'Driver');
  assert.equal(clubAdvice({par:5,length:520,target:200,clubs}).club,'5 wood');
  assert.equal(clubAdvice({par:5,length:null,target:null,clubs}).club,null);
  assert.match(clubAdvice({par:4,length:380,target:60,clubs}).reason,/partial/);
});
test('unknown/cardinal wind never changes carry; explicit wind only; no temperature physics',()=>{
  const args={par:4,length:380,clubs:defaultConditions().clubs,target:null,windKmh:20};
  assert.equal(clubAdvice({...args,wind:'unknown'}).adjusted,220);
  assert.equal(clubAdvice({...args,wind:'cross'}).adjusted,220);
  assert.equal(displayDistance(clubAdvice({...args,wind:'head'}).adjusted),207);
  assert.equal(displayDistance(clubAdvice({...args,wind:'tail'}).adjusted),233);
  assert.equal(clubAdvice({...args,wind:'head',windKmh:null}).adjusted,220);
  assert.equal(displayDistance(clubAdvice({...args,wind:'head',windKmh:1000}).adjusted),187);
});
test('weather URL uses only sourced public course centre/date; units, hourly selection and bounds',()=>{
  const day=todayDubai();const url=new URL(weatherUrl(day));
  assert.equal(url.searchParams.get('latitude'),'24.4996568');assert.equal(url.searchParams.get('wind_speed_unit'),'kmh');
  assert.equal(url.searchParams.get('timezone'),'Asia/Dubai');
  const w=extractWeather(weatherFixture(day),day,'08:35');
  assert.deepEqual(w,{temp:28,humidity:62,wind:20,bearing:315,hour:'08:00',min:24,max:31});
  assert.equal(direction(315),'NW');assert.equal(direction(359),'N');
  assert.equal(inForecastRange('2026-01-16','2026-01-01'),true);
  assert.equal(inForecastRange('2026-01-17','2026-01-01'),false);
  assert.equal(inForecastRange('2025-12-31','2026-01-01'),false);
  assert.throws(()=>extractWeather({},day,'08:00'));
  const bad=weatherFixture(day);bad.hourly.temperature_2m[8]=null;assert.throws(()=>extractWeather(bad,day,'08:00'));
});
test('weather fetch/cache/source timestamps; cache corruption and API failure',async()=>{
  const day=todayDubai();let requests=0,clock=10000,fail=false;
  const store={value:'{bad',getItem(){return this.value;},setItem(k,v){this.value=v;}};
  const svc=createWeatherService({storage:store,now:()=>clock,fetcher:async()=>{requests++;if(fail)throw Error();return {ok:true,json:async()=>weatherFixture(day)};}});
  const first=await svc.get(day);assert.equal(first.updated,10000);assert.equal(first.cached,false);
  assert.equal((await svc.get(day)).cached,true);assert.equal(requests,1);
  clock+=31*60*1000;fail=true;
  const stale=await svc.get(day);assert.equal(stale.stale,true);assert.equal(stale.updated,10000);
  const broken=createWeatherService({fetcher:async()=>({ok:false})});
  await assert.rejects(broken.get(day),/unavailable/);
  await assert.rejects(svc.get('2000-01-01'),/next 15 days/);
});
test('distance conversion preserves canonical yards and validates rounded whole-unit boundaries',()=>{
  const c=defaultConditions();c.lengths[0]=380;c.targets[0]=200;
  const before=JSON.stringify(c);
  assert.equal(displayDistance(220,'m'),201);assert.equal(displayDistance(380,'m'),347);
  assert.equal(formatDistance(140,'m'),'128 m');assert.equal(displayDistance(null,'m'),null);
  for(let i=0;i<20;i++){c.unit='m';c.unit='yd';}
  assert.equal(JSON.stringify(c),before);
  const converted=distanceInput('150',400,20,'m');
  assert.ok(Math.abs(converted*0.9144-150)<1e-10);
  assert.equal(displayDistance(converted,'yd'),164);
  assert.equal(distanceInput('18',400,20,'m'),20);
  assert.equal(distanceInput('366',400,20,'m'),400);
  for(const x of ['17','367','-1','1.5','NaN','Infinity',' '])assert.throws(()=>distanceInput(x,400,20,'m'));
  c.unit='m';c.clubs[0].carry=converted;assert.ok(validConditions(c));
  assert.equal(validConditions({...c,unit:'feet'}),false);
});
test('legacy conditions without units migrate to yards without changing existing values',()=>{
  const c=defaultConditions();delete c.unit;c.lengths[0]=380;
  const clubs=structuredClone(c.clubs);
  assert.equal(migrateConditions(c).unit,'yd');assert.equal(c.lengths[0],380);
  assert.deepEqual(c.clubs,clubs);assert.ok(validConditions(c));
  const metric={...c,unit:'m'};assert.equal(migrateConditions(metric).unit,'m');
});
test('custom full bag adds and removes immutably with one-to-fourteen limits',()=>{
  const initial=defaultConditions().clubs;let bag=addBagClub(initial);
  assert.equal(initial.length,4);assert.equal(bag.length,5);assert.equal(bag[4].carry,null);
  bag[4]={name:'6 iron',carry:160};
  const advice=clubAdvice({par:3,length:160,target:null,clubs:bag,unit:'m'});
  assert.equal(advice.club,'6 iron');assert.match(advice.reason,/146 m/);
  assert.equal(formatDistance(advice.adjusted,'m'),'146 m');
  for(let i=0;i<20;i++)bag=addBagClub(bag);
  assert.equal(bag.length,14);assert.ok(validConditions({...defaultConditions(),clubs:bag}));
  assert.equal(validConditions({...defaultConditions(),clubs:[...bag,bag[0]]}),false);
  for(let i=0;i<20;i++)bag=removeBagClub(bag,0);
  assert.equal(bag.length,1);assert.ok(validConditions({...defaultConditions(),clubs:bag}));
  assert.equal(removeBagClub(bag,-1),bag);
  assert.equal(validConditions({...defaultConditions(),clubs:[{name:' ',carry:140}]}),false);
  assert.equal(clubAdvice({par:3,length:140,clubs:[{name:'Hybrid',carry:null}]}).club,null);
});
test('late weather response cannot overwrite a newer selected day',async()=>{
  const latest=latestOnly();let resolveA;let shown='';
  const a=latest(()=>new Promise(r=>resolveA=r),v=>{shown=v;},()=>{});
  await latest(()=>Promise.resolve('new day'),v=>{shown=v;},()=>{});
  resolveA('old day');await a;assert.equal(shown,'new day');
});

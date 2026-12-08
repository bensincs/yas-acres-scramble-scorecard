import { COURSE, publishedLengths } from './course.js';
export const AREA = { ...COURSE.coordinate, label:'Yas Acres course centre · Hole19, not a club station' };
export const WEATHER_SOURCE = 'https://open-meteo.com/en/docs';
export function todayDubai() { return new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Dubai'}); }
export function defaultConditions() {
  return { day:todayDubai(), time:'08:00', tee:COURSE.tee, wind:'unknown', unit:'yd',
    lengths:publishedLengths(), targets:Array(9).fill(null),
    clubs:[{name:'Driver',carry:220},{name:'5 wood',carry:190},{name:'7 iron',carry:140},{name:'Pitching wedge',carry:100}] };
}
export function validConditions(c) {
  return !!c && /^\d{4}-\d{2}-\d{2}$/.test(c.day) && Number.isFinite(Date.parse(c.day)) &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(c.time) && typeof c.tee==='string' && c.tee.length<=40 &&
    ['unknown','head','tail','cross'].includes(c.wind) && ['yd','m'].includes(c.unit) &&
    ['lengths','targets'].every(k=>Array.isArray(c[k])&&c[k].length===9&&c[k].every(n=>n===null||(Number.isFinite(n)&&n>=30&&n<=800))) &&
    Array.isArray(c.clubs)&&c.clubs.length>=1&&c.clubs.length<=14&&c.clubs.every(x=>x&&typeof x.name==='string'&&x.name.trim().length>0&&x.name.length<=24&&(x.carry===null||(Number.isFinite(x.carry)&&x.carry>=20&&x.carry<=400)));
}
// All stored lengths/carries remain yards, including saves made before units existed.
export function migrateConditions(c) {
  if(c && c.unit===undefined)c.unit='yd';
  return c;
}
export function displayDistance(yards, unit='yd') {
  return yards===null?null:Math.round(yards*(unit==='m'?0.9144:1));
}
export function formatDistance(yards, unit='yd') {
  return displayDistance(yards,unit)+' '+unit;
}
export function distanceInput(raw, max=800, min=30, unit='yd') {
  if(raw==='')return null;
  if(!/^\d+$/.test(String(raw)))throw Error('Use whole '+(unit==='m'?'metres':'yards')+' only.');
  const n=Number(raw), low=displayDistance(min,unit), high=displayDistance(max,unit);
  if(!Number.isInteger(n)||n<low||n>high)throw Error('Use '+low+'–'+high+' '+unit+'.');
  // Whole-unit boundary rounding can exceed the exact bound by less than half a unit.
  return Math.min(max,Math.max(min,unit==='m'?n/0.9144:n));
}
export function addBagClub(clubs) {
  if(clubs.length>=14)return clubs;
  return [...clubs,{name:'Club '+(clubs.length+1),carry:null}];
}
export function removeBagClub(clubs,index) {
  if(clubs.length<=1||!Number.isInteger(index)||index<0||index>=clubs.length)return clubs;
  return clubs.filter((_,i)=>i!==index);
}
export function clubAdvice({par,length,target,clubs,wind='unknown',windKmh=null,unit='yd'}) {
  if(length===null)return {club:null,reason:'Add this hole’s length in Tee planner.',adjusted:null};
  const usable=clubs.filter(c=>Number.isFinite(c.carry)&&c.carry>0).sort((a,b)=>a.carry-b.carry);
  if(!usable.length)return {club:null,reason:'Add carry distances first.',adjusted:null};
  const knownSpeed=Number.isFinite(windKmh)&&windKmh>=0;
  // A deliberately coarse planning allowance, not a ball-flight model.
  const allowance=knownSpeed&&['head','tail'].includes(wind)?Math.min(0.15,windKmh*0.003):0;
  const factor=wind==='head'?1-allowance:wind==='tail'?1+allowance:1;
  let desired, club, reason;
  if(par===3) {
    desired=length;
    club=usable.reduce((best,c)=>Math.abs(c.carry*factor-desired)<Math.abs(best.carry*factor-desired)?c:best);
    reason='Closest estimated carry to the '+formatDistance(length,unit)+' par-3 distance.';
  } else {
    desired=target===null||target===undefined?Math.min(length,usable.at(-1).carry*factor):Math.min(target,length);
    const fitting=usable.filter(c=>c.carry*factor<=desired);
    club=fitting.at(-1)??usable[0];
    reason=target?'Longest carry at or short of your '+formatDistance(target,unit)+' landing target.':'Full tee shot: longest carry within the hole length; no hazards are known.';
    if(target>length)reason='Landing target capped at the '+formatDistance(length,unit)+' hole length. '+reason;
    if(!fitting.length)reason='Even the shortest club exceeds that target; use a partial shot or revise your target.';
  }
  const adjusted=club.carry*factor;
  if(par===3&&Math.abs(adjusted-length)>20)reason+=' Carry gap: consider a partial shot or another club.';
  reason+= allowance?' Rough '+(wind==='head'?'headwind':'tailwind')+' allowance applied ('+Math.round(allowance*100)+'%).':
    wind==='cross'?' Crosswind: aim judgment needed; no carry adjustment.':' No wind carry adjustment.';
  return {club:club.name,adjusted,reason};
}
// Meteorological FROM direction relative to a true-north shot heading.
// Head positive, tail negative; cross positive FROM right, negative FROM left.
export function projectWind(speed,from,heading,{stale=false}={}) {
  if(stale||![speed,from,heading].every(Number.isFinite)||speed<0)return null;
  const radians=(((from-heading)%360+360)%360)*Math.PI/180;
  const clean=n=>Math.abs(n)<1e-10?0:n;
  return {head:clean(speed*Math.cos(radians)),cross:clean(speed*Math.sin(radians))};
}
export function holeWind(weather,heading) {
  return projectWind(weather?.wind,weather?.bearing,heading,{stale:!!weather?.stale});
}
export function direction(degrees) {
  const names=['N','NE','E','SE','S','SW','W','NW'];
  return names[Math.round((((degrees%360)+360)%360)/45)%8];
}
export function weatherUrl(day) {
  const q=new URLSearchParams({latitude:String(AREA.latitude),longitude:String(AREA.longitude),
    hourly:'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m',
    daily:'temperature_2m_max,temperature_2m_min',timezone:'Asia/Dubai',wind_speed_unit:'kmh',start_date:day,end_date:day});
  return 'https://api.open-meteo.com/v1/forecast?'+q;
}
export function inForecastRange(day,today=todayDubai()) {
  const delta=(Date.parse(day+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000;
  return Number.isInteger(delta)&&delta>=0&&delta<=15;
}
export function extractWeather(data,day,time) {
  const hour=time.slice(0,2)+':00';
  const i=data?.hourly?.time?.indexOf(day+'T'+hour);
  if(!Number.isInteger(i)||i<0)throw Error('No forecast for that tee time.');
  const fields=['temperature_2m','relative_humidity_2m','wind_speed_10m','wind_direction_10m'];
  const values=fields.map(k=>data.hourly[k]?.[i]);
  if(!values.every(v=>typeof v==='number'&&Number.isFinite(v))||values[1]<0||values[1]>100||values[2]<0)throw Error('Weather source returned incomplete data.');
  const di=data.daily?.time?.indexOf(day);
  return {temp:values[0],humidity:values[1],wind:values[2],bearing:values[3],hour,
    min:di>=0&&Number.isFinite(data.daily.temperature_2m_min?.[di])?data.daily.temperature_2m_min[di]:null,
    max:di>=0&&Number.isFinite(data.daily.temperature_2m_max?.[di])?data.daily.temperature_2m_max[di]:null};
}
export function createWeatherService({fetcher=globalThis.fetch,storage,now=()=>Date.now()}={}) {
  const memory=new Map(),pending=new Map();
  function read(day) {
    if(memory.has(day))return memory.get(day);
    try {
      const c=JSON.parse(storage?.getItem('yas-weather:course-centre-v2:'+day)??'null');
      if(c&&c.day===day&&Number.isFinite(c.updated)&&c.data){extractWeather(c.data,day,'00:00');memory.set(day,c);return c;}
    } catch { /* Corrupt cache is ignored. */ }
    return null;
  }
  async function get(day,force=false) {
    if(!inForecastRange(day))throw Error('Forecast available for today and the next 15 days. Scorekeeping still works.');
    const cached=read(day);
    if(!force&&cached&&now()-cached.updated>=0&&now()-cached.updated<30*60*1000)return {...cached,cached:true};
    if(pending.has(day))return pending.get(day);
    const promise=(async()=>{
      try {
        const response=await fetcher(weatherUrl(day),{signal:AbortSignal.timeout(12000),credentials:'omit',referrerPolicy:'no-referrer'});
        if(!response.ok)throw Error('Weather service unavailable.');
        const data=await response.json();
        if(!Array.isArray(data?.hourly?.time)||!data.hourly.time.length)throw Error('Weather source returned incomplete data.');
        const entry={day,updated:now(),data};
        memory.set(day,entry);
        try { storage?.setItem('yas-weather:course-centre-v2:'+day,JSON.stringify(entry)); } catch {}
        return {...entry,cached:false};
      } catch {
        if(cached)return {...cached,cached:true,stale:true};
        throw Error('Weather unavailable. Check your connection and retry; scores are unaffected.');
      } finally {pending.delete(day);}
    })();
    pending.set(day,promise);return promise;
  }
  return {get};
}
// Each run invalidates the previous one, even if an older fetch finishes last.
export function latestOnly() {
  let generation=0;
  return async (job,success,failure)=>{
    const token=++generation;
    try{const value=await job();if(token===generation)success(value);}
    catch(error){if(token===generation)failure(error);}
  };
}

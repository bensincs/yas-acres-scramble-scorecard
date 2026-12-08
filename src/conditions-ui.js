import { clubAdvice, createWeatherService, direction, extractWeather, latestOnly, distanceInput, displayDistance, formatDistance, addBagClub, removeBagClub } from './conditions.js';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let service;
const runLatest=latestOnly();
export function mountConditions(round,storage,persist,onChange,ready){
  service??=createWeatherService({storage});
  const c=round.conditions;
  let currentWeather=null;
  const error=(input,message)=>{input.setAttribute('aria-invalid','true');input.nextElementSibling.textContent=message;};
  const clear=input=>{input.removeAttribute('aria-invalid');input.nextElementSibling.textContent='';document.querySelector('#draft-error').textContent='';};
  const field=(label,attr,value,type='text')=>`<label>${label}<input ${attr} type="${type}" value="${esc(value)}" /><span class="field-error" role="alert"></span></label>`;
  function drawCourse(){
    const unitName=c.unit==='m'?'metres':'yards';
    document.querySelector('#course-host').innerHTML=`<div class="form-grid course-basics">${field('Round day','id="round-day" required',c.day,'date')}${field('Tee time · UAE','id="tee-time" required',c.time,'time')}${field('Tee label (user-set)','id="tee-label" maxlength="40"',c.tee)}</div><p class="hint">Distances in ${unitName}. <a href="#bag">Change units in Bag setup</a>. All values save on this device.</p><div class="course-holes">${c.lengths.map((length,i)=>`<fieldset class="course-hole"><legend>Hole ${i+1}</legend><div class="hole-fields"><label>Par<select data-par="${i}" aria-label="Par for hole ${i+1}">${[3,4,5,6].map(n=>`<option ${round.pars[i]===n?'selected':''}>${n}</option>`).join('')}</select></label>${field('Length · '+c.unit,`data-length="${i}" inputmode="numeric" placeholder="—" aria-label="Hole ${i+1} length in ${unitName}"`,displayDistance(length,c.unit)??'')}${field('Landing · '+c.unit,`data-target="${i}" inputmode="numeric" placeholder="—" aria-label="Hole ${i+1} landing target in ${unitName}"`,displayDistance(c.targets[i],c.unit)??'')}</div><span class="hole-estimate" id="plan-${i}"></span></fieldset>`).join('')}</div><p class="hint">Landing targets are optional. Par 3 uses hole length; par 4–6 uses your landing target or a full tee shot. Check hazards using your club card.</p>`;
    document.querySelectorAll('[data-par]').forEach(input=>input.onchange=()=>{round.pars[Number(input.dataset.par)]=Number(input.value);persist();onChange();drawAdvice();});
    for(const id of ['round-day','tee-time'])document.querySelector('#'+id).onchange=e=>{
      if(!e.target.value||!e.target.checkValidity()){error(e.target,'Enter a valid '+(id==='round-day'?'date.':'tee time.'));return;}
      clear(e.target);c.day=document.querySelector('#round-day').value;c.time=document.querySelector('#tee-time').value;
      if(!c.day||!c.time)return;
      round.date=new Date(c.day+'T'+c.time+':00+04:00').toISOString();
      document.querySelector('#header-date').textContent=new Date(round.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Asia/Dubai'})+' · '+c.time+' UAE';persist();fetchWeather();
    };
    document.querySelector('#tee-label').oninput=e=>{c.tee=e.target.value;persist();drawAdvice();};
    bindDistances(document.querySelector('#course-host'));
  }
  function drawBag(){
    const unitName=c.unit==='m'?'metres':'yards';
    document.querySelector('#bag-host').innerHTML=`<label class="unit-settings">Distance units<select id="distance-unit" aria-label="Distance units"><option value="yd" ${c.unit==='yd'?'selected':''}>Yards (yd)</option><option value="m" ${c.unit==='m'?'selected':''}>Metres (m)</option></select></label><p class="hint">Whole-unit display. Toggling converts the view, not your saved distances. Original precision stays until edited; limits round to the selected unit.</p><p class="notice">Sample / user-set carries, not measured for you. Edit your bag (1–14 clubs). Use carry, not total distance; blank carries are excluded.</p><div class="bag-heading"><h2>Your clubs</h2><span id="bag-count" role="status">${c.clubs.length} / 14 clubs</span></div><div class="carry-profile">${c.clubs.map((club,i)=>`<div class="bag-club">${field('Club '+(i+1)+' name',`data-club-name="${i}" maxlength="24" aria-label="Club ${i+1} name"`,club.name)}<div class="bag-carry">${field('Carry · '+c.unit,`data-carry="${i}" inputmode="numeric" placeholder="—" aria-label="${esc(club.name)} carry in ${unitName}"`,displayDistance(club.carry,c.unit)??'')}<button data-remove-club="${i}" class="subtle" aria-label="Remove club ${i+1}" ${c.clubs.length===1?'disabled':''}>Remove</button></div></div>`).join('')}</div><button id="add-club" ${c.clubs.length===14?'disabled':''}>Add club</button>`;
    document.querySelector('#distance-unit').onchange=e=>{if(!ready()){e.target.value=c.unit;return;}c.unit=e.target.value;persist();drawCourse();drawBag();drawAdvice();document.querySelector('#distance-unit').focus();};
    document.querySelector('#add-club').onclick=()=>{if(!ready())return;c.clubs=addBagClub(c.clubs);persist();drawBag();drawAdvice();document.querySelector('[data-club-name="'+(c.clubs.length-1)+'"]').focus();};
    document.querySelectorAll('[data-remove-club]').forEach(button=>button.onclick=()=>{if(!ready())return;c.clubs=removeBagClub(c.clubs,Number(button.dataset.removeClub));persist();drawBag();drawAdvice();document.querySelector('#add-club').focus();});
    document.querySelectorAll('[data-club-name]').forEach(input=>input.oninput=()=>{const name=input.value.trim(),i=Number(input.dataset.clubName);if(!name){error(input,'Give this club a name (1–24 characters).');return;}clear(input);c.clubs[i].name=name;document.querySelector('[data-carry="'+i+'"]').setAttribute('aria-label',name+' carry in '+unitName);persist();drawAdvice();});
    bindDistances(document.querySelector('#bag-host'));
  }
  function bindDistances(host){for(const attr of ['carry','length','target'])host.querySelectorAll('[data-'+attr+']').forEach(input=>input.oninput=()=>{try{const n=distanceInput(input.value,attr==='carry'?400:800,attr==='carry'?20:30,c.unit);const i=Number(input.dataset[attr]);if(attr==='carry')c.clubs[i].carry=n;else c[attr==='length'?'lengths':'targets'][i]=n;clear(input);persist();drawAdvice();}catch(e){error(input,e.message);}});}
  function drawAdvice(){
    for(let i=0;i<9;i++){
      const advice=clubAdvice({par:round.pars[i],length:c.lengths[i],target:c.targets[i],clubs:c.clubs,unit:c.unit,wind:i===round.hole?c.wind:'unknown',windKmh:currentWeather?.stale?null:currentWeather?.wind});
      document.querySelector('#plan-'+i).textContent=advice.club?advice.club+' · ~'+formatDistance(advice.adjusted,c.unit):c.lengths[i]===null?'Add a length to estimate a tee club.':'Add a carry in Bag setup.';
      if(i===round.hole)document.querySelector('#tee-advice').innerHTML=`<div class="advice-heading"><h2>Tee estimate</h2><a href="#${c.lengths[i]===null?'course':'bag'}">${c.lengths[i]===null?'Set hole length':'Edit bag'}</a></div><strong>${advice.club?esc(advice.club)+' <small>~'+formatDistance(advice.adjusted,c.unit)+' carry</small>':'Choose your tee club'}</strong><p>${esc(advice.reason.replace('in Tee planner','in Course setup'))}</p><details class="wind-details"><summary>Wind & estimate limits</summary><label>Wind relative to this tee shot<select id="relative-wind"><option value="unknown">Unknown — no adjustment</option><option value="head">I confirm headwind</option><option value="tail">I confirm tailwind</option><option value="cross">I confirm crosswind</option></select></label><p class="hint">Confirmation is for this hole only and resets when you switch holes. No headwind is inferred from compass direction. Rough allowance: 0.3% per km/h, capped at 15%. Temperature and humidity are display-only. Sample / user-set carries; check hazards and use judgment.</p><a href="#course">Edit course / landing target</a></details>`;
    }
    document.querySelector('#relative-wind').value=c.wind;
    document.querySelector('#relative-wind').onchange=e=>{c.wind=e.target.value;persist();drawAdvice();const details=document.querySelector('.wind-details');details.open=true;document.querySelector('#relative-wind').focus();};
  }
  document.querySelector('#weather-host').innerHTML=`<details class="weather"><summary><span id="weather-compact">Loading forecast…</span></summary><div id="weather-content" aria-live="polite"></div><button id="refresh-weather" class="subtle">Refresh weather</button><p class="hint">Yas Island area · 24.50° N, 54.60° E. Approximate, not a club station. <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">Open-Meteo source</a>. Only area coordinates and the chosen day leave this device. No GPS, names, scores or bag.</p></details>`;
  function fetchWeather(force=false){
    currentWeather=null;drawAdvice();document.querySelector('#weather-compact').textContent='Loading forecast…';document.querySelector('#weather-content').innerHTML='<p class="weather-message">Loading forecast… Scorekeeping is ready.</p>';
    const day=c.day,time=c.time;
    runLatest(()=>service.get(day,force),entry=>{try{
      const w=extractWeather(entry.data,day,time);currentWeather={...w,stale:!!entry.stale};
      document.querySelector('#weather-compact').textContent=`${Math.round(w.temp)}°C · ${Math.round(w.humidity)}% humidity · ${Math.round(w.wind)} km/h ${direction(w.bearing)}${entry.stale?' · stale':''}`;
      document.querySelector('#weather-content').innerHTML=`<div class="weather-stats"><p>${Math.round(w.temp)} °C</p><p>${Math.round(w.humidity)}% humidity</p><p>Wind from ${direction(w.bearing)} · ${Math.round(w.bearing)}° · ${Math.round(w.wind)} km/h</p></div><p class="weather-updated hint">${entry.stale?'Offline / fetch failed — stale cached forecast. Not used for carry adjustment. ':entry.cached?'Cached forecast. ':''}${esc(day)} · ${esc(w.hour)} UAE hourly forecast · fetched ${esc(new Date(entry.updated).toLocaleString('en-GB',{timeZone:'Asia/Dubai'}))} UAE${w.min!==null&&w.max!==null?' · Day '+Math.round(w.min)+'–'+Math.round(w.max)+' °C':''}</p>`;
    }catch(e){document.querySelector('#weather-compact').textContent='Weather unavailable · details';document.querySelector('#weather-content').textContent=e.message;}drawAdvice();},e=>{document.querySelector('#weather-compact').textContent='Weather unavailable · details';document.querySelector('#weather-content').innerHTML='<p class="weather-message">'+esc(e.message)+'</p>';drawAdvice();});
  }
  document.querySelector('#refresh-weather').onclick=()=>fetchWeather(true);
  drawCourse();drawBag();fetchWeather();
}

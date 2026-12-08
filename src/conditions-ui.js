import { clubAdvice, createWeatherService, direction, extractWeather, latestOnly, distanceInput, displayDistance, formatDistance, addBagClub, removeBagClub } from './conditions.js';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let service;
const runLatest=latestOnly();
function plannerMarkup(c) {
  const unitName=c.unit==='m'?'metres':'yards';
  return `
    <div class="unit-settings"><label>Distance units<select id="distance-unit" aria-label="Distance units"><option value="yd" ${c.unit==='yd'?'selected':''}>Yards (yd)</option><option value="m" ${c.unit==='m'?'selected':''}>Metres (m)</option></select></label><p>Whole-unit display. Toggling converts the view, not your saved distances. Original precision is retained until you edit a value; limits are rounded to the selected unit.</p></div>
    <p>These are <strong>sample / user-set carries</strong>, not measured for you. Edit names and distances to build your bag (1–14 clubs). Blank carries are excluded from estimates. No official tees, hole lengths, bearings or hazards have been verified. Use carry, not total distance.</p>
    <div class="planner-settings"><label>Tee label (user-set)<input id="tee-label" maxlength="40" value="${esc(c.tee)}" /></label><label>Wind relative to this tee shot<select id="relative-wind"><option value="unknown">Unknown — no adjustment</option><option value="head">I confirm headwind</option><option value="tail">I confirm tailwind</option><option value="cross">I confirm crosswind</option></select></label></div>
    <p class="small-note">Wind confirmation is for the <strong>current hole only</strong> and resets when you switch holes. Cardinal direction alone never implies headwind.</p>
    <div class="bag-heading"><h3>Your bag</h3><span id="bag-count" role="status">${c.clubs.length} / 14 clubs</span></div>
    <div class="carry-profile">${c.clubs.map((club,i)=>`<div class="bag-club"><label>Club ${i+1} name<input type="text" data-club-name="${i}" maxlength="24" value="${esc(club.name)}" aria-label="Club ${i+1} name" /></label><div class="bag-carry"><label>Carry · ${c.unit}<input type="text" inputmode="numeric" data-carry="${i}" value="${displayDistance(club.carry,c.unit)??''}" placeholder="—" aria-label="${esc(club.name)} carry in ${unitName}" /></label><button data-remove-club="${i}" aria-label="Remove club ${i+1}" ${c.clubs.length===1?'disabled':''}>Remove</button></div></div>`).join('')}</div>
    <button id="add-club" class="bag-add" ${c.clubs.length===14?'disabled':''}>＋ Add club</button>
    <div class="planning-table"><div class="planning-row planning-labels"><span>HOLE</span><span>HOLE · ${c.unit}</span><span>LANDING · ${c.unit} <small>optional</small></span><span>TEE ESTIMATE</span></div>${c.lengths.map((length,i)=>`<div class="planning-row"><strong>${i+1}</strong><input type="text" inputmode="numeric" data-length="${i}" value="${displayDistance(length,c.unit)??''}" placeholder="—" aria-label="Hole ${i+1} length in ${unitName}" /><input type="text" inputmode="numeric" data-target="${i}" value="${displayDistance(c.targets[i],c.unit)??''}" placeholder="—" aria-label="Hole ${i+1} landing target in ${unitName}" /><span id="plan-${i}"></span></div>`).join('')}</div>
    <p id="planner-error" role="alert" class="error"></p>
    <p class="small-note">Par 3: closest carry to hole length; landing target is ignored. Par 4–6: longest carry within your landing target, or a full tee shot if no target is set. Avoid hazards using your club card and judgment. Wind allowance is a rough planning aid (0.3% per km/h, capped at 15%), not flight physics. Temperature and humidity are display-only.</p>`;
}
export function mountConditions(round,storage,persist) {
  service??=createWeatherService({storage});
  const c=round.conditions;
  let currentWeather=null;
  const host=document.querySelector('#conditions-host');
  host.innerHTML=`
    <section class="conditions" aria-labelledby="conditions-title">
      <div class="conditions-heading"><div><p class="eyebrow">BEFORE THE FIRST TEE</p><h2 id="conditions-title">A feel for the day.</h2></div><button id="refresh-weather" class="text-button">Refresh weather</button></div>
      <div class="weather-selectors"><label>Round day<input id="round-day" type="date" value="${esc(c.day)}" required /></label><label>Tee time · UAE<input id="tee-time" type="time" value="${esc(c.time)}" required /></label><span>Yas Island area · 24.50° N, 54.60° E<br>Approximate area point, not a club station.</span></div>
      <div id="weather-content" aria-live="polite"></div>
      <p class="weather-source">Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">source &amp; methodology</a>. Only area coordinates and the chosen day leave this device. No GPS, names, scores or carry profile.</p>
      <details class="planner" id="tee-planner"><summary>Tee planner <span>Set your tee, units &amp; bag <b>＋</b></span></summary><div class="planner-body" id="planner-editor"></div></details>
    </section>`;
  const drawAdvice=()=>{
    for(let i=0;i<9;i++){
      const advice=clubAdvice({par:round.pars[i],length:c.lengths[i],target:c.targets[i],clubs:c.clubs,unit:c.unit,
        wind:i===round.hole?c.wind:'unknown',windKmh:currentWeather?.stale?null:currentWeather?.wind});
      const distance=formatDistance(advice.adjusted,c.unit);
      document.querySelector('#plan-'+i).textContent=advice.club?advice.club+' · ~'+distance:c.lengths[i]===null?'Add length':'Add carry';
      if(i===round.hole)document.querySelector('#tee-advice').innerHTML=`<span class="eyebrow">TEE ESTIMATE · ${esc(c.tee||'User-set tee')}</span><strong>${advice.club?esc(advice.club)+' <small>~'+distance+' carry</small>':'Choose your tee club'}</strong><p>${esc(advice.reason)}</p><a href="#tee-planner" id="open-planner">Edit tee planner →</a><p class="advice-caution">Sample / user-set carries. Estimate only; check hazards and conditions.</p>`;
    }
    document.querySelector('#open-planner').onclick=()=>{document.querySelector('#tee-planner').open=true;};
  };
  const drawEditor=()=>{
    document.querySelector('#planner-editor').innerHTML=plannerMarkup(c);
    document.querySelector('#relative-wind').value=c.wind;
    const ready=()=>{
      if(!host.querySelector('[aria-invalid="true"]'))return true;
      document.querySelector('#planner-error').textContent='Fix the highlighted field before changing units or bag size.';
      return false;
    };
    document.querySelector('#distance-unit').onchange=e=>{
      if(!ready()){e.target.value=c.unit;return;}
      c.unit=e.target.value;persist();drawEditor();document.querySelector('#distance-unit').focus();
    };
    document.querySelector('#add-club').onclick=()=>{
      if(!ready())return;
      c.clubs=addBagClub(c.clubs);persist();drawEditor();
      document.querySelector('[data-club-name="'+(c.clubs.length-1)+'"]').focus();
    };
    host.querySelectorAll('[data-remove-club]').forEach(button=>button.onclick=()=>{
      if(!ready())return;
      c.clubs=removeBagClub(c.clubs,Number(button.dataset.removeClub));persist();drawEditor();document.querySelector('#add-club').focus();
    });
    host.querySelectorAll('[data-club-name]').forEach(input=>input.oninput=()=>{
      const i=Number(input.dataset.clubName),name=input.value.trim();
      if(!name){input.setAttribute('aria-invalid','true');document.querySelector('#planner-error').textContent='Give each club a name (1–24 characters).';return;}
      c.clubs[i].name=name;input.removeAttribute('aria-invalid');document.querySelector('#planner-error').textContent='';
      document.querySelector('[data-carry="'+i+'"]').setAttribute('aria-label',name+' carry in '+(c.unit==='m'?'metres':'yards'));
      persist();drawAdvice();
    });
    document.querySelector('#tee-label').oninput=e=>{c.tee=e.target.value;persist();drawAdvice();};
    document.querySelector('#relative-wind').onchange=e=>{c.wind=e.target.value;persist();drawAdvice();};
    for(const attr of ['carry','length','target'])host.querySelectorAll('[data-'+attr+']').forEach(input=>input.oninput=()=>{
      try {
        const n=distanceInput(input.value,attr==='carry'?400:800,attr==='carry'?20:30,c.unit);
        const i=Number(input.dataset[attr]);
        if(attr==='carry')c.clubs[i].carry=n;
        else c[attr==='length'?'lengths':'targets'][i]=n;
        input.removeAttribute('aria-invalid');document.querySelector('#planner-error').textContent='';
        persist();drawAdvice();
      }catch(error){input.setAttribute('aria-invalid','true');document.querySelector('#planner-error').textContent=error.message;}
    });
    drawAdvice();
  };
  const fetchWeather=(force=false)=>{
    currentWeather=null;drawAdvice();
    document.querySelector('#weather-content').innerHTML='<p class="weather-message" role="status">Loading forecast… Scorekeeping is ready.</p>';
    const day=c.day,time=c.time;
    runLatest(()=>service.get(day,force),entry=>{
      try{
        const weather=extractWeather(entry.data,day,time);currentWeather={...weather,stale:!!entry.stale};
        document.querySelector('#weather-content').innerHTML=`
          <div class="weather-stats"><div><span>TEMPERATURE</span><strong>${Math.round(weather.temp)}<small> °C</small></strong><p>${weather.min!==null&&weather.max!==null?'Day '+Math.round(weather.min)+'–'+Math.round(weather.max)+' °C':'At tee time'}</p></div><div><span>HUMIDITY</span><strong>${Math.round(weather.humidity)}<small> %</small></strong><p>Relative humidity</p></div><div><span>WIND</span><strong>${Math.round(weather.wind)}<small> km/h</small></strong><p>From ${direction(weather.bearing)} · ${Math.round(weather.bearing)}°</p></div></div>
          <p class="weather-updated ${entry.stale?'stale':''}">${entry.stale?'Offline / fetch failed — stale cached forecast. Not used for carry adjustment. ':entry.cached?'Cached forecast. ':''}${esc(day)} · ${esc(weather.hour)} UAE hourly forecast · fetched ${esc(new Date(entry.updated).toLocaleString('en-GB',{timeZone:'Asia/Dubai'}))} UAE</p>`;
      }catch(error){document.querySelector('#weather-content').innerHTML='<p class="weather-message">'+esc(error.message)+'</p>';}
      drawAdvice();
    },error=>{document.querySelector('#weather-content').innerHTML='<p class="weather-message">'+esc(error.message)+'</p>';drawAdvice();});
  };
  for(const id of ['round-day','tee-time'])document.querySelector('#'+id).onchange=e=>{
    if(!e.target.value||!e.target.checkValidity())return;
    c.day=document.querySelector('#round-day').value;c.time=document.querySelector('#tee-time').value;
    round.date=new Date(c.day+'T'+c.time+':00+04:00').toISOString();
    document.querySelector('.hero-meta span:last-child').textContent=new Date(round.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Dubai'});
    persist();fetchWeather();
  };
  document.querySelector('#refresh-weather').onclick=()=>fetchWeather(true);
  drawEditor();fetchWeather();
}

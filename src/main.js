import './style.css';
import { parLabel } from './course.js';
import { newRound, startNewRound, loadRound, saveRound, setScore, addTeam, totals, relativeLabel, summary } from './logic.js';
import { mountConditions } from './conditions-ui.js';

const app=document.querySelector('#app');
let storage;
try { storage=window.localStorage; } catch { storage={getItem(){throw Error();},setItem(){throw Error();}}; }
const loaded=loadRound(storage);
let round=loaded.round, notice=loaded.notice, saved=true;
const screens=['scorecard','course','bag'];
let screen=screens.includes(location.hash.slice(1))?location.hash.slice(1):'scorecard';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={scorecard:'M4 4h16v16H4zM4 10h16M10 4v16',course:'M7 21V3l12 5-12 5M3 21h10',bag:'M7 8h10l2 13H5L7 8Zm3 0V3m4 5V2m-5 0h3m0-1h4'};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="${paths[name]}" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
function persist(){saved=saveRound(storage,round);const el=document.querySelector('#save-status');if(el)el.textContent=saved?'Saved on this device':'Storage unavailable. Changes will not survive a refresh.';}
export function ready(){
  const invalid=document.querySelector('[aria-invalid="true"]');
  if(!invalid){document.querySelector('#draft-error').textContent='';return true;}
  document.querySelector('#draft-error').textContent='Correct the highlighted field before leaving or changing this card. Your last valid value is still saved.';
  invalid.focus();return false;
}
function showScreen(next,focus=false){
  screen=next;
  document.querySelectorAll('[data-screen]').forEach(p=>{p.hidden=p.dataset.screen!==screen;});
  document.querySelectorAll('.bottom-nav a').forEach(a=>{if(a.hash==='#'+screen)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  document.title=({scorecard:'Scorecard',course:'Course setup',bag:'Bag setup'}[screen])+' · Yas Acres';
  if(focus){document.querySelector('#'+screen+'-title').focus();window.scrollTo(0,0);}
}
window.addEventListener('hashchange',()=>{
  const next=screens.includes(location.hash.slice(1))?location.hash.slice(1):'scorecard';
  if(!ready()){history.replaceState(null,'','#'+screen);return;}
  showScreen(next,true);
});
function navigate(event){const link=event.target.closest('a[href^="#"]');if(link&&screens.includes(link.hash.slice(1))&&!ready())event.preventDefault();}
app.addEventListener('click',navigate);
function render(){
  const team=round.teams[round.activeTeam], total=totals(team.scores,round.pars), score=team.scores[round.hole];
  const date=new Date(round.date).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Asia/Dubai'});
  app.innerHTML=`
  <header class="topbar"><a class="brand" href="#scorecard">${icon('course')}<span>Yas Acres<small>Scramble scorecard</small></span></a><span id="header-date">${esc(date)} · ${esc(round.conditions.time)} UAE</span></header>
  <main><p id="draft-error" class="error global-error" role="alert"></p>${notice?`<p class="notice" role="status">${esc(notice)}</p>`:''}
  <section data-screen="scorecard" aria-labelledby="scorecard-title">
    <div class="page-heading"><h1 id="scorecard-title" tabindex="-1">Scorecard</h1><button id="share" class="subtle">Share round</button></div>
    <div class="team-strip"><div class="team-tabs" role="group" aria-label="Choose team">${round.teams.map((t,i)=>`<button data-team="${i}" aria-pressed="${i===round.activeTeam}">${esc(t.name)}</button>`).join('')}</div><button id="add-team" class="subtle" ${round.teams.length===4?'disabled':''}>Add team</button></div>
    <div class="stats" aria-label="Team totals"><div><span>Strokes</span><strong id="total-strokes">${total.played?total.strokes:'—'}</strong></div><div><span>To par *</span><strong id="to-par">${relativeLabel(total.relative)}</strong></div><div><span>Played</span><strong id="progress">${total.played}<small> / 9</small></strong></div></div>
    <p class="course-warning hint"><a href="#course">${esc(parLabel(round))} · course sources</a></p>
    <div class="score-layout"><div><section class="entry-card" aria-label="Enter team score"><div class="hole-title"><h2>Hole <span id="current-hole">${round.hole+1}</span><small> / 9</small></h2><span id="current-par">Par ${round.pars[round.hole]} *</span></div><p id="team-question">One shared score for ${esc(team.name)}</p><div class="stepper"><button id="minus" aria-label="Decrease strokes" ${score===1?'disabled':''}>−</button><input id="score" type="text" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Team strokes for hole ${round.hole+1}" aria-describedby="score-help score-error" value="${score??''}" placeholder="—" /><button id="plus" aria-label="Increase strokes" ${score===30?'disabled':''}>+</button></div><p id="score-error" class="error" role="alert"></p><div class="score-help" id="score-help"><span>${score===null?'Not played yet':'Team strokes · saved'}</span><button id="clear-score" class="subtle" ${score===null?'disabled':''}>Clear</button></div><div class="hole-nav"><button id="prev-hole" ${round.hole===0?'disabled':''}>Previous</button><button id="next-hole" class="primary" ${round.hole===8?'disabled':''}>Next hole</button></div></section><div id="tee-advice" aria-live="polite"></div></div>
    <div class="secondary"><div id="weather-host"></div><section class="card-panel" aria-labelledby="card-title"><h2 id="card-title">Nine-hole card</h2><p class="hint">Tap a hole to edit. Swipe the card to see all nine.</p><div class="score-table-wrap" tabindex="0" role="region" aria-label="Nine-hole score table"><table><thead><tr><th scope="col">Hole</th>${round.pars.map((_,i)=>`<th scope="col"><button data-hole="${i}" class="${round.hole===i?'selected':''}" aria-label="Edit hole ${i+1}" ${round.hole===i?'aria-current="true"':''}>${i+1}</button></th>`).join('')}</tr></thead><tbody><tr class="par-row"><th scope="row">Par *</th>${round.pars.map(p=>`<td>${p}</td>`).join('')}</tr><tr class="stroke-row"><th scope="row">Score</th>${team.scores.map((s,i)=>`<td><button data-hole="${i}" class="${round.hole===i?'selected':''}" aria-label="Hole ${i+1}, ${s===null?'not played':s+' strokes'}">${s??'—'}</button></td>`).join('')}</tr></tbody></table></div><p class="hint">* <span id="par-provenance">${esc(parLabel(round))}</span>. To-par counts played holes only. <a href="#course">Check course setup</a></p></section></div></div>
    <details class="team-details"><summary>Team details</summary><div class="form-grid"><label>Team name<input id="team-name" maxlength="32" value="${esc(team.name)}" /></label><label>Players (optional)<input id="players" maxlength="120" value="${esc(team.players)}" placeholder="Playing partners" /></label></div><p class="hint">One shared score per hole, not individual scores. Up to four teams.</p></details>
    <div class="round-bottom"><button id="reset" class="subtle">Start a new round</button></div>
  </section>
  <section data-screen="course" aria-labelledby="course-title"><div class="page-heading"><h1 id="course-title" tabindex="-1">Course setup</h1></div><p class="notice">Independent card. Published Hole19 pars and Black tee lengths autofill; no nine-hole manual setup needed. Wind uses approximate mapped initial hole lines, not surveyed Black tee positions. Other tee lengths are not verified. Applies to every team.</p><div id="course-host"></div></section>
  <section data-screen="bag" aria-labelledby="bag-title"><div class="page-heading"><h1 id="bag-title" tabindex="-1">Bag setup</h1></div><div id="bag-host"></div></section>
  <p id="save-status" class="save-status" role="status">${saved?'Saved on this device':'Storage unavailable. Changes will not survive a refresh.'}</p><footer>Independent & unofficial. Names, scores and bag stay in this browser unless you share. Internet needed to load the app and fetch weather.</footer></main>
  <nav class="bottom-nav" aria-label="Main navigation">${[['scorecard','Scorecard'],['course','Course setup'],['bag','Bag setup']].map(([id,label])=>`<a href="#${id}">${icon(id)}<span>${label}</span></a>`).join('')}</nav>
  <dialog id="reset-dialog" aria-labelledby="reset-title"><h2 id="reset-title">Start a fresh round?</h2><p>Clear all teams and scores and return to hole 1, today at 08:00 UAE. Keep your pars, tee, hole lengths, landing targets, bag and units. Optional wind override resets to unknown. This cannot be undone.</p><div class="dialog-actions"><button id="cancel-reset">Keep playing</button><button class="primary" id="confirm-reset">Start new round</button></div></dialog>
  <dialog id="share-dialog" aria-labelledby="share-title"><h2 id="share-title">Share your round</h2><p id="copy-status" role="status">Copy this summary or select the text to share it yourself.</p><textarea id="share-text" readonly aria-label="Round summary"></textarea><div class="dialog-actions"><button id="close-share">Close</button><button class="primary" id="copy-summary">Copy summary</button></div></dialog>`;
  bind();mountConditions(round,storage,persist,()=>{refreshScoreState();},ready);showScreen(screen);
}
function update(action,focus){if(!ready())return;action();persist();render();if(focus)document.querySelector(focus)?.focus();}
function enterScore(raw,focus){
  try{const next=setScore(round,round.activeTeam,round.hole,raw);document.querySelector('#score').removeAttribute('aria-invalid');document.querySelector('#score-error').textContent='';update(()=>{round=next;},focus);}
  catch(e){document.querySelector('#score-error').textContent=e.message;document.querySelector('#score').setAttribute('aria-invalid','true');}
}
function bind(){
  document.querySelectorAll('[data-team]').forEach(b=>b.onclick=()=>update(()=>{round.activeTeam=Number(b.dataset.team);},'[data-team="'+b.dataset.team+'"]'));
  document.querySelectorAll('[data-hole]').forEach(b=>b.onclick=()=>update(()=>{if(round.hole!==Number(b.dataset.hole))round.conditions.wind='unknown';round.hole=Number(b.dataset.hole);},'#score'));
  document.querySelector('#team-name').oninput=e=>{round.teams[round.activeTeam].name=e.target.value.trim()||'Team '+(round.activeTeam+1);document.querySelector('[data-team="'+round.activeTeam+'"]').textContent=round.teams[round.activeTeam].name;document.querySelector('#team-question').textContent='One shared score for '+round.teams[round.activeTeam].name;persist();};
  document.querySelector('#players').oninput=e=>{round.teams[round.activeTeam].players=e.target.value.trim();persist();};
  document.querySelector('#add-team').onclick=()=>update(()=>{round=addTeam(round);},'#score');
  const input=document.querySelector('#score');
  input.oninput=()=>{try{const next=setScore(round,round.activeTeam,round.hole,input.value);round.teams[round.activeTeam].scores=next.teams[round.activeTeam].scores;input.removeAttribute('aria-invalid');document.querySelector('#score-error').textContent='';document.querySelector('#draft-error').textContent='';persist();refreshScoreState();}catch(e){input.setAttribute('aria-invalid','true');document.querySelector('#score-error').textContent=e.message;}};
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();enterScore(input.value,'#score');}};
  document.querySelector('#minus').onclick=()=>enterScore(Math.max(1,(round.teams[round.activeTeam].scores[round.hole]??round.pars[round.hole])-1),'#minus');
  document.querySelector('#plus').onclick=()=>enterScore(Math.min(30,(round.teams[round.activeTeam].scores[round.hole]??round.pars[round.hole]-1)+1),'#plus');
  document.querySelector('#clear-score').onclick=()=>enterScore('','#score');
  document.querySelector('#prev-hole').onclick=()=>update(()=>{round.conditions.wind='unknown';round.hole=Math.max(0,round.hole-1);},'#score');
  document.querySelector('#next-hole').onclick=()=>update(()=>{round.conditions.wind='unknown';round.hole=Math.min(8,round.hole+1);},'#score');
  document.querySelector('#reset').onclick=()=>{if(ready())document.querySelector('#reset-dialog').showModal();};
  document.querySelector('#cancel-reset').onclick=()=>document.querySelector('#reset-dialog').close();
  document.querySelector('#confirm-reset').onclick=()=>{notice='';update(()=>{round=startNewRound(round);},'#reset');};
  document.querySelector('#share').onclick=()=>{if(ready())shareRound();};
  document.querySelector('#close-share').onclick=()=>document.querySelector('#share-dialog').close();
  document.querySelector('#copy-summary').onclick=copySummary;
  document.querySelectorAll('dialog').forEach(dialog=>dialog.onkeydown=e=>{
    if(e.key!=='Tab')return;
    const controls=[...dialog.querySelectorAll('button:not(:disabled),textarea')];
    const first=controls[0],last=controls.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
}
function refreshScoreState(){
  const team=round.teams[round.activeTeam],score=team.scores[round.hole],total=totals(team.scores,round.pars);
  document.querySelector('#total-strokes').textContent=total.played?total.strokes:'—';document.querySelector('#to-par').textContent=relativeLabel(total.relative);document.querySelector('#progress').innerHTML=total.played+'<small> / 9</small>';
  document.querySelector('#current-par').textContent='Par '+round.pars[round.hole]+' *';
  document.querySelector('.course-warning a').textContent=parLabel(round)+' · course sources';
  document.querySelector('#par-provenance').textContent=parLabel(round);
  document.querySelectorAll('.par-row td').forEach((td,i)=>{td.textContent=round.pars[i];});
  const cell=document.querySelector('.stroke-row [data-hole="'+round.hole+'"]');cell.textContent=score??'—';cell.setAttribute('aria-label','Hole '+(round.hole+1)+', '+(score===null?'not played':score+' strokes'));
  document.querySelector('#minus').disabled=score===1;document.querySelector('#plus').disabled=score===30;document.querySelector('#clear-score').disabled=score===null;document.querySelector('#score-help>span').textContent=score===null?'Not played yet':'Team strokes · saved';
}
async function shareRound(){const text=summary(round);if(navigator.share){try{await navigator.share({title:'Yas Acres · Scramble round',text});return;}catch(e){if(e.name==='AbortError')return;}}document.querySelector('#share-text').value=text;document.querySelector('#share-dialog').showModal();}
async function copySummary(){const field=document.querySelector('#share-text');try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(field.value);document.querySelector('#copy-status').textContent='Copied. Paste your round wherever you like.';}catch{field.focus();field.select();document.querySelector('#copy-status').textContent='Automatic copy unavailable. The summary is selected; use your device’s Copy command.';}}
render();

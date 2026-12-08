import './style.css';
import './conditions.css';
import { newRound, loadRound, saveRound, setScore, addTeam, totals, relativeLabel, summary } from './logic.js';

import { mountConditions } from './conditions-ui.js';

const app = document.querySelector('#app');
// Accessing localStorage itself can throw when device storage is blocked.
let storage;
try { storage = window.localStorage; } catch { storage = { getItem() { throw new Error(); }, setItem() { throw new Error(); } }; }
const loaded = loadRound(storage);
let round = loaded.round;
let notice = loaded.notice;
let saved = true;
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const flag = '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M18 36V8l20 8-20 8M9 39c0-5 26-5 26 0s-26 5-26 0Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';

function persist() { saved = saveRound(storage, round); }
function render() {
  const team = round.teams[round.activeTeam];
  const total = totals(team.scores, round.pars);
  const score = team.scores[round.hole];
  app.innerHTML = `
    <header class="topbar"><a class="brand" href="./" aria-label="Yas Acres scorecard home"><span class="brand-mark">${flag}</span><span>YAS ACRES<small>THE SCRAMBLE CARD</small></span></a><span class="local-label"><i></i> Scores on this device</span></header>
    <main>
      <section class="hero" aria-labelledby="page-title">
        <div class="hero-copy"><p class="eyebrow">NINE HOLES. ONE TEAM.</p><h1 id="page-title">Good company.<br><em>Great round.</em></h1><p class="hero-description">Play the best ball. Count every stroke.<br>Your nine-hole scramble, beautifully simple.</p><div class="hero-meta"><span>9 HOLES</span><span>TEAM SCRAMBLE</span><span>${esc(new Date(round.date).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric', timeZone:'Asia/Dubai' }))}</span></div></div>
        <div class="course-art" aria-hidden="true"><svg viewBox="0 0 480 340"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M450-30C270 40 410 135 230 130S-40 240 120 380"/><path d="M470-10C285 50 440 150 245 148S-20 245 140 390"/><path d="M490 10C305 65 460 169 260 166S0 255 160 400"/><path d="M510 30C325 80 480 188 275 184S20 265 180 410"/><path d="M530 50C345 95 500 207 290 202S40 275 200 420"/><path d="M550 70C365 110 520 226 305 220S60 285 220 430"/><path d="M430-50C250 20 390 116 215 112S-60 230 100 370"/></g><path d="M295 53c68-4 108 69 60 113-30 27-43 37-57 86-17 63-103 40-100-12 3-46 56-46 42-91-12-43 3-93 55-96Z" fill="#396353" stroke="#79927b"/><path d="M291 177v-74l39 14-39 16" fill="#dfc58c" stroke="#dfc58c" stroke-width="2"/><ellipse cx="290" cy="180" rx="13" ry="4" fill="#153d32"/><circle cx="264" cy="222" r="5" fill="#f7f3e8"/></svg><span>A LITTLE LESS SCREEN.<br>A LITTLE MORE GREEN.</span></div>
      </section>

      ${notice ? `<div class="notice" role="status">${esc(notice)}</div>` : ''}
      <details class="setup" id="setup"><summary><span class="setup-badge">SETUP</span><span>Check your pars before teeing off<small>Provisional par 4s · not the official club card</small></span><span class="setup-link">Edit setup <b>＋</b></span></summary>
        <div class="setup-body"><div><h2>Make it your round</h2><p>No official hole-by-hole pars could be verified. All nine start at 4 as placeholders. Set them from your club scorecard; changes apply to every team.</p><div class="par-edit">${round.pars.map((p,i) => `<label>Hole ${i+1}<select aria-label="Par for hole ${i+1}" data-par="${i}">${[3,4,5,6].map(n=>`<option ${p===n?'selected':''}>${n}</option>`).join('')}</select></label>`).join('')}</div></div>
        <div class="team-setup"><h2>Team details</h2><label>Team name<input id="team-name" maxlength="32" value="${esc(team.name)}" /></label><label>Players <span>(optional)</span><input id="players" maxlength="120" placeholder="Add your playing partners" value="${esc(team.players)}" /></label><p>One shared score per hole, not individual scores. Up to four teams, kept separately.</p></div></div>
      </details>

      <div id="conditions-host"></div>
      <section class="round-section" aria-label="Current round">
        <div class="section-heading"><div><p class="eyebrow">YOUR ROUND</p><h2>Every shot, together.</h2></div><button class="text-button" id="share">${shareIcon()} Share round</button></div>
        <div class="team-strip"><div class="team-tabs" role="group" aria-label="Choose team">${round.teams.map((t,i)=>`<button data-team="${i}" class="team-tab ${i===round.activeTeam?'active':''}" aria-pressed="${i===round.activeTeam}">${esc(t.name)}</button>`).join('')}</div><button class="add-team" id="add-team" ${round.teams.length===4?'disabled':''}>＋ Add team</button></div>
        <div class="stats" aria-label="Team totals"><div><span class="stat-label">TEAM STROKES</span><strong id="total-strokes">${total.played?total.strokes:'—'}</strong><small>Gross score</small></div><div><span class="stat-label">TO PAR <sup>*</sup></span><strong id="to-par">${relativeLabel(total.relative)}</strong><small>Played holes only</small></div><div><span class="stat-label">ROUND PROGRESS</span><strong id="progress">${total.played}<span> / 9</span></strong><small>${total.played===9?'Round complete':total.played===0?'Ready when you are':(9-total.played)+' holes to go'}</small><div class="progress-track"><i style="width:${total.played/9*100}%"></i></div></div></div>
        <div class="score-layout"><section class="entry-card" aria-label="Enter team score"><div class="entry-heading"><span class="eyebrow">ON THE CARD</span><span class="par-pill">PAR ${round.pars[round.hole]} *</span></div><h2>Hole <span id="current-hole">${round.hole+1}</span><span class="hole-count"> / 9</span></h2><p>How many strokes for ${esc(team.name)}?</p><div class="stepper"><button id="minus" aria-label="Decrease strokes" ${score===1?'disabled':''}>−</button><input id="score" type="text" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Team strokes for hole ${round.hole+1}" aria-describedby="score-help score-error" value="${score??''}" placeholder="—" /><button id="plus" aria-label="Increase strokes" ${score===30?'disabled':''}>＋</button></div><p id="score-error" class="error" role="alert"></p><div class="score-help" id="score-help"><span>${score===null?'Not played yet':'Team strokes · saved on this device'}</span><button id="clear-score" class="text-button" ${score===null?'disabled':''}>Clear</button></div><div class="hole-nav"><button id="prev-hole" ${round.hole===0?'disabled':''}>← Previous</button><button id="next-hole" ${round.hole===8?'disabled':''}>Next hole →</button></div><div id="tee-advice" aria-live="polite"></div></section>
        <section class="card-panel" aria-labelledby="card-title"><div class="card-heading"><h2 id="card-title">The scorecard</h2><span>Tap a hole to edit</span></div><div class="score-table-wrap"><table><thead><tr><th scope="col">HOLE</th>${round.pars.map((_,i)=>`<th scope="col"><button data-hole="${i}" class="hole-cell ${round.hole===i?'selected':''}" aria-label="Edit hole ${i+1}" ${round.hole===i?'aria-current="true"':''}>${i+1}</button></th>`).join('')}</tr></thead><tbody><tr class="par-row"><th scope="row">PAR *</th>${round.pars.map(p=>`<td>${p}</td>`).join('')}</tr><tr class="stroke-row"><th scope="row">SCORE</th>${team.scores.map((s,i)=>`<td><button data-hole="${i}" class="score-cell ${round.hole===i?'selected':''} ${s!==null?'played':''}" aria-label="Hole ${i+1}, ${s===null?'not played':s+' strokes'}">${s??'—'}</button></td>`).join('')}</tr></tbody></table></div><div class="card-note"><span class="legend-dot"></span>One score. The whole team.<span class="nine-mark">09</span></div><p class="par-disclaimer">* Provisional / user-set pars. To-par is based only on holes with a score.</p></section></div>
        <div class="round-bottom"><span id="save-status" role="status">${saved?'✓ Changes saved on this device':'⚠ Storage unavailable. Keep this page open; changes will not survive a refresh.'}</span><button id="reset" class="text-button">Start a new round</button></div>
      </section>
      <footer><span>YAS ACRES <b>/</b> THE SCRAMBLE CARD</span><p>Independent & unofficial. No accounts. No tracking.<br>Names and scores stay in this browser unless you choose to share.</p></footer>
    </main>
    <dialog id="reset-dialog"><h2>A fresh scorecard?</h2><p>This clears all teams and scores, resets pars to provisional 4s, and resets your tee setup, club bag and units to the samples. This cannot be undone.</p><div class="dialog-actions"><button id="cancel-reset">Keep playing</button><button class="primary" id="confirm-reset">Start new round</button></div></dialog>
    <dialog id="share-dialog"><h2>Your round, ready to share</h2><p id="copy-status" role="status">Copy this summary or select the text to share it yourself.</p><textarea id="share-text" readonly aria-label="Round summary"></textarea><div class="dialog-actions"><button id="close-share">Close</button><button class="primary" id="copy-summary">Copy summary</button></div></dialog>`;
  bind();
  mountConditions(round, storage, persist);
}
function shareIcon() { return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
function update(action) {
  const setupOpen = document.querySelector('#setup').open;
  action(); persist(); render(); document.querySelector('#setup').open = setupOpen;
}
function enterScore(raw, restoreFocus = false) {
  try {
    const next = setScore(round, round.activeTeam, round.hole, raw);
    update(() => { round = next; });
    if (restoreFocus) document.querySelector('#score').focus();
    return true;
  } catch (error) {
    document.querySelector('#score-error').textContent = error.message;
    document.querySelector('#score').setAttribute('aria-invalid', 'true');
    return false;
  }
}
function bind() {
  document.querySelectorAll('[data-team]').forEach(b=>b.onclick=()=>update(()=>{round.activeTeam=Number(b.dataset.team);}));
  document.querySelectorAll('[data-hole]').forEach(b=>b.onclick=()=>update(()=>{if(round.hole!==Number(b.dataset.hole))round.conditions.wind='unknown';round.hole=Number(b.dataset.hole);}));
  document.querySelectorAll('[data-par]').forEach(b=>b.onchange=()=>update(()=>{round.pars[Number(b.dataset.par)]=Number(b.value);}));
  document.querySelector('#team-name').oninput=e=>{
    round.teams[round.activeTeam].name=e.target.value.trim()||'Team '+(round.activeTeam+1);
    document.querySelector('[data-team="'+round.activeTeam+'"]').textContent=round.teams[round.activeTeam].name;
    document.querySelector('.entry-card>p').textContent='How many strokes for '+round.teams[round.activeTeam].name+'?';
    persist();
  };
  document.querySelector('#players').oninput=e=>{round.teams[round.activeTeam].players=e.target.value.trim();persist();};
  document.querySelector('#add-team').onclick=()=>update(()=>{round=addTeam(round);});
  const input = document.querySelector('#score');
  // Commit valid numeric input immediately so a refresh never loses a finished entry.
  input.oninput=()=>{
    try {
      const next = setScore(round,round.activeTeam,round.hole,input.value);
      round.teams[round.activeTeam].scores = next.teams[round.activeTeam].scores;
      persist();
      input.removeAttribute('aria-invalid');
      document.querySelector('#score-error').textContent='';
      refreshScoreState();
    } catch (error) {
      input.setAttribute('aria-invalid','true');
      document.querySelector('#score-error').textContent=error.message;
    }
  };
  input.onkeydown=e=>{ if(e.key==='Enter'){e.preventDefault();enterScore(input.value,true);} };
  document.querySelector('#minus').onclick=()=>enterScore(Math.max(1,(round.teams[round.activeTeam].scores[round.hole]??round.pars[round.hole])-1));
  document.querySelector('#plus').onclick=()=>enterScore(Math.min(30,(round.teams[round.activeTeam].scores[round.hole]??round.pars[round.hole]-1)+1));
  document.querySelector('#clear-score').onclick=()=>enterScore('');
  document.querySelector('#prev-hole').onclick=()=>update(()=>{round.conditions.wind='unknown';round.hole=Math.max(0,round.hole-1);});
  document.querySelector('#next-hole').onclick=()=>update(()=>{round.conditions.wind='unknown';round.hole=Math.min(8,round.hole+1);});
  document.querySelector('#reset').onclick=()=>document.querySelector('#reset-dialog').showModal();
  document.querySelector('#cancel-reset').onclick=()=>document.querySelector('#reset-dialog').close();
  document.querySelector('#confirm-reset').onclick=()=>{notice='';update(()=>{round=newRound();});document.querySelector('#reset').focus();};
  document.querySelector('#share').onclick=shareRound;
  document.querySelector('#close-share').onclick=()=>document.querySelector('#share-dialog').close();
  document.querySelector('#copy-summary').onclick=copySummary;
}
function refreshScoreState() {
  const team=round.teams[round.activeTeam];
  const score=team.scores[round.hole];
  const total=totals(team.scores,round.pars);
  document.querySelector('#total-strokes').textContent=total.played?total.strokes:'—';
  document.querySelector('#to-par').textContent=relativeLabel(total.relative);
  document.querySelector('#progress').innerHTML=total.played+'<span> / 9</span>';
  document.querySelector('.stats>div:last-child small').textContent=total.played===9?'Round complete':total.played===0?'Ready when you are':(9-total.played)+' holes to go';
  document.querySelector('.progress-track i').style.width=total.played/9*100+'%';
  const cell=document.querySelector('.stroke-row [data-hole="'+round.hole+'"]');
  cell.textContent=score??'—'; cell.classList.toggle('played',score!==null);
  cell.setAttribute('aria-label','Hole '+(round.hole+1)+', '+(score===null?'not played':score+' strokes'));
  document.querySelector('#minus').disabled=score===1;
  document.querySelector('#plus').disabled=score===30;
  document.querySelector('#clear-score').disabled=score===null;
  document.querySelector('#score-help>span').textContent=score===null?'Not played yet':'Team strokes · saved on this device';
  document.querySelector('#save-status').textContent=saved?'✓ Changes saved on this device':'⚠ Storage unavailable. Keep this page open; changes will not survive a refresh.';
}
async function shareRound() {
  const text = summary(round);
  if (navigator.share) {
    try { await navigator.share({ title:'Yas Acres · Scramble round', text }); return; }
    catch (error) { if (error.name==='AbortError') return; }
  }
  document.querySelector('#share-text').value=text;
  document.querySelector('#share-dialog').showModal();
}
async function copySummary() {
  const field=document.querySelector('#share-text');
  try {
    if (!navigator.clipboard?.writeText) throw new Error();
    await navigator.clipboard.writeText(field.value);
    document.querySelector('#copy-status').textContent='Copied. Paste your round wherever you like.';
  } catch {
    field.focus(); field.select();
    document.querySelector('#copy-status').textContent='Automatic copy is unavailable. The summary is selected; use your device’s Copy command.';
  }
}
render();

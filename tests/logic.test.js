import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRound, startNewRound, parseScore, totals, setScore, addTeam, loadRound, saveRound, validRound, summary, relativeLabel, STORAGE_KEY } from '../src/logic.js';
const memory = (initial=null) => ({ value:initial, getItem(){return this.value;},setItem(key,value){assert.equal(key,STORAGE_KEY);this.value=value;} });
test('exactly nine holes; default one team; blank is unplayed',()=>{
  const r=newRound(); assert.equal(r.pars.length,9);assert.equal(r.teams.length,1);
  assert.deepEqual(totals(r.teams[0].scores,r.pars),{played:0,strokes:0,relative:null});
});
test('partial to-par counts only entered holes, edits and clearing',()=>{
  let r=newRound(); r.pars[0]=4;r.pars[1]=5;r=setScore(r,0,0,'4');r=setScore(r,0,1,'6');
  assert.deepEqual(totals(r.teams[0].scores,r.pars),{played:2,strokes:10,relative:1});
  r=setScore(r,0,1,'3');assert.equal(totals(r.teams[0].scores,r.pars).relative,-2);
  r=setScore(r,0,0,'');assert.deepEqual(totals(r.teams[0].scores,r.pars),{played:1,strokes:3,relative:-2});
});
test('valid whole strokes only; blank is never zero',()=>{
  for(const raw of ['',null])assert.equal(parseScore(raw),null);
  for(const raw of ['0',0,-1,'-2','1.5',1.2,'NaN',NaN,Infinity,' ',false,undefined,{},[],31,'1e1','+4'])assert.throws(()=>parseScore(raw));
  assert.equal(parseScore('30'),30);assert.equal(parseScore('1'),1);
});
test('score updates do not mutate source and invalid holes reject',()=>{
  const r=newRound();const changed=setScore(r,0,8,'5');
  assert.equal(r.teams[0].scores[8],null);assert.equal(changed.teams[0].scores[8],5);
  for(const h of [-1,9,0.5])assert.throws(()=>setScore(r,0,h,4));
});
test('multiple teams remain isolated; maximum four; tied totals equal',()=>{
  let r=addTeam(newRound());r=setScore(r,0,0,5);r=setScore(r,1,8,5);
  assert.equal(r.teams[1].scores[0],null);
  assert.deepEqual(totals(r.teams[0].scores,r.pars),totals(r.teams[1].scores,r.pars));
  r=addTeam(addTeam(addTeam(r)));assert.equal(r.teams.length,4);
});
test('complete card and relative labels',()=>{
  const r=newRound();r.teams[0].scores=Array(9).fill(4);
  assert.deepEqual(totals(r.teams[0].scores,r.pars),{played:9,strokes:36,relative:0});
  assert.equal(relativeLabel(0),'E');assert.equal(relativeLabel(2),'+2');assert.equal(relativeLabel(-1),'−1');
});
test('round persists and refresh restores names, pars, scores and date',()=>{
  const r=addTeam(newRound());r.teams[1].name='Friends';r.teams[1].players='A & B';r.pars[5]=3;r.teams[1].scores[5]=2;
  r.conditions.unit='m';r.conditions.clubs=[{name:'Hybrid',carry:180/0.9144}];
  const store=memory();assert.equal(saveRound(store,r),true);assert.deepEqual(loadRound(store).round,r);
});
test('starting a new round preserves course, bag and units without mutating prior scores',()=>{
  let r=addTeam(newRound());r=setScore(r,1,2,6);r.pars[2]=5;
  r.conditions.tee='Sample tee';r.conditions.unit='m';r.conditions.lengths[2]=410;
  r.conditions.targets[2]=180;r.conditions.clubs=[{name:'Hybrid',carry:170}];r.conditions.wind='head';
  const reset=startNewRound(r);
  assert.deepEqual(reset.pars,r.pars);assert.deepEqual(reset.conditions.clubs,r.conditions.clubs);
  assert.equal(reset.conditions.unit,'m');assert.equal(reset.conditions.tee,'Sample tee');
  assert.deepEqual(reset.conditions.lengths,r.conditions.lengths);assert.deepEqual(reset.conditions.targets,r.conditions.targets);
  assert.equal(reset.conditions.wind,'unknown');assert.equal(reset.conditions.time,'08:00');
  assert.equal(reset.teams.length,1);assert.ok(reset.teams[0].scores.every(n=>n===null));assert.equal(reset.hole,0);
  assert.equal(r.teams[1].scores[2],6);assert.ok(validRound(reset));
  reset.conditions.clubs[0].carry=180;assert.equal(r.conditions.clubs[0].carry,170);
});
test('older unitless saved round retains names, strokes, yards and sample bag',()=>{
  const r=newRound();r.teams[0].name='Sample team';r.teams[0].scores[0]=4;
  r.conditions.lengths[0]=380;delete r.conditions.unit;
  const loaded=loadRound(memory(JSON.stringify(r)));
  assert.equal(loaded.notice,'');assert.equal(loaded.round.conditions.unit,'yd');
  assert.equal(loaded.round.conditions.lengths[0],380);assert.equal(loaded.round.teams[0].scores[0],4);
  assert.equal(loaded.round.teams[0].name,'Sample team');
});
test('invalid JSON, schema, values and inaccessible storage recover safely',()=>{
  const invalid=[null,{},[],{...newRound(),pars:Array(8).fill(4)},{...newRound(),hole:9},{...newRound(),activeTeam:-1},{...newRound(),date:'bad'}];
  const bad=newRound();bad.teams[0].scores[0]=0;invalid.push(bad);
  for(const r of invalid){assert.equal(validRound(r),false);const result=loadRound(memory(JSON.stringify(r)));assert.ok(result.notice);assert.ok(validRound(result.round));}
  assert.ok(loadRound(memory('{broken')).notice);
  const blocked={getItem(){throw Error();},setItem(){throw Error();}};
  assert.ok(loadRound(blocked).notice);assert.equal(saveRound(blocked,newRound()),false);
});
test('default initialization and share labels published and unplayed',()=>{
  let r=addTeam(newRound());r=setScore(r,1,0,3);
  assert.match(summary(r),/1: 3/);assert.match(summary(r),/2: —/);assert.match(summary(r),/Published Hole19 pars/);
  const reset=newRound();assert.equal(reset.teams.length,1);assert.ok(reset.teams[0].scores.every(x=>x===null));
  assert.deepEqual(reset.pars,[5,4,3,4,4,3,4,4,5]);assert.equal(reset.activeTeam,0);assert.equal(reset.hole,0);
});

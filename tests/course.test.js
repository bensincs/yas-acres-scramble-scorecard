import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSE, publishedLengths, publishedTee, usePublishedCourse } from '../src/course.js';
import { newRound, loadRound, saveRound, startNewRound } from '../src/logic.js';
import { holeWind, projectWind, displayDistance, clubAdvice, weatherUrl } from '../src/conditions.js';
const store = r => ({value:JSON.stringify(r),getItem(){return this.value;},setItem(k,v){this.value=v;}});
function legacy(){const r=newRound();delete r.courseDataVersion;r.pars=Array(9).fill(4);r.conditions.tee='My tee (unverified)';r.conditions.lengths=Array(9).fill(null);return r;}
test('sourced nine-hole data integrity, explicit units, discrepancy and geometry limits',()=>{
 assert.equal(COURSE.pars.length,9);assert.equal(COURSE.pars.reduce((a,b)=>a+b),36);
 assert.equal(COURSE.lengthsMetres.length,9);assert.equal(COURSE.lengthsMetres.reduce((a,b)=>a+b),3384);
 assert.equal(COURSE.sourceUnit,'m');assert.match(COURSE.unitEvidence,/metric/);assert.match(COURSE.unitEvidence,/3,383/);
 assert.deepEqual(publishedLengths().map(n=>displayDistance(n,'m')),COURSE.lengthsMetres);
 assert.equal(COURSE.headings.length,9);assert.ok(COURSE.headings.every(Number.isFinite));assert.match(COURSE.geometrySource,/openstreetmap/);
 assert.match(COURSE.rights,/no open licence asserted/i);assert.ok(COURSE.scorecardUrl.startsWith('https://'));assert.ok(COURSE.officialUrl.startsWith('https://'));
 assert.equal(new URL(weatherUrl('2026-12-08')).searchParams.get('longitude'),String(COURSE.coordinate.longitude));
});
test('new cards automatically contain actual pars and Black metre distances in canonical yards',()=>{
 const r=newRound();assert.deepEqual(r.pars,COURSE.pars);assert.ok(publishedTee(r.conditions));assert.equal(r.courseDataVersion,COURSE.version);
 assert.equal(displayDistance(r.conditions.lengths[0]),544);assert.equal(displayDistance(r.conditions.lengths[0],'m'),497);
});
test('unmodified legacy placeholders fill once; teams, units and bag remain intact',()=>{
 const r=legacy();r.conditions.unit='m';r.conditions.clubs=[{name:'Custom',carry:170}];r.teams[0].name='Keep team';
 const s=store(r), loaded=loadRound(s);assert.match(loaded.notice,/placeholders/);assert.deepEqual(loaded.round.pars,COURSE.pars);
 assert.ok(publishedTee(loaded.round.conditions));assert.deepEqual(loaded.round.teams,r.teams);assert.deepEqual(loaded.round.conditions.clubs,r.conditions.clubs);assert.equal(loaded.round.conditions.unit,'m');
 saveRound(s,loaded.round);assert.equal(loadRound(s).notice,'');
});
test('active scored placeholder pars never change; empty untouched tee lengths can fill',()=>{
 const r=legacy();r.teams[0].scores[0]=4;const loaded=loadRound(store(r));
 assert.deepEqual(loaded.round.pars,r.pars);assert.deepEqual(loaded.round.teams,r.teams);assert.ok(publishedTee(loaded.round.conditions));
});
test('legacy custom pars, partial lengths, targets, bag and tee are preserved',()=>{
 const r=legacy();r.pars[1]=5;r.conditions.tee='My custom tee';r.conditions.lengths[0]=381;r.conditions.targets[0]=180;
 const loaded=loadRound(store(r));const expected=structuredClone(r);expected.courseDataVersion=COURSE.version;
 assert.deepEqual(loaded.round,expected);assert.match(loaded.notice,/kept/);
});
test('all-four pars on a custom unscored legacy tee are not assumed to be placeholders',()=>{
 const r=legacy();r.conditions.tee='Custom';r.conditions.lengths[0]=300;
 const loaded=loadRound(store(r));assert.deepEqual(loaded.round.pars,r.pars);assert.deepEqual(loaded.round.conditions,r.conditions);
});
test('published tee selection restores only intentional fields and keeps scored pars on reset',()=>{
 const r=legacy();r.teams[0].scores[8]=5;r.conditions.targets[1]=170;r.conditions.unit='m';const clubs=structuredClone(r.conditions.clubs);
 usePublishedCourse(r);assert.deepEqual(r.pars,Array(9).fill(4));assert.ok(publishedTee(r.conditions));assert.equal(r.conditions.targets[1],170);assert.deepEqual(r.conditions.clubs,clubs);
 const fresh=startNewRound(r);assert.deepEqual(fresh.pars,r.pars);assert.equal(fresh.courseDataVersion,COURSE.version);
 fresh.conditions.tee='Changed';assert.equal(publishedTee(fresh.conditions),false);usePublishedCourse(fresh);assert.deepEqual(fresh.pars,COURSE.pars);
});
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
test('meteorological cardinal projections: head/tail and FROM right/left',()=>{
 assert.deepEqual(projectWind(20,0,0),{head:20,cross:0});assert.deepEqual(projectWind(20,180,0),{head:-20,cross:0});
 assert.deepEqual(projectWind(20,90,0),{head:0,cross:20});assert.deepEqual(projectWind(20,270,0),{head:0,cross:-20});
 assert.deepEqual(projectWind(20,90,90),{head:20,cross:0});
});
test('projection diagonals, wraparound, 0/360 and calm',()=>{
 for(const [from,head,cross] of [[45,1,1],[135,-1,1],[225,-1,-1],[315,1,-1]]){
  const w=projectWind(10,from,0);close(w.head,head*10/Math.sqrt(2));close(w.cross,cross*10/Math.sqrt(2));
 }
 assert.deepEqual(projectWind(20,360,0),projectWind(20,0,360));
 const w=projectWind(10,10,350);close(w.head,10*Math.cos(Math.PI/9));close(w.cross,10*Math.sin(Math.PI/9));
 assert.deepEqual(projectWind(0,225,90),{head:0,cross:0});
});
test('missing geometry/forecast and stale weather never become relative wind',()=>{
 for(const heading of [null,undefined,NaN])assert.equal(holeWind({wind:20,bearing:0},heading),null);
 for(const w of [null,{}, {wind:null,bearing:0},{wind:20,bearing:null},{wind:20,bearing:0,stale:true}])assert.equal(holeWind(w,0),null);
 assert.equal(projectWind(-1,0,0),null);assert.equal(projectWind(Infinity,0,0),null);
 for(const h of COURSE.headings){assert.ok(holeWind({wind:20,bearing:0},h));assert.equal(holeWind({wind:20,bearing:0,stale:true},h),null);}
});
test('projection keeps km/h units and along-component allowance capped; no crosswind carry physics',()=>{
 const w=projectWind(20,60,0);close(w.head,10);
 const args={par:4,length:400,clubs:[{name:'Driver',carry:220}],wind:'head',windKmh:w.head};
 close(clubAdvice(args).adjusted,213.4);close(clubAdvice({...args,windKmh:10000}).adjusted,187);
 assert.equal(clubAdvice({...args,wind:'cross'}).adjusted,220);
});

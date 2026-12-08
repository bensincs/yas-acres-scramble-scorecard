import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GEOMETRY, initialBearing, initialHoleHeading, metresBetween } from '../src/geometry.js';
import { COURSE, usePublishedCourse } from '../src/course.js';
import { newRound } from '../src/logic.js';
import { holeWind, clubAdvice } from '../src/conditions.js';
const ids=['1550985165','1551015966','1551032815','1551032823','1551032830','1551032837','1551229441','1551231277','1551232033'];
const bearings=[359.63119311,344.36109200,24.12927468,186.85131324,185.37678755,192.49429312,261.10945491,95.49510415,93.94911753];
test('licensed geometry contains all nine expected numbered OSM ways, not a whole bbox or contributor metadata',()=>{
 assert.equal(GEOMETRY.license,'ODbL-1.0');assert.equal(GEOMETRY.attribution,'© OpenStreetMap contributors');assert.match(GEOMETRY.licenseUrl,/odbl\/1-0/);assert.match(GEOMETRY.derivation,/30 m/);assert.match(GEOMETRY.limits,/Tee colours unknown/);
 assert.equal(GEOMETRY.holes.length,9);assert.deepEqual(GEOMETRY.holes.map(h=>h.wayId),ids);
 assert.deepEqual(GEOMETRY.holes.map(h=>Number(h.tags.handicap)),[2,8,9,7,6,4,3,5,1]);
 assert.equal(GEOMETRY.holes.reduce((n,h)=>n+Number(h.tags.dist),0),3700);
 for(const [i,h] of GEOMETRY.holes.entries()){
  assert.equal(h.hole,i+1);assert.equal(Number(h.tags.ref),i+1);assert.equal(Number(h.tags.par),COURSE.pars[i]);assert.equal(h.tags.golf,'hole');assert.equal(h.teeColour,null);
  assert.equal(h.wayVersion,2);assert.match(h.wayTimestamp,/^2026-08-21T/);assert.equal(h.wayUrl,`https://www.openstreetmap.org/way/${ids[i]}`);
  assert.ok(Math.abs(Number(h.tags.dist)-COURSE.lengthsMetres[i]/0.9144)<1);
  assert.ok(h.startNearestMappedTeeCentroidMetres<9);assert.equal(h.endpointPinNodeId,h.points.at(-1).nodeId);
  for(const p of h.points){assert.deepEqual(Object.keys(p).sort(),['latitude','longitude','nodeId']);assert.ok(p.latitude>24.49&&p.latitude<24.511);assert.ok(p.longitude>54.600&&p.longitude<54.625);}
  assert.equal('user' in h,false);assert.equal('uid' in h,false);assert.equal('changeset' in h,false);
 }
 assert.equal(GEOMETRY.holes[4].endpointPinNodeId,'14107284822');assert.ok(GEOMETRY.holes[4].endNearestMappedGreenCentroidMetres>120);
});
test('initial headings independently match expected geodesic bearings and meaningful first legs',()=>{
 for(const [i,h] of GEOMETRY.holes.entries()){
  const firstLeg=metresBetween(h.points[0],h.points[1]);assert.ok(firstLeg>115&&firstLeg<433);
  assert.ok(Math.abs(initialHoleHeading(h.points)-bearings[i])<0.000001);assert.equal(COURSE.headings[i],initialHoleHeading(h.points));
  const length=h.points.slice(1).reduce((n,p,j)=>n+metresBetween(h.points[j],p),0);assert.ok(length<COURSE.lengthsMetres[i]);
 }
 const dogleg=GEOMETRY.holes[1].points;
 assert.ok(Math.abs(initialBearing(dogleg[0],dogleg.at(-1))-COURSE.headings[1])>10);
});
test('geodesic direction/cardinals and first meaningful leg reject jitter or missing geometry',()=>{
 const o={latitude:0,longitude:0};
 for(const [point,expected] of [[{latitude:1,longitude:0},0],[{latitude:0,longitude:1},90],[{latitude:-1,longitude:0},180],[{latitude:0,longitude:-1},270]])assert.equal(initialBearing(o,point),expected);
 assert.equal(initialHoleHeading([o,{latitude:0.000001,longitude:0},{latitude:0,longitude:0.001}]),90);
 assert.equal(initialHoleHeading([]),null);assert.equal(initialHoleHeading(null),null);assert.equal(initialHoleHeading([o,o]),null);assert.equal(initialBearing(o,o),null);
});
test('real mapped holes automatically produce differing signed wind components and along-only allowances',()=>{
 const wind={wind:20,bearing:315},r=newRound();
 const one=holeWind(wind,COURSE.headings[0]),four=holeWind(wind,COURSE.headings[3]);assert.ok(one.head>0&&one.cross<0);assert.ok(four.head<0&&four.cross>0);
 const advice=(i,w)=>clubAdvice({par:COURSE.pars[i],length:r.conditions.lengths[i],clubs:r.conditions.clubs,wind:w.head>0?'head':'tail',windKmh:Math.abs(w.head)});
 assert.ok(advice(0,one).adjusted<220);assert.ok(advice(3,four).adjusted>220);assert.match(advice(0,one).reason,/headwind/);assert.match(advice(3,four).reason,/tailwind/);
 assert.ok(Math.abs(advice(0,one).adjusted-220*(1-Math.abs(one.head)*0.003))<1e-8);
});
test('explicit confirmed published-card application recomputes all pars but retains gross scores and unrelated settings',()=>{
 const r=newRound();r.pars=Array(9).fill(4);r.teams[0].scores[0]=4;r.conditions.lengths[0]=300;r.conditions.tee='Custom';r.conditions.unit='m';r.conditions.targets[0]=180;
 const before=structuredClone(r);usePublishedCourse(r,{replaceScoredPars:true});assert.deepEqual(r.pars,COURSE.pars);assert.deepEqual(r.teams,before.teams);assert.deepEqual(r.conditions.clubs,before.conditions.clubs);assert.deepEqual(r.conditions.targets,before.conditions.targets);assert.equal(r.conditions.unit,'m');assert.equal(r.conditions.tee,'Black');
});

import { GEOMETRY, initialHoleHeading } from './geometry.js';
// Scorecard facts and ODbL geometry have separate provenance/licensing.
export const COURSE = Object.freeze({
  version:'yas-acres-black-2026-12-08',
  name:'Yas Acres · nine holes',
  retrieved:'2026-12-08',
  officialUrl:'https://www.viyagolf.com/yasacres/golf-course/',
  scorecardUrl:'https://www.hole19golf.com/courses/yas-acres-golf-country-club',
  tee:'Black',
  pars:Object.freeze([5,4,3,4,4,3,4,4,5]),
  lengthsMetres:Object.freeze([497,325,213,424,443,141,420,432,489]),
  sourceUnit:'m',
  unitEvidence:'Public club JSON distance_unit="metric"; official 3,700 yd is about 3,383 m. Hole19 SSR labels yds inconsistently. Hole lengths sum to 3,384 m; its tee aggregate is 3,383 m. Hole values are retained, not rescaled.',
  coordinate:Object.freeze({latitude:24.4996568,longitude:54.6114014}),
  coordinateEvidence:'Hole19 public nine-hole course and active-version centre (not a weather station).',
  headings:Object.freeze(GEOMETRY.holes.map(h=>initialHoleHeading(h.points))),
  geometrySource:GEOMETRY.source,
  rights:'Limited factual par/distance/centre extraction, attributed to Hole19; no open licence asserted. No copied maps, imagery, database or protected API. Official Viya confirms 9 holes, par 36 and 3,700 yd.'
});
export const publishedLengths = () => COURSE.lengthsMetres.map(m=>m/0.9144);
export function hasScores(round) { return round.teams.some(t=>t.scores.some(s=>s!==null)); }
export function publishedPars(round) { return round.pars.every((p,i)=>p===COURSE.pars[i]); }
export function publishedTee(c) {
  return c.tee===COURSE.tee && c.lengths.every((n,i)=>n===publishedLengths()[i]);
}
export function parLabel(round) {
  return publishedPars(round)?'Published Hole19 pars · par 36':'Custom / saved pars · not the published card';
}
export function usePublishedTee(conditions) {
  conditions.tee=COURSE.tee;
  conditions.lengths=publishedLengths();
}
export function usePublishedCourse(round,{replaceScoredPars=false}={}) {
  usePublishedTee(round.conditions);
  // A selected tee never silently changes an active round's scoring basis.
  if(!hasScores(round)||replaceScoredPars)round.pars=[...COURSE.pars];
  round.courseDataVersion=COURSE.version;
}
export function migrateCourse(round) {
  if(round.courseDataVersion!==undefined)return '';
  let changed=false;
  const untouched=round.conditions.tee==='My tee (unverified)'&&round.conditions.lengths.every(n=>n===null);
  if(untouched&&!hasScores(round)&&round.pars.every(p=>p===4)) { round.pars=[...COURSE.pars];changed=true; }
  if(untouched) {
    round.conditions.tee=COURSE.tee;round.conditions.lengths=publishedLengths();changed=true;
  }
  round.courseDataVersion=COURSE.version;
  return changed?'Published course update: untouched placeholders filled from Hole19. Scored pars and custom settings kept.':'Published course data available in Course setup. Your saved pars, scores and custom settings were kept.';
}

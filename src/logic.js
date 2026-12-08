import { defaultConditions, validConditions, migrateConditions } from './conditions.js';
import { COURSE, migrateCourse, parLabel } from './course.js';
export const STORAGE_KEY = 'yas-acres-scramble:v1';
export const HOLES = 9;
export function newRound() {
  const conditions = defaultConditions();
  return { version: 1, courseDataVersion:COURSE.version, conditions, date: new Date(conditions.day+'T'+conditions.time+':00+04:00').toISOString(), pars: [...COURSE.pars],
    teams: [{ name: 'Team 1', players: '', scores: Array(9).fill(null) }], activeTeam: 0, hole: 0 };
}
export function startNewRound(previous) {
  const fresh = newRound();
  fresh.pars = [...previous.pars];
  fresh.courseDataVersion = previous.courseDataVersion;
  fresh.conditions = { ...structuredClone(previous.conditions), day: fresh.conditions.day, time: fresh.conditions.time, wind: 'unknown' };
  return fresh;
}
export function parseScore(raw) {
  if (raw === '' || raw === null) return null;
  if (typeof raw !== 'string' && typeof raw !== 'number') throw new Error('Use a whole number from 1 to 30.');
  if (typeof raw === 'string' && !/^\d+$/.test(raw)) throw new Error('Use a whole number from 1 to 30.');
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 30) throw new Error('Use a whole number from 1 to 30.');
  return value;
}
export function totals(scores, pars) {
  const played = scores.reduce((n, s) => n + (s !== null ? 1 : 0), 0);
  const strokes = scores.reduce((n, s) => n + (s ?? 0), 0);
  const playedPar = pars.reduce((n, p, i) => n + (scores[i] !== null ? p : 0), 0);
  return { played, strokes, relative: played ? strokes - playedPar : null };
}
export function relativeLabel(value) {
  return value === null ? '—' : value === 0 ? 'E' : value > 0 ? '+' + value : String(value).replace('-', '−');
}
export function setScore(round, team, hole, raw) {
  if (!Number.isInteger(team) || !round.teams[team] || !Number.isInteger(hole) || hole < 0 || hole >= HOLES) throw new Error('Invalid hole or team.');
  const next = structuredClone(round);
  next.teams[team].scores[hole] = parseScore(raw);
  return next;
}
export function addTeam(round) {
  if (round.teams.length >= 4) return round;
  const next = structuredClone(round);
  next.teams.push({ name: 'Team ' + (next.teams.length + 1), players: '', scores: Array(9).fill(null) });
  next.activeTeam = next.teams.length - 1;
  return next;
}
export function validRound(r) {
  return !!r && r.version === 1 && validConditions(r.conditions) && typeof r.date === 'string' && Number.isFinite(Date.parse(r.date)) &&
    Array.isArray(r.pars) && r.pars.length === 9 && r.pars.every(p => Number.isInteger(p) && p >= 3 && p <= 6) &&
    Array.isArray(r.teams) && r.teams.length >= 1 && r.teams.length <= 4 && r.teams.every(t =>
      t && typeof t.name === 'string' && t.name.trim().length > 0 && t.name.length <= 32 &&
      typeof t.players === 'string' && t.players.length <= 120 && Array.isArray(t.scores) && t.scores.length === 9 &&
      t.scores.every(s => s === null || (Number.isInteger(s) && s >= 1 && s <= 30))) &&
    Number.isInteger(r.activeTeam) && r.activeTeam >= 0 && r.activeTeam < r.teams.length &&
    Number.isInteger(r.hole) && r.hole >= 0 && r.hole < 9;
}
export function loadRound(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { round: newRound(), notice: '' };
    const round = JSON.parse(raw);
    if (round && typeof round === 'object')migrateConditions(round.conditions);
    if (!validRound(round)) throw new Error('Invalid round');
    return { round, notice: migrateCourse(round) };
  } catch {
    return { round: newRound(), notice: 'Saved round could not be read. A fresh card is ready; new changes will replace the damaged save.' };
  }
}
export function saveRound(storage, round) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(round)); return true; } catch { return false; }
}
export function summary(round) {
  return ['Yas Acres · 9-hole scramble', new Date(round.date).toLocaleDateString('en-GB',{timeZone:'Asia/Dubai'})+' · '+round.conditions.time+' UAE',
    parLabel(round)+'. Independent card, not an official club card.', '',
    ...round.teams.map(t => {
      const total = totals(t.scores, round.pars);
      return [t.name + (t.players ? ' (' + t.players + ')' : ''),
        t.scores.map((s, i) => (i + 1) + ': ' + (s ?? '—')).join(' · '),
        total.played ? total.strokes + ' strokes · ' + relativeLabel(total.relative) + ' to par · ' + total.played + '/9 played' : 'Not started'];
    }).flat()].join('\n');
}

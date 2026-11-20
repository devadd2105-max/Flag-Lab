import { CHALLENGES, byId } from "./challenges.js";

const KEY = "flaglab.v1";
const blank = () => ({ name: "", solved: {}, hints: {}, tries: {}, started: Date.now() });
let state = blank();
try { state = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* private mode: keep in memory */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } };

export const get = () => state;
export const setName = (n) => { state.name = n.replace(/[^\w .'-]/g, "").slice(0, 24); save(); };
export const isSolved = (id) => id in state.solved;
export const hintsOpened = (id) => state.hints[id] || [];
export const tries = (id) => state.tries[id] || 0;

export function pointsFor(id, opened = hintsOpened(id)) {
  const c = byId[id];
  const cost = opened.reduce((s, i) => s + c.hints[i].c, 0);
  return Math.max(10, c.pts - cost);
}
export function openHint(id, i) {
  const list = state.hints[id] || (state.hints[id] = []);
  if (!list.includes(i)) list.push(i);
  save();
}
export function wrongAttempt(id) { state.tries[id] = tries(id) + 1; save(); }
export function markSolved(id) {
  if (isSolved(id)) return state.solved[id].pts;
  const pts = pointsFor(id);
  state.solved[id] = { pts, at: Date.now() };
  save();
  return pts;
}
export const total = () => Object.values(state.solved).reduce((s, v) => s + v.pts, 0);
export function reset() { state = blank(); save(); }

const b64u = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));

export function resultCode() {
  const s = {}; let last = 0;
  for (const [id, v] of Object.entries(state.solved)) { s[id] = v.pts; last = Math.max(last, v.at); }
  return "FL1." + b64u(JSON.stringify({ n: state.name || "Anonymous", s, t: last ? last - state.started : 0 }));
}
// Honour system: the code proves nothing on its own, it just makes comparing scores easy.
export function parseResultCode(code) {
  const m = /^FL1\.([A-Za-z0-9_-]+)$/.exec(code.trim());
  if (!m) throw new Error("not a Flag Lab result code");
  const o = JSON.parse(unb64u(m[1]));
  let pts = 0, n = 0;
  for (const [id, p] of Object.entries(o.s || {})) {
    const c = byId[id];
    if (!c || !Number.isFinite(p)) continue;
    pts += Math.min(Math.max(0, Math.round(p)), c.pts); n++;
  }
  return { name: String(o.n || "Anonymous").slice(0, 24), points: pts, solved: n, time: Number(o.t) || 0 };
}
export const rank = (rows) => [...rows].sort((a, b) => b.points - a.points || a.time - b.time || a.name.localeCompare(b.name));
export const CHALLENGE_COUNT = CHALLENGES.length;

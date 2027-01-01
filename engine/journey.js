/* journey.js — one camera move through several worlds. Every world has a flight of its own (path.js, deep.js), and between
   two of them there is a while in which both are seen: the one behind drifts away, the next one drifts in.
   legs: [{ way: a course, or null when there is only one view, view, drift(u, on) }]; drift gives the view u of the way into the
   crossing, on the way out of a leg (on = 1) or into it (-1). times: seconds from each view to the next, or null for an even pace */
import { clamp, smooth } from './vec.js?v=2.61.0';

export const CROSS = 2.6;
export function journey(legs, { times, total }) {
  const gaps = legs.length - 1, T = [], from = [];
  if (times) { const sum = times.reduce((a, b) => a + b, 0); T.push(...times.map(x => x / sum)); }
  else {
    const flown = legs.reduce((s, l) => s + (l.way ? l.way.len || 1 : 0), 0), c = flown ? Math.min(CROSS / total, .5 / gaps) : 1 / gaps, rest = 1 - c * gaps;
    legs.forEach((l, i) => { if (l.way) l.way.stops.slice(1).forEach((x, k) => T.push((x - l.way.stops[k]) * rest * (l.way.len || 1) / flown)); if (i < gaps) T.push(c); });
  }
  const stops = [0]; for (const x of T) stops.push(stops.at(-1) + x); stops[stops.length - 1] = 1;
  let k = 0; for (const l of legs) { const n = l.way ? l.way.stops.length - 1 : 0; from.push([stops[k], stops[k + n]]); k += n + 1; }
  /* where one is: the world that is seen best, the view there, and the other one as long as there are two. f: how much of the other */
  const cast = t => {
    t = clamp(t, 0, 1); let i = 0; while (i < gaps && t >= from[i + 1][0]) i++; const l = legs[i], [a, b] = from[i];
    if (t <= b || i === gaps) return { leg: i, v: l.way ? l.way.at(b > a ? (t - a) / (b - a) : 0) : l.view, other: null, f: 0 };
    const u = (t - b) / (from[i + 1][0] - b), f = smooth(.12, .88, u), A = { leg: i, v: l.drift(u, 1) }, B = { leg: i + 1, v: legs[i + 1].drift(1 - u, -1) };
    return f < .5 ? { ...A, other: B, f } : { ...B, other: A, f: 1 - f };
  };
  return { stops, tight: legs.some(l => l.way && l.way.tight), cast, at: t => cast(t).v };
}

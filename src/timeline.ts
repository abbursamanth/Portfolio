export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Scroll position -> chapter time: 0 at the first stop, 1 at the second... Lingers at each chapter, never stops dead. */
export function locate(y: number, stops: number[]) {
  let i = 0
  while (i < stops.length - 2 && y >= stops[i + 1]) i++
  const f = clamp((y - stops[i]) / (stops[i + 1] - stops[i]))
  return i + .5 * f + .5 * f * f * f * (f * (f * 6 - 15) + 10)
}

/** A keyframe is [time, ...values]. */
export type Keys = number[][]
/** Hermite through every key with flat ends, so the camera never jerks and the values land where they are written. */
export function track(keys: Keys, t: number, out: number[] = []) {
  let i = 0
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++
  const a = keys[i], b = keys[i + 1], span = b[0] - a[0], u = clamp((t - a[0]) / span)
  const slope = (k: number, c: number) => k <= 0 || k >= keys.length - 1 ? 0 : (keys[k + 1][c] - keys[k - 1][c]) / (keys[k + 1][0] - keys[k - 1][0])
  const u2 = u * u, u3 = u2 * u
  for (let c = 1; c < a.length; c++) {
    const flat = (a[c] - b[c]) === 0 ? 0 : 1 // a held value stays held
    out[c - 1] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * span * slope(i, c) * flat + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * span * slope(i + 1, c) * flat
  }
  return out
}
/** The same keys with no overshoot, for amounts (0..1), levels and colours. */
export function level(keys: Keys, t: number, out: number[] = []) {
  let i = 0
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++
  const a = keys[i], b = keys[i + 1], u = smooth(t, a[0], b[0])
  for (let c = 1; c < a.length; c++) out[c - 1] = a[c] + (b[c] - a[c]) * u
  return out
}

/** Heartbeat, 0..1: a strong push, a weaker one, then rest. Sight and sound share it. */
export const BEAT = 1.15
export function pulse(t: number) {
  const p = ((t / BEAT) % 1 + 1) % 1
  const hit = (at: number, w: number) => Math.exp(-(((p - at) / w) ** 2))
  return hit(.1, .055) + .55 * hit(.36, .06)
}

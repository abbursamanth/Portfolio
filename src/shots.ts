import type { Keys } from './timeline'

/* The film, on one clock. Whole numbers are chapters: 1 root, 2 water, 3 fire, 4 heart, 5 sound, 6 sight, 7 mind. */

// time, camera x y z, looks at x y z, field of view, width that must stay in frame, subject pushed right
export const CAMERA: Keys = [
  [0, 0, 3.2, 46, 0, 7.6, 0, 30, 12, 0],
  [.5, 0, 4.4, 24, 0, 4.7, 0, 34, 12.5, .2],
  [1, 0, -3.4, 36, 0, -2.6, 0, 38, 15, .22],
  [1.42, 13, -5.2, 25, 0, -2, 0, 42, 11, .1],
  [1.72, 19, .9, 23, 0, 3.8, 0, 38, 11, .1],
  [2, 12, 1.8, 27, 0, 4.6, 0, 34, 11, .24],
  [2.5, 1, 3.4, 19, 0, 4.8, 0, 36, 10, .1],
  [3, -8, 3.6, 24, 0, 6.6, 0, 36, 10.5, .24],
  [3.5, -3.4, 4.9, 11.5, 0, 5, 0, 36, 5, .1],
  [4, .9, 5.05, 4.5, 0, 4.85, .35, 34, 2, .26],
  [4.32, -1.5, 5.2, 6.4, 0, 5, .3, 38, 3, .1],
  [4.62, -10, 17, 21, 0, 8, 0, 42, 11, 0],
  [5, 0, 41, 2.6, 0, 0, 0, 40, 23, .28],
  [5.45, 13, 15, 21, 0, 6, 0, 38, 12, .1],
  [5.75, 5, 8.4, 14, 0, 7.4, 0, 36, 5, .1],
  [6, 0, 7.3, 11.2, 0, 7.75, 0, 38, 5.2, .22],
  [6.45, 0, 8.1, 5.2, 0, 8.15, 0, 36, 2.6, .05],
  [6.72, .7, 8.25, 3, 0, 8.15, .4, 36, 2, 0],
  [7, 2.7, 8.8, 3.5, 0, 8.12, .42, 34, 2.1, .28],
  [7.4, -2.6, 9.2, 6.4, 0, 8.1, .3, 36, 3, .1],
  [7.7, -4, 7.5, 24, 0, 7.6, 0, 36, 12, 0],
  [8, 0, 3.4, 44, 0, 8.4, 0, 37, 21, 0],
]
const hex = (h: string, k = 1) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2 * k)
// time, sky at the horizon, sky above
export const AIR: Keys = [
  [0, ...hex('#4a3d31', .62), ...hex('#090a0f')], [.6, ...hex('#4a1a10'), ...hex('#0a0507')], [1, ...hex('#6e160c'), ...hex('#0c0304')], [1.5, ...hex('#7a2408'), ...hex('#0e0405')],
  [2, ...hex('#b8481a'), ...hex('#1c0d1c')], [2.6, ...hex('#5a1f08'), ...hex('#0b0505')], [3, ...hex('#4a2006'), ...hex('#080404')], [3.7, ...hex('#1a0d08'), ...hex('#030303')],
  [4, ...hex('#0c3a2c'), ...hex('#020807')], [4.6, ...hex('#1a6a52'), ...hex('#04100f')], [5, ...hex('#0d4a70'), ...hex('#020910')], [5.6, ...hex('#17306e'), ...hex('#040717')],
  [6, ...hex('#2a2270'), ...hex('#05040f')], [6.7, ...hex('#33205e'), ...hex('#08050f')], [7, ...hex('#2c1c40'), ...hex('#07050b')], [8, ...hex('#7a3040', .7), ...hex('#100810')],
]
// time, light x y z, its colour
export const LIGHT: Keys = [
  [0, 0, 9, -34, ...hex('#ffdcae', .95)], [.6, 4, 2, -20, ...hex('#ff6a3a', 1.3)], [1, 1, -7, 9, ...hex('#ff4a20', 1.5)], [1.5, -10, 2, 2, ...hex('#ff6a2a', 1.5)],
  [2, -38, 9, -52, ...hex('#ffa35c', 1.9)], [2.6, -4, 3, 6, ...hex('#ff8a30', 1.5)], [3, 1.5, 3.6, 5, ...hex('#ff8a2c', 1.5)], [3.6, 0, 4.7, 3, ...hex('#ff8038', 1.2)],
  [4, 2.8, 7.4, 3.4, ...hex('#7dffc6', 1.25)], [4.6, 5, 18, -8, ...hex('#8affd0', 1.4)], [5, 0, 24, -5, ...hex('#7fd8ff', 1.7)], [5.6, 6, 10, -9, ...hex('#8f9cff', 1.7)],
  [6, 0, 8.4, -6.5, ...hex('#9c8cff', 1.9)], [6.7, 1, 9, 4, ...hex('#c0a8ff', 1.2)], [7, -2.4, 10, 3, ...hex('#d9c2ff', 1.0)], [7.5, 0, 9, -14, ...hex('#ffc8c8', 1.4)], [8, 0, 10, -20, ...hex('#ffc9a8', 1.7)],
]
// time, sun x y z, radius, its colour
export const SUN: Keys = [
  [0, 0, 9.4, -70, 13.5, ...hex('#ffe2bd', 1.0)], [.55, 0, 3, -70, 10, ...hex('#ff7a48', 1.0)], [.9, 0, -20, -70, 4, 0, 0, 0], [1.5, -64, -12, -90, 6, 0, 0, 0],
  [1.8, -64, 10, -90, 13, ...hex('#ff8a44', 1.5)], [2.2, -64, 8, -90, 13, ...hex('#ff7a34', 1.5)], [2.7, -64, -14, -90, 13, ...hex('#ff5a20', .8)], [2.9, -64, -30, -90, 0, 0, 0, 0], [8, -64, -30, -90, 0, 0, 0, 0],
]
const one = (...k: number[][]): Keys => k
export const LEVELS = {
  cut: one([.45, 120], [.68, 22], [.9, 5.3], [1.62, 5.3], [1.9, 200]),
  grow: one([.62, 0], [1.02, .92], [1.3, 1]),
  roots: one([1.55, 1], [1.9, 0]),
  water: one([1.08, -15], [1.72, .14], [8, .14]),
  flood: one([1.1, 0], [1.75, 1]),
  rain: one([1.6, 0], [1.9, 1], [2.3, 1], [2.6, 0]),
  burn: one([2.45, 0], [2.95, 1], [3.45, 1], [3.8, 0]),
  melt: one([2.7, 0], [3, .16], [3.45, .5], [3.78, 1], [4.4, 1], [4.75, 0], [6.36, 0], [6.7, 1], [7.3, 1], [7.62, 0]),
  heart: one([4.1, 0], [4.42, 1]), // how far the heart has come apart
  fly: one([4.08, 0], [4.98, 1]),
  hum: one([4.7, 0], [4.95, 1], [5.4, 1], [5.6, 0]),
  lids: one([5.6, 0], [5.96, .92], [6.3, 1]),
  pupil: one([5.8, 2.2], [6.1, 2], [6.6, 3.3]),
  place: one([7.42, .25], [7.95, 1]),
  fog: one([0, .005], [1, .006], [2, .0065], [3, .006], [3.7, .01], [4, .012], [4.6, .006], [6, .008], [7, .012], [8, .003]),
  stars: one([0, .35], [.6, .1], [2, .3], [3, .1], [4.4, 0], [5, .3], [6, .7], [7, .3], [8, 1]),
  gone: one([.03, 0], [.3, 1]), // his name blowing away
  dof: one([0, .012], [1, .014], [2, .02], [3, .02], [4, .012], [5, .02], [6, .02], [7, .012], [8, .012]),
  gain: one([0, .55], [1, .9], [2, .8], [3, .3], [3.5, .26], [4, .4], [5, .8], [6, .6], [7, .55], [7.5, .3], [8, 1.5]),
  rays: one([0, .3], [.6, .2], [1, 0], [1.6, 0], [2, .35], [2.6, 0], [7.4, 0], [8, .25]),
  glow: one([0, .045], [.6, .15], [1, .2], [8, .2]),
  flash: one([6.5, 0], [6.68, .1], [6.9, 0]),
}
// the seat that glows under his skin: time, x y z, strength, colour
export const SEAT: Keys = [
  [0, 0, .9, 1.4, 0, ...hex('#ff5a2a')], [1, 0, .9, 1.4, 1.1, ...hex('#ff5a2a')], [2, 0, 2.3, .75, .8, ...hex('#ff8a3a')], [3, 0, 3.4, .7, 2, ...hex('#ffc04a')],
  [4, 0, 4.8, .6, .8, ...hex('#7dffc6')], [5, 0, 6.5, .5, 1.1, ...hex('#7fd8ff')], [5.8, 0, 8.2, 1.72, .5, ...hex('#b0a0ff')], [6.4, 0, 8.2, 1.72, 2.2, ...hex('#c8b8ff')], [7.6, 0, 8.6, .5, .6, ...hex('#ffc8b0')], [8, 0, 8.6, .5, .5, ...hex('#ffc8b0')],
]

/* The seven chakras: where each sits on him, its colour, how far it opens, how it is hidden (1 = stands behind the organ), and its yantra's petals. */
export const WHEELS = [
  { at: [0, .75, 1.2], colour: hex('#ff3b25', 1.3), size: 2.5, back: 0, petals: 4 },
  { at: [0, 2.05, .7], colour: hex('#ff8a2b', 1.3), size: 2.1, back: 0, petals: 6 },
  { at: [0, 3.35, .7], colour: hex('#ffd23c', 1.2), size: 2.3, back: 0, petals: 10 },
  { at: [0, 4.8, 1.7], colour: hex('#4dffa6', 1.0), size: 1.2, back: 2.1, petals: 12 },
  { at: [0, 6.55, .5], colour: hex('#4fc3ff', 1.2), size: 6.4, back: 0, petals: 16 },
  { at: [0, 8.2, 1.7], colour: hex('#8f7bff', 1.4), size: 1.5, back: 0, petals: 2 },
  { at: [0, 9.15, .4], colour: hex('#d79bff', 1.1), size: 1.25, back: 1.1, petals: 1000 },
]
/** A wheel sleeps as a bead, opens as you arrive, and closes behind you. */
export const wheelOpen = (k: number) => one([k - .46, 0], [k - .1, 1], [k + .24, 1], [k + .44, 0])

/* The projects, inside the world. Where on screen (x, y, height, all 0 to 1) at the heart of the chapter, on a wide and on a tall screen.
   flat: lies on the water, the rest float. back: how deep, against the subject. own: how much it shines by itself, as a screen does.
   as: a screen, a drawing in light, or grains (a real object would fight with him, so it is rebuilt from the scene's own dust). */
export const PHOTOS: { as: 'screen' | 'light' | 'grains'; flat?: true; wide: number[]; tall: number[]; back: number; own: number }[] = [
  { as: 'grains', wide: [.155, .52, .27], tall: [.27, .585, .155], back: .8, own: 0 },
  { as: 'light', wide: [.17, .47, .3], tall: [.5, .14, .13], back: 1, own: 0 },
  { as: 'grains', wide: [.12, .47, .32], tall: [.2, .575, .17], back: .5, own: 0 },
  { as: 'screen', wide: [.175, .43, .31], tall: [.29, .565, .14], back: .78, own: 1.1 },
  { as: 'screen', flat: true, wide: [.16, .44, .38], tall: [.24, .575, .165], back: 1, own: .55 },
  { as: 'light', wide: [.15, .55, .085], tall: [.36, .6, .06], back: .6, own: 0 },
  { as: 'screen', wide: [.13, .44, .38], tall: [.22, .57, .16], back: .7, own: 1 },
]

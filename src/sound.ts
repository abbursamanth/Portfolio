import { NOTES } from './content'
import { clamp, pulse, smooth } from './timeline'

/** Everything you hear is made here: a low drone, and the wind, rain, fire, heartbeat and tones of each chapter. Off until asked for. */
export function startSound() {
  const ctx = new AudioContext(), out = ctx.createGain(), now = () => ctx.currentTime
  out.gain.value = 0; out.gain.linearRampToValueAtTime(.8, now() + 2.5); out.connect(ctx.destination)
  const lp = ctx.createBiquadFilter(), bed = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 420; bed.gain.value = .11; lp.connect(bed).connect(out)
  const voices = [.5, 1, 1.003, 1.5, 2.002].map((ratio, k) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = k ? 'sawtooth' : 'sine'; g.gain.value = [.8, .22, .22, .1, .06][k]; o.connect(g).connect(lp); o.start(); return { o, ratio } })
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const air = (type: BiquadFilterType, hz: number, q: number) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(0, Math.random() * 3); return { f, g } }
  const wind = air('bandpass', 340, .9), quake = air('lowpass', 90, .7), rain = air('highpass', 2600, .4), sea = air('lowpass', 420, .3), roar = air('bandpass', 210, .5), rush = air('bandpass', 900, .5)
  const tone = ctx.createOscillator(), tg = ctx.createGain(); tone.type = 'sine'; tg.gain.value = 0; tone.connect(tg).connect(out); tone.start()
  const ping = (hz: number, v: number, len: number, type: OscillatorType = 'sine', to = hz) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = now(); o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + len * .5); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(); o.stop(t + len) }
  const crack = (v: number) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = now(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 3800; f.Q.value = 3; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .02 + Math.random() * .06); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 3, .12) }
  let was = 0, chapter = -1, last = 0
  return {
    /** s is chapter time, t the clock the picture runs on */
    update(s: number, t: number) {
      const near = (k: number, w = .75) => 1 - smooth(Math.abs(s - k), w * .35, w), c = Math.round(s), beat = pulse(t), dt = clamp(t - last, 0, .1); last = t
      const set = (p: AudioParam, v: number, k = .15) => p.setTargetAtTime(v, now(), k)
      if (c !== chapter) { voices.forEach(({ o, ratio }) => set(o.frequency, NOTES[c] * ratio, chapter < 0 ? .001 : .6)); if (chapter >= 0) ping(NOTES[c] * 4, .05, 3.5); chapter = c }
      set(wind.g.gain, .16 * Math.max(near(0, 1), .5 * near(8))); set(wind.f.frequency, 340 + 160 * Math.sin(t * .37) + 60 * Math.sin(t * 1.1))
      set(quake.g.gain, .5 * near(1, .7)); set(rain.g.gain, .035 * near(2, .5)); set(sea.g.gain, (.13 + .06 * Math.sin(t * .7)) * near(1.9, .9)); set(roar.g.gain, .34 * near(3.1, .7)); set(rush.g.gain, .22 * near(4.55, .3))
      if (Math.random() < near(3.1, .6) * dt * 22) crack(.05 + .14 * Math.random())
      const w = near(4, .6); if (w > .05 && beat > .42 && was <= .42) ping(beat < .5 && t % 1.15 > .3 ? 74 : 62, .75 * w, .34, 'sine', 34); was = beat
      const step = Math.floor(clamp((s - 4.72) / .62) * 3.99); set(tone.frequency, [174.6, 220, 293.7, 392][step], .05); set(tg.gain, .06 * near(5.05, .5), .1)
      if (Math.random() < near(7, .5) * dt * 7) ping([493.9, 587.3, 740, 880, 987.8, 1174.7][Math.floor(Math.random() * 6)] * (Math.random() < .3 ? 2 : 1), .018, 1.4)
    },
    stop() { out.gain.setTargetAtTime(0, now(), .25); setTimeout(() => ctx.close(), 1400) },
  }
}
export type Sound = ReturnType<typeof startSound>

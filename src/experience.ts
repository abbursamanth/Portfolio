import { gsap } from 'gsap'
import Lenis from 'lenis'
import { clamp, locate } from './timeline'

export function createExperience(root: HTMLElement, onFrame: (s: number, t: number) => void) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const $$ = (q: string) => [...root.querySelectorAll<HTMLElement>(q)]
  const stops = $$('[data-stop]'), scenes = $$('.scene').map((el) => ({ el, at: Number(el.dataset.at), wide: Number(el.dataset.wide) })), beads = $$('.thread a'), marks = $$('.marks li'), seal = $$('.seal')[0], times = stops.map((el) => Number(el.dataset.stop))
  const lenis = new Lenis({ autoRaf: false, lerp: calm ? 1 : .085, anchors: true })
  let anchors: number[] = [], world: Awaited<ReturnType<typeof import('./world')['createWorld']>> | undefined, dead = false
  const measure = () => { anchors = stops.map((s) => Math.min(s.offsetTop, root.scrollHeight - innerHeight)) }
  measure(); const ro = new ResizeObserver(measure); ro.observe(root)

  const start = performance.now(); let prev = start
  const tick = () => {
    const t = performance.now(), dt = Math.min((t - prev) / 1000, .05); prev = t
    lenis.raf(t)
    const raw = locate(lenis.scroll, anchors), i = Math.min(Math.floor(raw), times.length - 2), at = times[i] + (raw - i) * (times[i + 1] - times[i]), near = Math.round(at), s = calm ? times[Math.round(raw)] : at
    world?.render(s, (t - start) / 1000, dt); onFrame(s, (t - start) / 1000)
    scenes.forEach((c) => { c.el.classList.toggle('here', Math.abs(at - c.at) < c.wide); c.el.classList.toggle('past', c.at < at) })
    if (Math.abs(at - .5) < .3) world?.seats.forEach((p, k) => { marks[k].style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)` })
    if (at < .4 && world) seal.style.transform = `translateX(${world.head.x.toFixed(1)}px)`
    beads.forEach((a, i) => a.toggleAttribute('data-now', i + 1 === near && at > .7))
    root.style.setProperty('--climb', String(clamp((at - 1) / 6))); root.classList.toggle('inside', at > .3); root.classList.toggle('chakras', at > .72 && at < 7.6)
  }
  // the browser looked for the #target before React had drawn it
  const target = document.getElementById(location.hash.slice(1))
  if (target) lenis.scrollTo(target, { immediate: true, force: true })
  gsap.ticker.lagSmoothing(0); gsap.ticker.add(tick)

  import('./world')
    .then((m) => m.createWorld(root.querySelector('canvas')!, calm))
    .then((w) => { if (dead) return w.dispose(); world = w; root.classList.add('ready'); if (!calm) gsap.to(w.fade, { value: 1, duration: 3.2, ease: 'power2.inOut' }) })
    .catch((err) => { console.warn('The world could not be drawn', err); root.classList.add('ready', 'plain') })
  return () => { dead = true; gsap.ticker.remove(tick); lenis.destroy(); ro.disconnect(); world?.dispose() }
}

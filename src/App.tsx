import { useEffect, useRef, useState } from 'react'
import { CHAPTERS, type Chapter } from './content'
import { createExperience } from './experience'
import { startSound, type Sound } from './sound'

const LINKEDIN = 'https://www.linkedin.com/in/samanth-abbur-9bb54026b/'

/** A title that comes into focus letter by letter. Screen readers get the plain words. */
function Title({ children }: { children: string }) {
  let n = 0
  return (
    <>
      <span className="sr">{children}</span>
      <span aria-hidden="true">{children.split(' ').map((word, i) => <span key={i} className="word">{[...word].map((l) => <span key={n} className="l" style={{ '--n': n++ } as React.CSSProperties}>{l}</span>)}</span>)}</span>
    </>
  )
}

function Scene({ c, at }: { c: Chapter; at: number }) {
  const k = c.chakra, w = c.work
  return (
    <article className="scene" data-at={at} data-wide=".27">
      <div className="say">
        <img className={`pic ${c.id}`} src={w.pic.src} alt={w.pic.alt} width={w.pic.w} height={w.pic.h} decoding="async" />
        <h2><Title>{w.name}</Title></h2>
        <p>{w.text}</p>
        {w.link && <p><a className="pill" href={w.link.href} target="_blank" rel="noreferrer">{w.link.label}</a></p>}
      </div>
      <aside>
        <h3><span lang="sa">{k.sanskrit}</span> {k.name}</h3>
        <p><b>{k.common}.</b> {c.text}</p>
        <p className="sr">{c.event}</p>
        <dl>
          <div><dt>Place</dt><dd>{k.place}</dd></div>
          <div><dt>Element</dt><dd>{k.element}</dd></div>
          <div><dt>Petals</dt><dd>{k.petals.toLocaleString('en')}</dd></div>
          <div><dt>Mantra</dt><dd>{k.mantra}</dd></div>
        </dl>
      </aside>
    </article>
  )
}

export default function App() {
  const root = useRef<HTMLDivElement>(null), sound = useRef<Sound | null>(null)
  const [on, setOn] = useState(false), [asked, setAsked] = useState(false)
  useEffect(() => {
    let stop = () => {}, gone = false
    // his name is drawn into the scene, so wait for the real typeface
    Promise.all(['expanded 700 100px "Anek Devanagari"', '700 100px "Anek Devanagari"'].map((f) => document.fonts.load(f, 'Aलं'))).finally(() => { if (!gone) stop = createExperience(root.current!, (s, t) => sound.current?.update(s, t)) })
    return () => { gone = true; stop(); sound.current?.stop(); sound.current = null }
  }, [])
  const listen = (want: boolean) => {
    if (want && !sound.current) sound.current = startSound()
    if (!want) { sound.current?.stop(); sound.current = null }
    setOn(want); setAsked(true)
  }

  return (
    <div ref={root} className="root">
      <canvas aria-hidden="true" />
      <header>
        <a href="#top" className="home">Samanth Abbur</a>
        <button type="button" onClick={() => listen(!on)} aria-pressed={on}><i className={on ? 'bars on' : 'bars'} aria-hidden="true"><b /><b /><b /></i>{on ? 'Sound on' : 'Sound off'}</button>
        <a href="#contact">Contact</a>
      </header>
      <nav className="thread" aria-label="Projects, root to crown">
        {CHAPTERS.map((c) => <a key={c.id} href={`#${c.id}`}><span>{c.work.name}</span></a>)}
      </nav>
      <main>
        <section className="scene hero" data-at="0" data-wide=".16">
          <a className="seal" href="https://cogniwire.tech" target="_blank" rel="noreferrer"><img src="/cogniwire.webp" alt="Cogniwire" width="384" height="384" /></a>
          <h1 className="sr">Samanth Abbur</h1>
          <p className="sr">A man sits in meditation before a pale sun, dust blowing past him.</p>
          <p className="role">Co-founder and CTO of Cogniwire</p>
          <div className="enter">
            {asked ? <p>Scroll to go within</p> : <><button type="button" className="pill" onClick={() => listen(true)}>Begin with sound</button><button type="button" className="pill bare" onClick={() => listen(false)}>In silence</button></>}
          </div>
        </section>
        <section className="scene seven" data-at=".5" data-wide=".17">
          <div className="say">
            <h2><Title>Seven chakras</Title></h2>
            <p>In yoga, seven centres of energy sit along the spine, from the root to the crown. Each has its own element, shape and sound.</p>
            <p>Scroll to wake them. Each one holds a project.</p>
          </div>
          <ul className="marks">{CHAPTERS.map((c) => <li key={c.id}><span>{c.chakra.name}</span></li>)}</ul>
        </section>
        {CHAPTERS.map((c, i) => <Scene key={c.id} c={c} at={i + 1} />)}
        <section className="scene end" data-at="8" data-wide=".22">
          <p className="sr">A thousand petals open behind him.</p>
          <h2><Title>Rewiring reality</Title></h2>
          <p className="ways"><a className="pill" href="mailto:contact@cogniwire.tech">contact@cogniwire.tech</a><a className="pill bare" href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn</a></p>
          <p className="credit"><span className="made">Made and developed by <a href="https://srimohini.com" target="_blank" rel="noreferrer">Mohini Studio</a></span> <small>Brain surface from ICBM 152, © 1993–2004 Louis Collins, McConnell Brain Imaging Centre, MNI, McGill University. An illustration, not a reading.</small></p>
        </section>
      </main>
      {/* scroll length only: the world is fixed to the screen */}
      <div aria-hidden="true">{['top', 'seven', ...CHAPTERS.map((c) => c.id), 'contact'].map((id, i) => <div key={id} id={id} data-stop={i < 2 ? i / 2 : i - 1} className="stop" />)}</div>
    </div>
  )
}

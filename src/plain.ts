import { CHAPTERS } from './content.ts'

const SITE = 'https://samanthabbur.cogniwire.tech/', LINKEDIN = 'https://www.linkedin.com/in/samanth-abbur-9bb54026b/'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

/** The page as plain HTML, for crawlers that don't run JavaScript. React replaces it. */
export const plainPage = () => `<main style="padding:2rem;max-width:45rem">
<h1>Samanth Abbur</h1>
<p>Samanth Abbur is co-founder and CTO of <a href="https://cogniwire.tech" style="text-decoration:underline">Cogniwire</a>, a neurotechnology company in Bengaluru, India.</p>
${CHAPTERS.map(({ work: w }) => `<section style="margin-top:2rem">
<h2 style="font-size:1.6rem">${esc(w.name)}</h2>
<p>${esc(w.text)}</p>${w.link ? `
<p><a href="${esc(w.link.href)}" style="text-decoration:underline">${esc(w.link.label)}</a></p>` : ''}
</section>`).join('\n')}
<p style="margin-top:2rem">Contact: <a href="mailto:contact@cogniwire.tech">contact@cogniwire.tech</a>, <a href="${LINKEDIN}">LinkedIn</a></p>
</main>`

/** Who he is and what he made, in the form search engines read. */
export const structuredData = () => JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}#site`, url: SITE, name: 'Samanth Abbur' },
    { '@type': 'ProfilePage', '@id': `${SITE}#page`, url: SITE, name: 'Samanth Abbur', isPartOf: { '@id': `${SITE}#site` }, mainEntity: { '@id': `${SITE}#person` } },
    {
      '@type': 'Person', '@id': `${SITE}#person`, name: 'Samanth Abbur', url: SITE, jobTitle: 'Co-founder and CTO', sameAs: [LINKEDIN],
      description: 'Co-founder and CTO of Cogniwire, a neurotechnology company in Bengaluru, India.',
      worksFor: { '@type': 'Organization', name: 'Cogniwire', url: 'https://cogniwire.tech', address: { '@type': 'PostalAddress', addressLocality: 'Bengaluru', addressCountry: 'IN' } },
    },
    { '@type': 'ItemList', name: 'Projects', itemListElement: CHAPTERS.map(({ work: w }, i) => ({ '@type': 'ListItem', position: i + 1, name: w.name, description: w.text, image: new URL(w.pic.src, SITE).href })) },
  ],
}).replace(/</g, '\\u003c')

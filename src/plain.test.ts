import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAPTERS } from './content.ts'
import { plainPage, structuredData } from './plain.ts'

test('crawlers without JavaScript still get every project and valid structured data', () => {
  const html = plainPage(), graph = JSON.parse(structuredData())['@graph']
  for (const c of CHAPTERS) assert.ok(html.includes(`>${c.work.name}</h2>`))
  assert.equal(graph.at(-1).itemListElement.length, CHAPTERS.length)
})

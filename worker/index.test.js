import assert from 'node:assert/strict'
import { test } from 'node:test'
import worker from './index.js'

const env = { ASSETS: { fetch: async () => new Response('backup') } }
const visit = async (pi) => {
  globalThis.fetch = pi
  return (await worker.fetch(new Request('https://example.com/'), env)).text()
}

test('the Pi serves the site while it is healthy', async () => {
  assert.equal(await visit(async () => new Response('pi')), 'pi')
})
test('the backup takes over when the Pi is down, broken or missing a file', async () => {
  for (const status of [404, 502, 530]) assert.equal(await visit(async () => new Response('', { status })), 'backup')
  assert.equal(await visit(async () => { throw new Error('unreachable') }), 'backup')
})

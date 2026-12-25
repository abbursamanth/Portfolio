import assert from 'node:assert/strict'
import { test } from 'node:test'
import { level, locate, pulse, track } from './timeline.ts'

test('scrolling down always moves the story forward and lands on each chapter', () => {
  const stops = [0, 100, 300]
  assert.equal(locate(0, stops), 0)
  assert.equal(locate(100, stops), 1)
  assert.equal(locate(300, stops), 2)
  assert.equal(locate(-50, stops), 0)
  assert.equal(locate(999, stops), 2)
  for (let y = 0, last = -1; y <= 300; y++) { const s = locate(y, stops); assert.ok(s > last); last = s }
})
test('keys are hit exactly, held values stay held, levels never overshoot', () => {
  const k = [[0, 0, 5], [1, 10, 5], [2, 0, 7]]
  assert.deepEqual(track(k, 1), [10, 5])
  assert.deepEqual(track(k, -3), [0, 5])
  assert.deepEqual(track(k, 9), [0, 7])
  assert.equal(track(k, .5)[1], 5)
  for (let t = 0; t <= 2; t += .01) { const v = level(k, t)[0]; assert.ok(v >= 0 && v <= 10) }
})
test('the heart beats twice and rests', () => {
  assert.ok(pulse(.115) > .95 && pulse(.414) > .5 && pulse(.9) < .01)
})

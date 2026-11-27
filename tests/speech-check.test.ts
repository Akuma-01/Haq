import { expect, test } from 'vitest'
import {
  correctedReadback,
  passesRecognition,
  trials,
  type Score,
} from '../src/speech-check/trials'

test('device rehearsal reads the same confirmed Delhi account a worker would check', () => {
  expect(trials).toHaveLength(8)
  expect(trials[6].prompt).toContain('2 महीने')
  expect(trials[7].prompt).toBe(correctedReadback)
  expect(correctedReadback).toContain('3 महीने')
  expect(correctedReadback).toContain('15,000 रुपये')
  expect(correctedReadback).toContain('प्रति महीना')
  expect(correctedReadback).not.toContain('45,000')
})

test('scoring requires two complete runs and intelligible critical turns in both', () => {
  const scores = Array<Score>(16).fill(1)
  expect(passesRecognition(scores.slice(0, 8))).toBe(false)
  scores[14] = 0
  expect(passesRecognition(scores)).toBe(false)
  scores[14] = 2
  expect(passesRecognition(scores)).toBe(true)
  scores[9] = 2
  expect(passesRecognition(scores)).toBe(false)
})

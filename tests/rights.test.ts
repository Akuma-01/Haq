import { expect, test } from 'vitest'
import { initialSession, sessionReducer } from '../src/core/session'
import { summaryText } from '../src/core/export'
import {
  asksAboutRights,
  rightsAnswer,
  scopeReply,
} from '../src/flows/unpaidWages/rights'
import { takeHome } from '../src/flows/shortPay/intake'
import { delhi, bengaluru } from './fixtures/cases'
const now = new Date('2026-11-28T10:00:00Z')
function confirmed(lines = delhi) {
  const start = sessionReducer(initialSession(), { type: 'start' })
  return [...lines, 'haan'].reduce(
    (s, text) => sessionReducer(s, { type: 'answer', channel: 'voice', text }),
    start,
  )
}
test('separates the stated rate and agreed payday from the two necessary timing clarifications', () => {
  const data = confirmed()
  const original = summaryText(data, now)
  expect(rightsAnswer(data, null, now)).toMatchObject({
    kind: 'clarify',
    text: expect.stringContaining('अभी भी'),
  })
  expect(rightsAnswer(data, 'working', now)).toMatchObject({
    kind: 'clarify',
    text: expect.stringContaining('पिछले कैलेंडर'),
  })
  expect(rightsAnswer(data, 'regular', now)).toMatchObject({
    kind: 'rule',
    text: expect.stringContaining('सात तारीख़'),
  })
  for (const answer of ['unknown', 'other'] as const)
    expect(rightsAnswer(data, answer, now).kind).toBe('gap')
  expect(summaryText(data, now)).toBe(original)
})
test('a rule needs current sources and a matching confirmed case', () => {
  const data = confirmed()
  for (const date of [
    new Date(NaN),
    new Date('2026-11-27'),
    new Date('2027-03-01'),
  ])
    expect(rightsAnswer(data, 'regular', date).kind).toBe('gap')
  expect(rightsAnswer(confirmed(bengaluru), 'regular', now).kind).toBe('gap')
  for (const key of [
    'issue',
    'state',
    'city',
    'arrangement',
    'unit',
  ] as const) {
    const other = confirmed()
    other.facts[key].status = 'unknown'
    expect(rightsAnswer(other, 'regular', now).kind).toBe('gap')
  }
  data.confirmedRevision = null
  expect(rightsAnswer(data, 'regular', now).kind).toBe('gap')
})
test('short pay explains the checked difference and uses the evidence route even inside Delhi', () => {
  const data = confirmed()
  for (const [key, value] of [
    ['issue', 'short_pay'],
    ['expected', '1500000'],
    ['received', '1200000'],
    ['basis', takeHome],
    ['comparable', 'हाँ'],
  ] as const)
    data.facts[key] = { status: 'reported', value, support: null }
  const answer = rightsAnswer(data, 'regular', now)
  expect(answer.kind).toBe('comparison')
  expect(answer.text).toContain('₹3,000')
  expect(answer.text).toContain('पर्ची')
  data.facts.comparable.status = 'unknown'
  expect(rightsAnswer(data, null, now).text).not.toContain('₹3,000')
})
test('recognises spoken questions and keeps mixed or unknown answers from confirming coverage', () => {
  for (const q of [
    'मेरे मामले में क्या लागू होता है?',
    'Mere case mein rule kya kehta hai?',
    'When is my salary due?',
  ])
    expect(asksAboutRights(q)).toBe(true)
  expect(asksAboutRights('Mujhe maalik ko message chahiye')).toBe(false)
  expect(scopeReply('haan lekin maine naukri chhod di')).toBeNull()
  expect(scopeReply('haan')).toBe('regular')
  expect(scopeReply('nahi')).toBe('other')
  expect(scopeReply('pata nahi')).toBe('unknown')
})

import { expect, test } from 'vitest'
import {
  initialSession,
  sessionReducer,
  rows,
  readback,
  type Session,
} from '../src/core/session'
import { caseFields } from '../src/core/case'
import { summaryText } from '../src/core/export'
import { guidanceFor, evidenceFor } from '../src/flows/unpaidWages/guidance'
import { employerDraft } from '../src/flows/unpaidWages/employerDraft'
import { shortPayGap, comparison } from '../src/flows/shortPay/outcome'
import { takeHome } from '../src/flows/shortPay/intake'

const answer = (s: Session, text: string) =>
  sessionReducer(s, { type: 'answer', channel: 'voice', text })
const start = () => sessionReducer(initialSession(), { type: 'start' })
const opening =
  'Is mahine baarah hazaar aaye. Aam taur par pandrah hazaar milte hain.'
const asOf = new Date('2026-11-28T10:00:00Z')
function review(basis = 'haath mein', same = 'haan') {
  const s = [
    opening,
    basis,
    same,
    'Manager ne bola attendance ka farq hai',
    'Dilli mein, shehar New Delhi hai.',
    'Kapde ki dukaan mein seedha maalik ke liye employee hoon.',
    'Payslip aur bank statement',
  ].reduce(answer, start())
  expect(s.focus).toBeNull()
  expect(s.stage).toBe('review')
  return s
}

test.each([
  opening,
  'इस महीने बारह हज़ार आए। आम तौर पर पंद्रह हज़ार मिलते हैं।',
  'This month I got 12000 but usually get 15000.',
  opening.replace('. Aam', ' aam'),
])(
  'routes both reported amounts to the comparison and asks for their basis',
  (input) => {
    const s = answer(start(), input)
    expect(s.focus).toBe('basis')
    expect(s.facts.expected.value).toBe('1500000')
    expect(s.facts.received.value).toBe('1200000')
    expect(s.facts.received.support?.channel).toBe('voice')
    expect(s.facts.amount.status).toBe('missing')
    expect(s.facts.basis.status).toBe('missing')
  },
)
test('correcting the receipt refreshes the arithmetic, the three drafts and export', () => {
  const s = review()
  expect(s.facts.basis.value).toBe(takeHome)
  expect(comparison(s).difference).toBe('₹3,000')
  expect(readback(s)).toContain('Manager ne bola')
  const corrected = answer(s, 'Mujhe 13000 mile')
  expect(corrected.facts.expected).toBe(s.facts.expected)
  expect(corrected.facts.received.value).toBe('1300000')
  expect(() => employerDraft(corrected, 'first', 'hi')).toThrow()
  const confirmed = answer(corrected, 'haan')
  const file = summaryText(confirmed, asOf)
  expect(file).toContain('₹2,000')
  expect(file).toContain(shortPayGap)
  expect(file).not.toMatch(/155214|कुल बकाया रकम/)
  expect(guidanceFor(confirmed, asOf)).toBeNull()
  for (const lang of ['hi', 'hi-Latn', 'en'] as const) {
    const draft = employerDraft(confirmed, 'first', lang)
    for (const value of ['₹13,000', '₹15,000', '₹2,000'])
      expect(draft).toContain(value)
    expect(draft).not.toMatch(/illegal|owed|बकाया|attendance/)
    expect(
      summaryText(confirmed, asOf, {
        action: 'employer',
        message: draft,
        suggestions: [],
      }),
    ).toContain(draft)
  }
  expect(evidenceFor(confirmed).join(' ')).toContain('उसी अवधि')
})

test.each([
  ['gross', 'haan'],
  ['tay salary', 'haan'],
  ['pata nahi', 'haan'],
  ['take home', 'nahi'],
  ['take home', 'skip'],
])('leaves the difference open for %s and %s', (basis, same) => {
  const s = answer(review(basis, same), 'haan')
  expect(comparison(s).difference).toBeNull()
  expect(summaryText(s, asOf)).not.toContain('₹3,000')
  expect(employerDraft(s, 'first', 'en')).toContain('written breakdown')
})

test('broad descriptions, ambiguous amounts and skipped answers can be reviewed without a claim', () => {
  let s = answer(start(), 'Meri salary kam mili')
  expect(s.focus).toBe('expected')
  s = answer(s, '15000 ya 20000')
  expect(s.focus).toBe('expected')
  expect(s.facts.expected.status).toBe('ambiguous')
  for (let i = 0; i < 15 && s.focus; i++) s = answer(s, 'skip')
  s = answer(s, 'haan')
  expect(s.stage).toBe('guidance')
  expect(employerDraft(s, 'first', 'hi')).not.toContain('₹')
})

test('changing grievance type clears facts exclusive to the old branch', () => {
  const short = review()
  const edited = sessionReducer(short, { type: 'edit', key: 'issue' })
  const unpaid = answer(edited, 'Meri salary nahi mili')
  expect(unpaid.facts.issue.value).toBe('unpaid_wages')
  expect(unpaid.facts.expected.status).toBe('missing')
  expect(unpaid.facts.city).toEqual(short.facts.city)
  expect(caseFields(unpaid.facts)).not.toContain('received')
  expect(rows(unpaid).map((r) => r.key)).not.toContain('basis')
})

test.each([
  'Is mahine 15000 ki jagah 12000 mile',
  'इस महीने 15000 की जगह 12000 मिले',
  'This month I received 12000 instead of 15000',
])('keeps the two sides of an explicit comparison in order', (input) => {
  const s = answer(start(), input)
  expect(s.facts.issue.value).toBe('short_pay')
  expect(s.facts.expected.value).toBe('1500000')
  expect(s.facts.received.value).toBe('1200000')
})
test('changing the pay period asks for comparability again before confirmation', () => {
  const old = review()
  const edited = sessionReducer(old, { type: 'edit', key: 'payPeriod' })
  const otherPeriod = answer(edited, 'October ki pehli shift')
  expect(otherPeriod.focus).toBe('comparable')
  expect(comparison(otherPeriod).difference).toBeNull()
  expect(
    summaryText(answer(answer(otherPeriod, 'nahi'), 'haan'), asOf),
  ).not.toContain('₹3,000')
})
test('a bare yes to the two-way opening never selects an issue', () => {
  expect(answer(start(), 'haan').facts.issue.status).toBe('missing')
})

test('a stated difference never fills the actual receipt field', () => {
  const s = answer(start(), 'Is mahine 3000 rupaye kam mile')
  expect(s.facts.issue.value).toBe('short_pay')
  expect(s.facts.received.status).toBe('missing')
  const editing = sessionReducer(review(), { type: 'edit', key: 'received' })
  const ambiguous = answer(editing, '3000 rupaye kam mile')
  expect(ambiguous.focus).toBe('received')
  expect(ambiguous.facts.received.status).toBe('ambiguous')
})

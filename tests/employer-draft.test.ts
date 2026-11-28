import { expect, test } from 'vitest'
import { emptyCase, type CaseData } from '../src/core/case'
import {
  employerDraft,
  draftLanguages,
} from '../src/flows/unpaidWages/employerDraft'
import { summaryText } from '../src/core/export'

function confirmed(): CaseData {
  const data = emptyCase()
  for (const [key, value] of [
    ['issue', 'unpaid_wages'],
    ['period', '3 महीने'],
    ['amount', '1500000'],
    ['unit', 'प्रति महीना'],
  ] as const) {
    data.facts[key] = {
      value,
      status: 'reported',
      support: { snippet: value, channel: 'voice', turn: 1 },
    }
  }
  data.confirmedRevision = data.revision
  return data
}

test('the same missed promise, checked duration and pay rate appear in all three drafts', () => {
  const data = confirmed()
  const summary = summaryText(data)
  const en = employerDraft(data, 'overdue', 'en')
  expect(en).toContain('3 months')
  expect(en).toContain('₹15,000 per month')
  expect(en).toContain('confirm the new payment date')
  const roman = employerDraft(data, 'overdue', 'hi-Latn')
  expect(roman).toContain('3 mahine')
  expect(roman).toContain('₹15,000 har mahine')
  expect(roman).toContain('woh beet gayi hai')
  expect(roman).not.toMatch(/\p{Script=Devanagari}/u)
  expect(employerDraft(data, 'overdue', 'hi')).toContain('नई तारीख़')
  expect(en).not.toContain('45,000')
  expect(summaryText(data)).toBe(summary)
  expect(
    summaryText(data, new Date(), { suggestions: [], message: en }),
  ).toContain(en)
})

test.each(draftLanguages)(
  'distinct wording for first, unanswered, missed and upcoming contact in $label',
  ({ tag }) => {
    const data = confirmed()
    const variants = (
      ['first', 'followUp', 'overdue', 'upcoming'] as const
    ).map((path) => employerDraft(data, path, tag))
    expect(new Set(variants).size).toBe(4)
    expect(employerDraft(data, 'skip', tag)).toBe(variants[0])
    data.confirmedRevision = null
    expect(() => employerDraft(data, 'first', tag)).toThrow()
  },
)

test.each([
  ['1 हफ़्ते', 'प्रति हफ़्ता', '1 week', 'per week', '1 hafte', 'har hafte'],
  ['2 दिन', 'प्रति दिन', '2 days', 'per day', '2 din', 'har din'],
])(
  'keeps the unit for %s',
  (period, unit, enPeriod, enUnit, romanPeriod, romanUnit) => {
    const data = confirmed()
    data.facts.period.value = period
    data.facts.unit.value = unit
    const en = employerDraft(data, 'first', 'en')
    expect(en).toContain(enPeriod + ' is still outstanding')
    expect(en).toContain(enUnit)
    const roman = employerDraft(data, 'first', 'hi-Latn')
    expect(roman).toContain(romanPeriod)
    expect(roman).toContain(romanUnit)
  },
)

test('quotes custom terms verbatim and omits unknown terms', () => {
  const data = confirmed()
  data.facts.period.value = 'दिवाली से अब तक'
  data.facts.unit.value = 'हर चक्कर'
  for (const lang of ['en', 'hi-Latn'] as const) {
    const draft = employerDraft(data, 'first', lang)
    expect(draft).toContain('“दिवाली से अब तक”')
    expect(draft).toContain('“हर चक्कर”')
  }
  data.facts.unit.status = data.facts.period.status = 'unknown'
  for (const { tag } of draftLanguages) {
    const draft = employerDraft(data, 'first', tag)
    expect(draft).not.toMatch(/₹|दिवाली|चक्कर/)
  }
})

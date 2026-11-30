import { workerWords, spokenChoice } from '../src/flows/unpaidWages/actions'
import { expect, test, describe } from 'vitest'
import {
  initialSession,
  reviewPrompt,
  readback,
  rows,
  sessionReducer,
  type Session,
} from '../src/core/session'
import { extract } from '../src/flows/unpaidWages/extract'
import { summaryText } from '../src/core/export'
import {
  guidanceFor,
  reviewedGuidance,
  evidenceFor,
} from '../src/flows/unpaidWages/guidance'
import { delhi, bengaluru } from './fixtures/cases'

const start = () => sessionReducer(initialSession(), { type: 'start' })
const answer = (s: Session, text: string) =>
  sessionReducer(s, { type: 'answer', text, channel: 'voice' })
const atReview = () => delhi.reduce(answer, start())
const today = new Date('2026-11-28T12:00:00Z')

describe('worker-checked summary', () => {
  test('opening only supplies a grievance and duration', () => {
    const s = answer(start(), delhi[0])
    expect(s.focus).toBe('state')
    expect(
      Object.entries(s.facts)
        .filter(([, f]) => f.value)
        .map(([k]) => k),
    ).toEqual(['issue', 'period'])
  })
  test('only the corrected period changes, export requires the current confirmation', () => {
    const review = atReview()
    expect(review.stage).toBe('review')
    expect(() => summaryText(review)).toThrow()
    const corrected = answer(review, 'Do nahi, teen mahine.')
    expect(corrected.facts.period.value).toBe('3 महीने')
    expect(corrected.facts.amount).toBe(review.facts.amount)
    expect(corrected.facts.unit.value).toBe('प्रति महीना')
    expect(corrected.facts.period.support?.snippet).toContain('teen')
    expect(
      sessionReducer(corrected, { type: 'confirm', revision: review.revision })
        .stage,
    ).toBe('review')
    const confirmed = answer(corrected, 'Haan, sab sahi hai.')
    expect(confirmed.stage).toBe('guidance')
    const file = summaryText(confirmed, today)
    expect(file).toContain('3 महीने')
    expect(file).toContain('₹15,000')
    expect(file).toContain('155214')
    expect(file).not.toContain('45,000')
    expect(() =>
      summaryText(sessionReducer(confirmed, { type: 'edit', key: 'state' })),
    ).toThrow()
  })
  test('Bengaluru opening skips supplied details; explicit unknown and missing coverage survive export', () => {
    const s = answer(start(), bengaluru[0])
    expect(s.focus).toBe('payday')
    expect(s.facts.amount.value).toBe('4200000')
    const reviewed = bengaluru.slice(1).reduce(answer, s)
    expect(reviewed.facts.payday.status).toBe('unknown')
    expect(reviewed.facts.payday.support?.snippet).toBe('Pata nahi')
    const confirmed = answer(reviewed, 'हाँ, सब सही है।')
    expect(confirmed.stage).toBe('guidance')
    expect(summaryText(confirmed, today)).toContain('सत्यापित नहीं')
    expect(summaryText(confirmed, today)).not.toContain('155214')
  })
  test('an unclear correction or mixed affirmative never confirms', () => {
    expect(answer(atReview(), 'teen tha').stage).toBe('review')
    expect(
      answer(atReview(), 'haan par teen mahine').confirmedRevision,
    ).toBeNull()
  })
  test('a row edit updates that row only and reset discards every answer', () => {
    const s = sessionReducer(atReview(), { type: 'edit', key: 'amount' })
    const changed = answer(s, 'बीस हज़ार रुपये प्रति दिन')
    expect(changed.facts.amount.value).toBe('2000000')
    expect(changed.facts.unit.value).toBe('प्रति महीना')
    expect(sessionReducer(changed, { type: 'reset' })).toEqual(initialSession())
  })
})
test('evidence follows worker reports, guidance fails closed for empty, ambiguous and stale coverage', () => {
  const s = atReview()
  expect(guidanceFor(s, today)?.id).toContain('delhi')
  expect(guidanceFor(s, today, [])).toBeNull()
  expect(
    guidanceFor(s, today, [...reviewedGuidance, ...reviewedGuidance]),
  ).toBeNull()
  expect(guidanceFor(s, new Date('2028-01-01'))).toBeNull()
  expect(evidenceFor(s).join(' ')).toContain('WhatsApp')
  const unsupported = answer(
    sessionReducer(s, { type: 'edit', key: 'state' }),
    'हरियाणा',
  )
  expect(guidanceFor(unsupported, today)).toBeNull()
})
test('clarifies ambiguous amounts, dates and NCR without guessing', () => {
  expect(extract('pandrah', 'amount')[0].ambiguous).toBe(true)
  expect(extract('5/6', 'payday')[0].ambiguous).toBe(true)
  expect(extract('Delhi NCR', 'state')[0].ambiguous).toBe(true)
  expect(extract('₹15,000 total', 'amount').map((c) => c.key)).toEqual([
    'total',
  ])
})
test('duration and recurring payday do not imply pay basis', () => {
  expect(extract('दो महीने की सैलरी नहीं मिली').map((c) => c.key)).toEqual([
    'issue',
    'period',
  ])
  expect(extract('हर महीने की सात तारीख़').map((c) => c.key)).toEqual([
    'payday',
  ])
})
test('fractional or compound spoken amounts require clarification', () => {
  expect(
    extract('साढ़े पंद्रह हज़ार रुपये', 'amount').find(
      (c) => c.key === 'amount',
    )?.ambiguous,
  ).toBe(true)
})
test('contradictory workplace city and state trigger location clarification before review', () => {
  const s = answer(answer(start(), delhi[0]), 'Haryana, New Delhi')
  expect(s.facts.city.status).toBe('ambiguous')
  expect(s.focus).toBe('city')
  const fixed = answer(s, 'Gurugram')
  expect(fixed.facts.state.value).toBe('हरियाणा')
  expect(fixed.facts.city.status).toBe('reported')
})
test('a contractor or a worker denying direct shop employment cannot match the contact rule', () => {
  const s = sessionReducer(atReview(), { type: 'edit', key: 'arrangement' })
  expect(
    guidanceFor(
      answer(s, 'Dukaan ka employee seedha maalik ke liye nahi hoon'),
      today,
    ),
  ).toBeNull()
})
test('unsupported partial-pay stories do not become fully unpaid periods', () => {
  const s = answer(
    start(),
    'Do mahine ki salary ka aadha paisa mila, aadha baaki hai',
  )
  expect(s.facts.issue.value).not.toBe('unpaid_wages')
})
test('a reported outstanding total stays separate from the rate', () => {
  const s = answer(start(), 'My salary is unpaid. Total 30000 rupees')
  expect(s.facts.amount.status).toBe('missing')
  expect(s.facts.total.value).toBe('3000000')
})

test('next steps use the confirmed period and rate, and preserve uncertainty', () => {
  const review = atReview()
  expect(() => workerWords(review, 'employer')).toThrow()
  const corrected = answer(answer(review, 'Do nahi, teen mahine'), 'haan')
  const message = workerWords(corrected, 'employer')
  expect(message).toContain('3 महीने की तनख़्वाह बाकी')
  expect(message).toContain('₹15,000 प्रति महीना')
  expect(message).not.toContain('45,000')
  expect(workerWords(corrected, 'help')).toContain('कौन से रिकॉर्ड')
  const unknown = answer(
    sessionReducer(corrected, { type: 'edit', key: 'period' }),
    'पता नहीं',
  )
  expect(workerWords(answer(unknown, 'हाँ'), 'employer')).not.toContain(
    '3 महीने',
  )
})
test('routes an explicit spoken choice and asks again on conflicting or negated choices', () => {
  expect(spokenChoice('मुझे अपनी तनख़्वाह माँगनी है')).toBe('employer')
  expect(spokenChoice('Mujhe bahar se madad chahiye')).toBe('help')
  expect(spokenChoice('मदद नहीं चाहिए')).toBeNull()
  expect(spokenChoice('employer or help')).toBeNull()
})

test('exports only opted-in additions and keeps suggested records separate from possessions', () => {
  const confirmed = answer(atReview(), 'हाँ')
  const selected = 'अगर उपलब्ध हो तो पिछली वेतन पर्ची देखें।'
  const draft = 'नमस्ते।\nकृपया भुगतान की तारीख़ बताइए।'
  const file = summaryText(confirmed, today, {
    action: 'employer',
    suggestions: [selected],
    message: draft,
  })
  expect(file).toContain('मेरा अगला कदम: भुगतान की तारीख़ पूछना।')
  expect(file).toContain('मेरा चुना हुआ संदेश\n' + draft)
  expect(file).toContain('मुझे ढूँढना या सँभालना है\n• ' + selected)
  expect(file.split('मुझे ढूँढना')[0]).not.toContain(selected)
  expect(file).not.toContain('155214')
  const help = summaryText(confirmed, today, {
    action: 'help',
    suggestions: [],
  })
  expect(help).toContain('155214')
  expect(help).not.toContain('मेरा चुना हुआ संदेश')
  expect(() =>
    summaryText(atReview(), today, { message: draft, suggestions: [] }),
  ).toThrow()
  expect(() => summaryText(confirmed, today, { suggestions: [] })).toThrow()
  expect(spokenChoice('पहले मैं भुगतान की तारीख़ पूछूँगा')).toBe('employer')
})

test('review explains only the latest actual correction and retains the exact supporting words', () => {
  const original = atReview()
  const correction = answer(original, 'Do nahi, teen mahine.')
  expect(correction.changed).toEqual({ key: 'period', before: '2 महीने' })
  expect(
    rows(correction).find((r) => r.key === 'period')?.support,
  ).toMatchObject({ snippet: 'Do nahi, teen mahine', channel: 'voice' })
  expect(reviewPrompt(correction)).toContain('3 महीने')
  expect(reviewPrompt(correction)).toContain('15,000 रुपये प्रति महीना')
  expect(reviewPrompt(correction)).not.toContain('काम का राज्य')
  expect(readback(correction)).toContain('काम का राज्य')
  expect(answer(correction, '3 महीने').changed).toBeNull()
  expect(answer(correction, 'hmm').changed).toBeNull()
  const again = answer(correction, 'चार महीने')
  expect(again.changed?.before).toBe('3 महीने')
  const confirmed = answer(again, 'haan')
  expect(confirmed.changed).toBeNull()
  expect(summaryText(confirmed, today)).not.toContain('Do nahi')
  expect(sessionReducer(correction, { type: 'reset' })).toEqual(
    initialSession(),
  )
})
test('clarifying an edit compares with the original reviewed amount and does not invent speech for a skip', () => {
  const editing = sessionReducer(atReview(), { type: 'edit', key: 'amount' })
  const unclear = answer(editing, '15000 या 16000')
  expect(unclear.focus).toBe('amount')
  expect(unclear.changed).toBeNull()
  const fixed = sessionReducer(unclear, {
    type: 'answer',
    text: '16000 रुपये',
    channel: 'text',
  })
  expect(fixed.changed).toEqual({ key: 'amount', before: '₹15,000' })
  expect(fixed.facts.amount.support?.channel).toBe('text')
  const skipped = sessionReducer(editing, {
    type: 'answer',
    text: 'पता नहीं',
    channel: 'control',
  })
  expect(skipped.facts.amount.support?.channel).toBe('control')
  expect(skipped.changed?.before).toBe('₹15,000')
  expect(reviewPrompt(skipped)).not.toContain('15,000')
})

import { expect, test } from 'vitest'
import { emptyCase } from '../src/core/case'
import { asksForCoaching, coachReply } from '../src/flows/unpaidWages/followUp'
import { summaryText } from '../src/core/export'
function fixture(records: string) {
  const data = emptyCase()
  data.facts.records = {
    status: 'reported',
    value: records,
    support: { channel: 'text', turn: 1, snippet: records },
  }
  data.confirmedRevision = data.revision
  return data
}
test('answers in context, advances without repeating suggestions, and preserves the confirmed file', () => {
  const data = fixture('Attendance ki photo aur WhatsApp messages')
  const original = summaryText(data)
  const first = coachReply(data, undefined, 'कौन सा रिकॉर्ड देखूँ?', true)
  expect(first.topic).toBe('messages')
  const yes = coachReply(data, first, 'हाँ', true)
  expect(yes.reply).toContain('आसपास की बात')
  expect(yes.topic).toBe('attendance')
  let turn = yes
  for (let i = 0; i < 8 && turn.topic; i++)
    turn = coachReply(data, turn, 'नहीं', true)
  expect(turn.topic).toBeNull()
  expect(turn.reply).toContain('सत्यापित हेल्पलाइन')
  expect(summaryText(data)).toBe(original)
})
test('handles missing records, specific questions and absent guidance', () => {
  const data = fixture('कोई रिकॉर्ड नहीं है')
  expect(coachReply(data, undefined, '', false).topic).toBe('notes')
  expect(
    coachReply(data, undefined, 'bank statement kaise rakhu?', false).topic,
  ).toBe('payment')
  expect(coachReply(data, undefined, 'payslip nahi hai', false).topic).not.toBe(
    'pay',
  )
  const next = coachReply(data, undefined, 'maalik ka jawab nahi aaya', false)
  expect(next.reply).toContain('संदेश की तारीख़')
  expect(next.reply).toContain('सत्यापित संपर्क नहीं')
  expect(asksForCoaching('ab kya karu')).toBe(true)
  expect(asksForCoaching('kaun sa saboot rakhu')).toBe(true)
  expect(
    coachReply(data, undefined, 'weather forecast', false).topic,
  ).toBeNull()
})

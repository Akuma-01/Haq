import { expect, test } from 'vitest'
import {
  contactAnswer,
  contactQuestions,
  followUpRequests,
} from '../src/flows/unpaidWages/priorContact'
import { workerWords } from '../src/flows/unpaidWages/actions'
import { emptyCase } from '../src/core/case'
import { summaryText } from '../src/core/export'

test('every displayed answer has a route', () => {
  for (const [step, question] of Object.entries(contactQuestions)) {
    for (const label of question.options)
      expect(
        contactAnswer(step as keyof typeof contactQuestions, label),
        label,
      ).not.toBeNull()
  }
})

test('qualifies a reported promise before describing it as overdue', () => {
  const input = 'HR ko do baar WhatsApp kiya. Bola Friday ko denge.'
  expect(contactAnswer('contact', input)).toEqual({ question: 'timing' })
  expect(contactAnswer('contact', 'एचआर ने कहा शुक्रवार को देंगे')).toEqual({
    question: 'timing',
  })
  expect(contactAnswer('timing', 'Friday')).toBeNull()
  expect(contactAnswer('timing', 'Beet gaya')).toEqual({ path: 'overdue' })
  expect(contactAnswer('timing', 'abhi nahi beeta')).toEqual({
    path: 'upcoming',
  })
  expect(contactAnswer('timing', 'पता नहीं')).toEqual({ path: 'followUp' })
})

test('routes first contact, previous outreach and reluctance separately', () => {
  expect(contactAnswer('contact', 'abhi baat nahi ki')).toEqual({
    path: 'first',
  })
  expect(contactAnswer('contact', 'शुक्रवार को एचआर को लिखा था')).toEqual({
    question: 'reply',
  })
  expect(contactAnswer('reply', 'unhone kaha pata nahi')).toEqual({
    path: 'followUp',
  })
  expect(contactAnswer('contact', 'likha tha par jawab nahi mila')).toEqual({
    path: 'followUp',
  })
  expect(
    contactAnswer(
      'reply',
      'I asked twice but I don’t want to contact them again',
    ),
  ).toEqual({ path: 'private' })
  expect(contactAnswer('contact', 'nahi, dar lagta hai')).toEqual({
    path: 'private',
  })
  expect(contactAnswer('contact', 'skip')).toEqual({ path: 'skip' })
  expect(contactAnswer('contact', 'Friday')).toBeNull()
  expect(contactAnswer('contact', 'do mahine beet gaye')).toBeNull()
  expect(contactAnswer('contact', 'मेरी तनख़्वाह अभी बाकी है')).toBeNull()
})

test('follow-up wording can be saved by choice without adding contact history to confirmed facts', () => {
  const data = emptyCase()
  data.confirmedRevision = data.revision
  const original = summaryText(data)
  const overdue = workerWords(data, 'employer', followUpRequests.overdue)
  expect(overdue).toContain('नई तारीख़')
  expect(
    workerWords(data, 'employer', followUpRequests.upcoming),
  ).not.toContain('बीत गई')
  expect(
    workerWords(data, 'employer', followUpRequests.followUp),
  ).not.toContain('बीत गई')
  expect(
    summaryText(data, new Date(), { suggestions: [], message: overdue }),
  ).toContain(overdue)
  expect(summaryText(data)).toBe(original)
})

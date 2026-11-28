import { breakdownDraft } from '../shortPay/outcome'
import { isShortPay, type CaseData } from '../../core/case'
import { workerWords } from './actions'
import { followUpRequests, type ContactPath } from './priorContact'
import { displayValue } from './questions'

export const draftLanguages = [
  { tag: 'hi', label: 'हिन्दी' },
  { tag: 'hi-Latn', label: 'Roman Hindi' },
  { tag: 'en', label: 'English' },
] as const
export type DraftLanguage = (typeof draftLanguages)[number]['tag']

const text = {
  en: {
    greeting: 'Hello.',
    unpaid: (period: string) =>
      `My pay${period ? ' for ' + period : ''} is still outstanding.`,
    enquiry: 'I would like to ask about my pay.',
    pay: (amount: string, basis: string) =>
      `My agreed pay is ${amount} ${basis}.`,
    first: 'Could you please let me know when I will be paid?',
    followUp:
      'I am following up on my earlier enquiry. Could you please confirm the payment date in writing?',
    overdue:
      'The payment date we discussed has passed. Could you please confirm the new payment date in writing?',
    upcoming:
      'Could you please confirm the payment date we discussed in writing?',
  },
  'hi-Latn': {
    greeting: 'Namaste.',
    unpaid: (period: string) =>
      `Meri ${period ? period + ' ki ' : ''}tankhwaah abhi baaki hai.`,
    enquiry: 'Mujhe apni tankhwaah ke baare mein jaanna hai.',
    pay: (amount: string, basis: string) =>
      `Meri tay tankhwaah ${amount} ${basis} hai.`,
    first: 'Kripya bataiye ki bhugtaan kab hoga.',
    followUp:
      'Maine pehle bhi apni tankhwaah ke baare mein poochha tha. Kripya bhugtaan ki tareekh likhkar bataiye.',
    overdue:
      'Bhugtaan ki jis tareekh par baat hui thi, woh beet gayi hai. Kripya nayi tareekh likhkar bataiye.',
    upcoming:
      'Bhugtaan ki jis tareekh par baat hui thi, kripya uski likhkar pushti kar dein.',
  },
}

const durations = {
  महीने: ['month', 'mahine'],
  हफ़्ते: ['week', 'hafte'],
  दिन: ['day', 'din'],
} as const
const payBasis = new Map([
  ['प्रति महीना', { en: 'per month', 'hi-Latn': 'har mahine' }],
  ['प्रति हफ़्ता', { en: 'per week', 'hi-Latn': 'har hafte' }],
  ['प्रति दिन', { en: 'per day', 'hi-Latn': 'har din' }],
])

function periodWords(value: string, language: 'en' | 'hi-Latn') {
  const count = value.split(' ')[0]
  for (const [unit, [english, roman]] of Object.entries(durations)) {
    if (/^\d+$/.test(count) && value === count + ' ' + unit)
      return language === 'en'
        ? count + ' ' + english + (count === '1' ? '' : 's')
        : count + ' ' + roman
  }
  // Free-form answers can contain dates and qualifiers. Keep the worker's words.
  return `“${value}”`
}

export function employerDraft(
  data: CaseData,
  path: ContactPath,
  language: DraftLanguage,
) {
  if (isShortPay(data.facts)) return breakdownDraft(data, language)
  if (language === 'hi')
    return workerWords(data, 'employer', followUpRequests[path])
  if (data.confirmedRevision !== data.revision)
    throw new Error('पहले अपने तथ्य जाँचें।')
  const { issue, period, amount, unit } = data.facts
  const t = text[language]
  const parts = [t.greeting]
  if (issue.status === 'reported' && issue.value === 'unpaid_wages') {
    const duration =
      period.status === 'reported' && period.value
        ? periodWords(period.value, language)
        : ''
    parts.push(t.unpaid(duration))
  } else parts.push(t.enquiry)
  if (
    amount.status === 'reported' &&
    amount.value &&
    unit.status === 'reported' &&
    unit.value
  ) {
    const basis = payBasis.get(unit.value)?.[language] ?? `(“${unit.value}”)`
    parts.push(t.pay(displayValue('amount', amount), basis))
  }
  const request =
    path === 'overdue' || path === 'upcoming' || path === 'followUp'
      ? path
      : 'first'
  parts.push(t[request])
  return parts.join(' ')
}

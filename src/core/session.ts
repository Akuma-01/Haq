import {
  emptyCase,
  caseFields,
  isShortPay,
  missing,
  type CaseData,
  type Channel,
  type FieldKey,
  type Fact,
} from './case'
import {
  extract,
  isSkip,
  isYes,
  type Candidate,
} from '../flows/unpaidWages/extract'
import { describesShortPay, shortPayAnswers } from '../flows/shortPay/intake'
import { labels, questions, displayValue } from '../flows/unpaidWages/questions'

export type Stage = 'start' | 'intake' | 'review' | 'guidance'
export type Session = CaseData & {
  stage: Stage
  focus: FieldKey | null
  editing: boolean
  turn: number
  last: string
  hint: string
  changed: { key: FieldKey; before: string } | null
  reviewBefore: CaseData['facts'] | null
}
export const initialSession = (): Session => ({
  ...emptyCase(),
  stage: 'start',
  focus: 'issue',
  editing: false,
  turn: 0,
  last: '',
  hint: '',
  changed: null,
  reviewBefore: null,
})
export type Action =
  | { type: 'start' | 'reset' | 'reopen' }
  | { type: 'edit'; key: FieldKey }
  | { type: 'confirm'; revision: number }
  | { type: 'answer'; text: string; channel: Channel }
export const complete = (fact: Fact) =>
  fact.status === 'reported' || fact.status === 'unknown'
export function nextQuestion(facts: CaseData['facts']) {
  const keys = caseFields(facts)
  return (
    keys.find((k) => facts[k].status === 'ambiguous') ??
    keys.find((k) => k !== 'total' && !complete(facts[k])) ??
    null
  )
}
export function question(s: Session) {
  if (!s.focus) return 'क्या ये सारी बातें सही हैं?'
  if (s.hint) return s.hint
  if (s.facts[s.focus].status === 'ambiguous') {
    const clarifiers: Partial<Record<FieldKey, string>> = {
      issue: questions.issue,
      amount: 'तय वेतन की पूरी रकम रुपये में बताइए।',
      total: 'कुल बकाया रकम रुपये में कितनी है?',
      state: 'आपके काम की जगह किस एक राज्य में है?',
      city: 'काम वाले शहर का नाम क्या है?',
      payday: 'तारीख़ को शब्दों में बताइए, जैसे हर महीने की सात तारीख़।',
      period: 'कितने दिन या महीने की तनख़्वाह रुकी है?',
    }
    return clarifiers[s.focus] ?? questions[s.focus]
  }
  return questions[s.focus]
}
export function sessionReducer(s: Session, action: Action): Session {
  switch (action.type) {
    case 'reset':
      return initialSession()
    case 'start':
      return s.stage === 'start' ? { ...s, stage: 'intake' } : s
    case 'reopen':
      return {
        ...s,
        stage: 'review',
        confirmedRevision: null,
        hint: '',
        changed: null,
        reviewBefore: null,
      }
    case 'edit':
      return {
        ...s,
        stage: 'review',
        focus: action.key,
        editing: true,
        changed: null,
        reviewBefore: s.facts,
        confirmedRevision: null,
        hint: '',
      }
    case 'confirm': {
      if (
        s.stage !== 'review' ||
        s.focus ||
        s.revision !== action.revision ||
        nextQuestion(s.facts)
      )
        return s
      return {
        ...s,
        stage: 'guidance',
        confirmedRevision: s.revision,
        changed: null,
        reviewBefore: null,
        hint: '',
      }
    }
    case 'answer': {
      const input = action.text.trim()
      if (!input || s.stage === 'start' || s.stage === 'guidance') return s
      const turn = s.turn + 1
      const base = { ...s, last: input, turn, hint: '', changed: null }
      if (s.stage === 'review' && !s.focus && isYes(input))
        return sessionReducer(base, { type: 'confirm', revision: s.revision })
      const skip = isSkip(input)
      const checkingIssue = s.focus === 'issue'
      const short = checkingIssue
        ? describesShortPay(input)
        : isShortPay(s.facts)
      const candidates =
        skip && s.focus
          ? [{ key: s.focus, value: '', snippet: input }]
          : short
            ? shortPayAnswers(input, s.focus ?? undefined)
            : extract(input, s.focus ?? undefined)
      let accepted: Candidate[] = candidates
      // A row edit is scoped to that row. In free review accept only one unambiguous target.
      if (s.editing && s.focus)
        accepted = candidates.filter((c) => c.key === s.focus)
      if (s.stage === 'review' && !s.focus && candidates.length !== 1)
        accepted = []
      if (!accepted.length) {
        const hint = !s.focus
          ? short
            ? 'कौन सी रकम बदलनी है? जैसे कहें “मुझे तेरह हज़ार मिले”, या पंक्ति में बदलें चुनें।'
            : 'कौन सी बात बदलनी है? जैसे कहें “दो नहीं, तीन महीने”, या नीचे बदलें चुनें।'
          : questions[s.focus]
        return { ...base, hint }
      }
      const facts = { ...s.facts }
      for (const c of accepted) {
        const old = facts[c.key]
        if (old.status === 'reported' && old.value === c.value) continue
        const conflict =
          s.stage === 'intake' &&
          s.focus !== c.key &&
          old.status === 'reported' &&
          old.value !== c.value
        facts[c.key] = {
          value: skip ? null : c.value,
          status: skip
            ? 'unknown'
            : c.ambiguous || conflict
              ? 'ambiguous'
              : 'reported',
          support: { snippet: c.snippet, channel: action.channel, turn },
        }
      }
      if (isShortPay(facts) !== isShortPay(s.facts)) {
        const active = caseFields(facts)
        for (const key of caseFields(s.facts))
          if (!active.includes(key)) facts[key] = missing()
      }
      if (
        isShortPay(facts) &&
        facts.payPeriod !== s.facts.payPeriod &&
        complete(s.facts.comparable)
      ) {
        facts.comparable = missing()
      }
      const cityStates: Record<string, string> = {
        'नई दिल्ली': 'दिल्ली',
        दिल्ली: 'दिल्ली',
        बेंगलुरु: 'कर्नाटक',
        मुंबई: 'महाराष्ट्र',
        नोएडा: 'उत्तर प्रदेश',
        गुरुग्राम: 'हरियाणा',
        पुणे: 'महाराष्ट्र',
        जयपुर: 'राजस्थान',
        पटना: 'बिहार',
      }
      const knownState = facts.city.value
        ? cityStates[facts.city.value]
        : undefined
      if (
        facts.city.status === 'reported' &&
        facts.state.status === 'reported' &&
        knownState &&
        facts.state.value !== knownState
      ) {
        facts.city = { ...facts.city, status: 'ambiguous' }
      }
      const focus = nextQuestion(facts)
      // Keep the baseline through clarifications so a rejected guess never becomes the old value.
      const before = s.stage === 'review' ? (s.reviewBefore ?? s.facts) : null
      let changed: Session['changed'] = null
      if (before && !focus && isShortPay(before) === isShortPay(facts)) {
        const differences = caseFields(facts).filter(
          (key) =>
            before[key].value !== facts[key].value ||
            before[key].status !== facts[key].status,
        )
        if (differences.length === 1 && complete(before[differences[0]])) {
          const key = differences[0]
          changed = { key, before: displayValue(key, before[key]) }
        }
      }
      return {
        ...base,
        facts,
        revision: s.revision + 1,
        confirmedRevision: null,
        focus,
        stage: focus && s.stage !== 'review' ? 'intake' : 'review',
        editing: s.stage === 'review' && !!focus,
        changed,
        reviewBefore: focus ? before : null,
      }
    }
  }
}
export function rows(s: CaseData) {
  return caseFields(s.facts)
    .filter((k) => k !== 'total' || s.facts.total.status !== 'missing')
    .map((key) => ({
      key,
      label: labels[key],
      value: displayValue(key, s.facts[key]),
      support: s.facts[key].support,
    }))
}
export function readback(s: CaseData) {
  return (
    rows(s)
      .map(
        (r) =>
          r.label + '। ' + r.value.replace(/₹([\d,.]+)/g, '$1 रुपये') + '।',
      )
      .join(' ') + ' क्या सब सही है?'
  )
}

export function rateForPeriodCorrection(s: Session) {
  const { amount, unit } = s.facts
  if (
    s.changed?.key !== 'period' ||
    amount.status !== 'reported' ||
    unit.status !== 'reported'
  )
    return ''
  return displayValue('amount', amount) + ' ' + displayValue('unit', unit)
}

export function reviewPrompt(s: Session) {
  if (s.hint) return s.hint
  if (!s.changed) return readback(s)
  const key = s.changed.key
  const value = displayValue(key, s.facts[key])
  const rate = rateForPeriodCorrection(s)
  return (
    labels[key] +
    ' अब ' +
    value +
    '। ' +
    (rate ? 'तय वेतन ' + rate + '। ' : '') +
    'क्या अब सब सही है?'
  ).replace(/₹([\d,.]+)/g, '$1 रुपये')
}

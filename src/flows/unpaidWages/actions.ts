import type { CaseData } from '../../core/case'
import { displayValue } from './questions'

export const choicePrompt =
  'अब आप क्या करना चाहेंगे? कहें “तनख़्वाह माँगनी है” या “बाहर से मदद चाहिए।” आप “कौन सा रिकॉर्ड देखूँ?” भी पूछ सकते हैं।'
export type WorkerChoice = 'employer' | 'help'

export function spokenChoice(text: string): WorkerChoice | null {
  const s = text.normalize('NFC').toLowerCase()
  if (/नहीं|नही|nahi|nhi|\bnot\b|don't/.test(s)) return null
  const help = /मदद|सहायता|हेल्प|helpline|help|madad|बाहर|bahar/.test(s)
  const employer =
    /माँग|मांग|मालिक|नियोक्ता|संदेश|मैसेज|employer|message|हिसाब|hisaab|hisab|breakdown|maang|mangni|maalik|भुगतान की तारीख़? पूछ|payment (?:ki )?date (?:pooch|puch)/.test(
      s,
    )
  if (help === employer) return null
  return help ? 'help' : 'employer'
}

export function workerWords(
  data: CaseData,
  choice: WorkerChoice,
  request = 'कृपया बताइए भुगतान कब होगा।',
) {
  if (data.confirmedRevision !== data.revision)
    throw new Error('पहले अपने तथ्य जाँचें।')
  const { issue, period, amount, unit } = data.facts
  const unpaid = issue.status === 'reported' && issue.value === 'unpaid_wages'
  const duration =
    period.status === 'reported' && period.value ? period.value + ' की ' : ''
  const parts = ['नमस्ते।']
  if (unpaid) parts.push('मेरी ' + duration + 'तनख़्वाह बाकी है।')
  else parts.push('मुझे अपनी तनख़्वाह के बारे में जानकारी चाहिए।')
  if (amount.status === 'reported' && unit.status === 'reported')
    parts.push(
      'मेरा तय वेतन ' +
        displayValue('amount', amount) +
        ' ' +
        unit.value +
        ' है।',
    )
  parts.push(
    choice === 'help'
      ? 'इस बारे में किससे बात करूँ और कौन से रिकॉर्ड तैयार रखूँ?'
      : request,
  )
  return parts.join(' ')
}

import type { CaseData } from '../../core/case'
import type { DraftLanguage } from '../unpaidWages/employerDraft'
import { takeHome, grossPay } from './intake'

export const breakdownAction = 'वेतन का लिखित हिसाब माँगना'
export const shortPayGap =
  'कम वेतन की इस शिकायत के लिए हक़ के पास अभी सत्यापित संपर्क नहीं है। आप सारांश और रिकॉर्ड की सूची रख सकते हैं।'
export const recordsTip =
  'इस अवधि की वेतन पर्ची में कुल वेतन, कटौतियाँ और हाथ में मिलने वाली रकम देखें। उसे उसी अवधि की बैंक एंट्री या नकद रसीद से मिलाएँ।'

const reported = (
  data: CaseData,
  key: 'basis' | 'expected' | 'received' | 'comparable',
) => (data.facts[key].status === 'reported' ? data.facts[key].value : null)

function paise(value: string | null) {
  if (value === null || !/^\d+$/.test(value)) return null
  const amount = Number(value)
  return Number.isSafeInteger(amount) ? amount : null
}
const rupees = (amount: number) =>
  '₹' + (amount / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })

export function comparison(data: CaseData) {
  const expected = paise(reported(data, 'expected'))
  const received = paise(reported(data, 'received'))
  const basis = reported(data, 'basis')
  const comparable =
    reported(data, 'comparable') === 'हाँ' && basis === takeHome
  const difference =
    comparable && expected !== null && received !== null && expected > received
      ? rupees(expected - received)
      : null
  return {
    expected: expected === null ? null : rupees(expected),
    received: received === null ? null : rupees(received),
    basis,
    difference,
  }
}

export function breakdownDraft(data: CaseData, language: DraftLanguage) {
  if (data.revision !== data.confirmedRevision)
    throw new Error('पहले अपने तथ्य जाँचें।')
  const { expected, received, basis, difference } = comparison(data)
  const lines: string[] = []
  if (language === 'en') {
    lines.push('Hello.')
    if (received) lines.push(`I received ${received} for this pay period.`)
    if (expected)
      lines.push(
        basis === grossPay
          ? `My agreed pay before deductions is ${expected}.`
          : basis === takeHome
            ? `My usual take-home pay is ${expected}.`
            : `I expected ${expected}.`,
      )
    lines.push(
      difference
        ? `Could you please provide a written breakdown explaining the ${difference} difference?`
        : 'Could you please provide a written breakdown of my pay and any deductions for this period?',
    )
  } else if (language === 'hi-Latn') {
    lines.push('Namaste.')
    if (received) lines.push(`Is baar mujhe ${received} mile.`)
    if (expected)
      lines.push(
        basis === grossPay
          ? `Katauti se pehle meri tay rakam ${expected} hai.`
          : basis === takeHome
            ? `Aam taur par mujhe haath mein ${expected} milte hain.`
            : `Mujhe ${expected} ki ummeed thi.`,
      )
    lines.push(
      difference
        ? `Kya aap ${difference} ke farq ka hisaab likhkar bata sakte hain?`
        : 'Kripya is baar ki tankhwaah aur kisi bhi katauti ka hisaab likhkar bataiye.',
    )
  } else {
    lines.push('नमस्ते।')
    if (received) lines.push(`इस बार मुझे ${received} मिले।`)
    if (expected)
      lines.push(
        basis === grossPay
          ? `कटौती से पहले मेरी तय रकम ${expected} है।`
          : basis === takeHome
            ? `आम तौर पर मुझे हाथ में ${expected} मिलते हैं।`
            : `मुझे ${expected} की उम्मीद थी।`,
      )
    lines.push(
      difference
        ? `क्या आप ${difference} के फ़र्क का हिसाब लिखकर बता सकते हैं?`
        : 'कृपया इस अवधि के वेतन और किसी भी कटौती का हिसाब लिखकर बताइए।',
    )
  }
  return lines.join(' ')
}

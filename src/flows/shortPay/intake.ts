import type { FieldKey } from '../../core/case'
import {
  extract,
  isYes,
  normalize,
  type Candidate,
} from '../unpaidWages/extract'

export const takeHome = 'आम तौर पर हाथ में मिलने वाली रकम'
export const agreedPay = 'तय वेतन (हाथ में मिलने वाली रकम स्पष्ट नहीं)'
export const grossPay = 'कटौती से पहले की तय रकम'
const expected =
  /take[ -]?home|usually|normally|expected|agreed|gross|\baam (?:taur|tor) (?:par|pe)|aamtaur|ume?me?ed|milne (?:the|thay)|मिलने थे|milte (?:hain|hai)|aate (?:hain|hai)|tay (?:salary|rak[a]?m)|आम तौर|आमतौर|उम्मीद|मिलते हैं|आते हैं|तय रकम|ग्रॉस/i
const received =
  /received|credited|\bgot\b|actually paid|\b(?:aaye|aye|aay[eai]|mile|mila|mili)\b|आए|आये|मिले|मिली|मिला|जमा हुए/i
const lessPay =
  /underpaid|short[ -]?pay|paid (?:me )?less|(?:got|received) less|partial pay|paid (?:only )?half|half (?:my )?(?:salary|pay)|aadhi (?:salary|tankh)|unexplained deduction|salary.{0,15}(?:kam mili|kat gayi|aadha)|kam (?:salary|paise|pagar|mili|mile)|kam (?:aaye|aaya)|कम (?:मिली|मिले|मिला|आए|आये|पैसे|वेतन|तनख़्वाह|सैलरी)|(?:सैलरी|तनख़्वाह|वेतन).{0,12}(?:कट गई|कम आई)|आध[ाी] (?:पैसा|वेतन|सैलरी)|कटौती हुई|सैलरी कटी|वेतन कटा|तनख़्वाह कटी/i
const deniedShortPay =
  /(?:कम|कम पैसे) नहीं|kam nahi|not (?:underpaid|paid less)|no deduction/i
const shared = new Set<FieldKey>(['state', 'city', 'arrangement', 'records'])

function basisValue(text: string): string | undefined {
  const gross =
    /gross|before deductions?|कटौती से पहले|ग्रॉस|कटने से पहले|katauti se pehle/i.test(
      text,
    )
  const agreed = /agreed|tay (?:salary|rak[a]?m)|तय (?:सैलरी|रकम|वेतन)/i.test(
    text,
  )
  const net =
    /take[ -]?home|\bnet\b|in.hand|haath mein|hath me|khaate mein|khate me|हाथ में|खाते में|हाथ की रकम|नेट (?:वेतन|सैलरी)/i.test(
      text,
    )
  if ((gross && net) || /nahi|नहीं|नही|\bnot\b/i.test(text)) return
  if (gross) return grossPay
  if (net) return takeHome
  if (agreed) return agreedPay
}

// A reported shortfall is neither the expected pay nor the amount deposited.
const differenceOnly =
  /(?:कम|kam) (?:मिले|मिली|मिला|आए|mile|mili|mila|aaye)|less (?:than|this)|(?:rupees?|dollars?) (?:less|short)|short (?:by|of)|deducted|काटे|कटे|काट लिए/i

function money(key: 'expected' | 'received', phrase: string): Candidate {
  if (
    /नहीं|नही|nahi|didn.t|did not|wasn.t|less than|से कम|से ज़्यादा/i.test(
      phrase,
    )
  )
    return { key, value: phrase, snippet: phrase, ambiguous: true }
  if (differenceOnly.test(phrase))
    return { key, value: phrase, snippet: phrase, ambiguous: true }
  const amount = extract(phrase, 'amount').find((c) => c.key === 'amount')
  return amount
    ? { ...amount, key, snippet: phrase }
    : { key, value: phrase, snippet: phrase, ambiguous: true }
}

function clauses(input: string) {
  return input
    .split(
      /(?<!\d)\.|\.(?!\d)|[।!?;\n]|,(?!\d)|\s+(?:but|lekin|magar|लेकिन|मगर)\s+|\s+(?=(?:aam (?:taur|tor)|आम तौर|आमतौर|usually|normally|is baar|इस बार|इस महीने|is mahine|this month|this time))/iu,
    )
    .map((s) => s.trim())
    .filter(Boolean)
}

function taggedAmounts(input: string) {
  const amounts = new Map<FieldKey, Candidate>()
  function add(amount: Candidate) {
    const existing = amounts.get(amount.key)
    if (existing && existing.value !== amount.value)
      amounts.set(amount.key, {
        key: amount.key,
        value: input,
        snippet: input,
        ambiguous: true,
      })
    else amounts.set(amount.key, amount)
  }
  for (const phrase of clauses(input)) {
    if (!/\d/u.test(normalize(phrase)) || differenceOnly.test(phrase)) continue
    const parts = phrase
      .split(/\b(instead of|ki jagah)\b|(की जगह|की बजाय)/i)
      .filter(Boolean)
    if (parts.length === 3 && received.test(phrase)) {
      const [left, link, right] = parts
      const receivedFirst = link.toLowerCase() === 'instead of'
      add(money(receivedFirst ? 'received' : 'expected', left.trim()))
      add(money(receivedFirst ? 'expected' : 'received', right.trim()))
      continue
    }
    const usual = expected.test(phrase)
    if (!usual && !received.test(phrase)) continue
    // A negated receipt or a standalone deduction amount is not money received.
    if (/नहीं|नही|nahi|didn.t|not received|deducted|काटे|कटे/i.test(phrase))
      continue
    add(money(usual ? 'expected' : 'received', phrase))
  }
  return [...amounts.values()]
}

export function describesShortPay(input: string) {
  if (deniedShortPay.test(input)) return false
  if (lessPay.test(input)) return true
  const amounts = taggedAmounts(input)
  const usual = amounts.find((c) => c.key === 'expected' && !c.ambiguous)
  const paid = amounts.find((c) => c.key === 'received' && !c.ambiguous)
  return !!usual && !!paid && Number(usual.value) > Number(paid.value)
}

export function shortPayAnswers(input: string, focus?: FieldKey): Candidate[] {
  const fact = (
    key: FieldKey,
    value: string,
    ambiguous = false,
  ): Candidate => ({ key, value, snippet: input, ambiguous })
  if (focus === 'basis') {
    const basis =
      basisValue(input) ??
      (/^(?:usually|aam taur par|आम तौर पर|आमतौर पर)[।.! ]*$/i.test(input)
        ? takeHome
        : undefined)
    return [fact(focus, basis ?? input, !basis)]
  }
  if (focus === 'comparable') {
    if (
      isYes(input) ||
      /^(?:same|same period|एक जितने|एक ही अवधि)[।.! ]*$/i.test(input)
    )
      return [fact(focus, 'हाँ')]
    if (/^(?:no|nahi|नहीं|नही|अलग|different)(?:[ .,!।]|$)/i.test(input))
      return [fact(focus, 'नहीं')]
    return [fact(focus, input, true)]
  }
  if (focus === 'reason' || focus === 'payPeriod') return [fact(focus, input)]
  const amounts = taggedAmounts(input)
  if ((focus === 'expected' || focus === 'received') && !amounts.length)
    amounts.push(money(focus, input))
  const out = extract(
    input,
    focus && shared.has(focus) ? focus : undefined,
  ).filter((c) => shared.has(c.key))
  out.push(...amounts)
  const statedBasis = clauses(input).find(
    (clause) => expected.test(clause) && basisValue(clause),
  )
  if (statedBasis)
    out.push({
      key: 'basis',
      value: basisValue(statedBasis)!,
      snippet: statedBasis,
    })
  if (focus === 'issue') {
    out.unshift(fact('issue', 'short_pay'))
    const period = input.match(/इस महीने|इस माह|is mahin[eay]|this month/i)
    if (period) out.push(fact('payPeriod', period[0]))
  }
  return out
}

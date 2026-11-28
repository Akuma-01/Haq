import { recordsTip } from '../shortPay/outcome'
import { isShortPay, type CaseData } from '../../core/case'

export interface GuidanceEntry {
  id: string
  status: 'approved' | 'draft'
  issue: string
  jurisdiction: string
  workplaceCities: readonly string[]
  workArrangements: readonly string[]
  title: string
  action: string
  phone: string
  publisher: string
  url: string
  supportingSection: string
  reviewedOn: string
  reviewDueOn: string
}

export const delhiCities: readonly string[] = [
  'दिल्ली',
  'नई दिल्ली',
  'नयी दिल्ली',
  'न्यू दिल्ली',
  'delhi',
  'dilli',
  'new delhi',
  'nayi dilli',
]

// These predicates describe the cases Haq has reviewed for its first release.
export const reviewedGuidance: readonly GuidanceEntry[] = [
  {
    id: 'delhi-shramik-wage-enquiry',
    status: 'approved',
    issue: 'unpaid_wages',
    jurisdiction: 'दिल्ली',
    workplaceCities: delhiCities,
    workArrangements: ['दुकान में सीधे कर्मचारी'],
    title: 'दिल्ली श्रमिक हेल्पलाइन',
    action:
      'रुकी हुई तनख़्वाह के बारे में पूछने के लिए दिल्ली श्रम विभाग की श्रमिक हेल्पलाइन 155214 पर फ़ोन कर सकते हैं।',
    phone: '155214',
    publisher: 'श्रम विभाग, दिल्ली सरकार',
    url: 'https://labour.delhi.gov.in/labour/whom-contact-help-or-grievance-redressal-hq',
    supportingSection: 'SHARMIK – HELP LINE (155214)',
    reviewedOn: '2026-11-26',
    reviewDueOn: '2027-02-26',
  },
]

export function guidanceFor(
  caseData: CaseData,
  now = new Date(),
  entries: readonly GuidanceEntry[] = reviewedGuidance,
): GuidanceEntry | null {
  const { issue, state, city, arrangement } = caseData.facts
  if (
    [issue, state, city, arrangement].some((fact) => fact.status !== 'reported')
  )
    return null
  if (!city.value || !arrangement.value || !Number.isFinite(now.getTime()))
    return null

  const today = now.toISOString().slice(0, 10)
  const cityName = city.value.trim().toLowerCase()
  const work = arrangement.value
  const matches = entries.filter(
    (entry) =>
      entry.status === 'approved' &&
      entry.reviewedOn <= today &&
      today <= entry.reviewDueOn &&
      entry.issue === issue.value &&
      entry.jurisdiction === state.value &&
      entry.workplaceCities.includes(cityName) &&
      entry.workArrangements.includes(work),
  )
  return matches.length === 1 ? matches[0] : null
}

export function evidenceFor(caseData: CaseData): string[] {
  const records = caseData.facts.records
  const reported = records.status === 'reported' ? records.value?.trim() : ''
  const checklist: string[] = isShortPay(caseData.facts) ? [recordsTip] : []
  if (
    reported &&
    !/^(?:none|no records?|kuch (?:bhi )?nahi|कुछ (?:भी )?नहीं|कोई (?:रिकॉर्ड|कागज़) नहीं)/i.test(
      reported,
    )
  ) {
    checklist.push(
      `रिकॉर्ड के बारे में आपने बताया — “${reported}”। जो कॉपी आपके पास है, उसे तारीख़ के साथ संभालकर रखें।`,
    )
  }
  checklist.push(
    'अगर आपके पास पहले मिली तनख़्वाह की बैंक एंट्री है, तो उसकी कॉपी संभालकर रखें।',
  )
  return checklist
}

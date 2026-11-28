const unpaidFields = [
  'issue',
  'state',
  'city',
  'arrangement',
  'period',
  'amount',
  'unit',
  'payday',
  'records',
  'total',
] as const
const shortPayFields = [
  'issue',
  'expected',
  'basis',
  'received',
  'payPeriod',
  'comparable',
  'reason',
  'state',
  'city',
  'arrangement',
  'records',
] as const
export const fieldKeys = [...new Set([...unpaidFields, ...shortPayFields])]
export const isShortPay = (facts: CaseData['facts']) =>
  facts.issue.status === 'reported' && facts.issue.value === 'short_pay'
export const caseFields = (facts: CaseData['facts']): readonly FieldKey[] =>
  isShortPay(facts) ? shortPayFields : unpaidFields

export type FieldKey = (typeof fieldKeys)[number]
export type Channel = 'voice' | 'text' | 'control'
export type Fact = {
  status: 'missing' | 'reported' | 'ambiguous' | 'unknown'
  value: string | null
  support: { snippet: string; channel: Channel; turn: number } | null
}
export type CaseData = {
  facts: Record<FieldKey, Fact>
  revision: number
  confirmedRevision: number | null
}
export const missing = (): Fact => ({
  status: 'missing',
  value: null,
  support: null,
})
export function emptyCase(): CaseData {
  return {
    facts: Object.fromEntries(
      fieldKeys.map((key) => [key, missing()]),
    ) as CaseData['facts'],
    revision: 0,
    confirmedRevision: null,
  }
}

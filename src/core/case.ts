export const fieldKeys = [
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

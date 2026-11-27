import type { CaseData } from './case'
import { rows } from './session'
import { evidenceFor, guidanceFor } from '../flows/unpaidWages/guidance'
export const gap =
  'इस जगह और काम के प्रकार के लिए हक़ ने अभी अगला कदम सत्यापित नहीं किया है। आप अपना सारांश और रिकॉर्ड की सूची रख सकते हैं।'
export function summaryText(data: CaseData, now = new Date()) {
  if (data.confirmedRevision !== data.revision)
    throw new Error('तथ्यों की पुष्टि ज़रूरी है।')
  const source = guidanceFor(data, now)
  return [
    'हक़ · रुकी हुई तनख़्वाह का सारांश',
    'कामगार द्वारा जाँचा गया विवरण',
    '',
    ...rows(data).map((row) => row.label + ': ' + row.value),
    ...(data.facts.total.status === 'missing'
      ? ['कुल बकाया रकम: नहीं बताई गई']
      : []),
    '',
    'संभालकर रखें',
    ...evidenceFor(data).map((record) => '• ' + record),
    '',
    'अगला कदम',
    ...(source
      ? [
          source.action,
          source.publisher,
          source.url,
          'स्रोत की जाँच: ' + source.reviewedOn,
        ]
      : [gap]),
    '',
  ].join('\n')
}
export function downloadSummary(data: CaseData) {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', summaryText(data)], {
      type: 'text/plain;charset=utf-8',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'haq-wage-summary.txt'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

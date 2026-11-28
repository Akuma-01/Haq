import type { FieldKey, Fact } from '../../core/case'
export const labels: Record<FieldKey, string> = {
  issue: 'आपकी बात',
  expected: 'अपेक्षित रकम',
  basis: 'अपेक्षा का आधार',
  received: 'मिली रकम',
  payPeriod: 'भुगतान की अवधि',
  comparable: 'एक जितनी अवधि और काम का हिसाब',
  reason: 'आपके अनुसार बताई गई वजह',
  state: 'काम का राज्य',
  city: 'काम का शहर',
  arrangement: 'काम का प्रकार',
  period: 'रुकी हुई अवधि',
  amount: 'तय रकम',
  unit: 'वेतन का आधार',
  payday: 'तय वेतन की तारीख़',
  records: 'उपलब्ध रिकॉर्ड',
  total: 'आपकी बताई कुल बकाया रकम',
}
export const questions: Record<FieldKey, string> = {
  issue: 'तनख़्वाह नहीं मिली या उम्मीद से कम मिली? अपने शब्दों में बताइए।',
  expected: 'इस अवधि के लिए आपको कितने रुपये मिलने की उम्मीद थी?',
  basis: 'यह कटौती से पहले की तय रकम है या आम तौर पर हाथ में मिलने वाली रकम?',
  received: 'इस बार हाथ में या खाते में कितने रुपये मिले?',
  payPeriod: 'यह भुगतान किस महीने या किन दिनों का है?',
  comparable: 'क्या दोनों रकम एक जितने दिनों और काम के घंटों की हैं?',
  reason:
    'पर्ची में या मालिक ने इस रकम की कोई वजह बताई? जो बताया गया, वही कहें।',
  state: 'आप किस राज्य या केंद्र शासित प्रदेश में काम करते हैं?',
  city: 'आप किस शहर में काम करते हैं?',
  arrangement: 'आप वहाँ किस तरह काम करते हैं?',
  period: 'कितने समय की तनख़्वाह अभी तक नहीं मिली?',
  amount: 'आपकी कितनी तनख़्वाह तय हुई थी?',
  unit: 'यह रकम महीने की है, दिन की, या किसी और हिसाब से?',
  payday: 'तनख़्वाह किस दिन मिलनी तय थी?',
  records: 'काम या तनख़्वाह के कौन से रिकॉर्ड आपके पास हैं?',
  total: 'आपके अनुसार कुल कितने रुपये बाकी हैं?',
}
export function displayValue(key: FieldKey, fact: Fact): string {
  if (fact.status === 'unknown') return 'पता नहीं / छोड़ा गया'
  if (!fact.value) return 'नहीं बताया'
  if (key === 'issue' && fact.value === 'unpaid_wages')
    return 'तनख़्वाह नहीं मिली'
  if (key === 'issue' && fact.value === 'short_pay')
    return 'उम्मीद से कम वेतन मिला'
  if (
    ['amount', 'total', 'expected', 'received'].includes(key) &&
    fact.status === 'reported'
  ) {
    return (
      '₹' +
      (Number(fact.value) / 100).toLocaleString('en-IN', {
        maximumFractionDigits: 2,
      })
    )
  }
  return fact.value
}

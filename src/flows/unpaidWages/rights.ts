import { isShortPay, type CaseData, type FieldKey } from '../../core/case'
import { comparison, recordsTip } from '../shortPay/outcome'
import { delhiCities } from './guidance'
import { isYes, isSkip } from './extract'

export const rightsQuestion = 'मेरे मामले में क्या लागू होता है?'
export const timingSource = {
  title: 'मज़दूरी संहिता, 2019 · धारा 17(1)(iv)',
  publisher: 'India Code',
  url: 'https://www.indiacode.nic.in/bitstream/123456789/15793/1/aA2019-29.pdf#page=12',
  passage:
    'monthly basis, before the expiry of the seventh day of the succeeding month.',
  reviewedOn: '2026-11-28',
  reviewDueOn: '2027-02-28',
}
export type ScopeReply = 'regular' | 'other' | 'unknown'
export type TimingContext = ScopeReply | 'working' | null
export function scopeReply(input: string): ScopeReply | null {
  const text = input.trim().toLowerCase()
  if (isYes(text)) return 'regular'
  if (isSkip(text)) return 'unknown'
  if (/^(?:नहीं|नही|न|no|nahi+n?|nhi)[.!।\s]*$/u.test(text)) return 'other'
  return null
}
export function asksAboutRights(input: string) {
  return /मेरे मामले में क्या लागू|क्या नियम|नियम क्या|कानून क्या|क्या कहता है कानून|मेरे अधिकार|मेरे हक़|क्या अधिकार|अधिकार क्या|rule kya|kya rule|kya lagu|adhikaar|adhikar|what (?:rule|rights)|my rights|when (?:is my (?:salary|pay) due|should i (?:get paid|be paid))|(?:salary|pay|तनख़्वाह|वेतन|सैलरी).{0,16}(?:kab milni chahiye|कब मिलनी चाहिए|कब मिलना चाहिए)/iu.test(
    input,
  )
}

type Answer = {
  kind: 'clarify' | 'rule' | 'gap' | 'comparison'
  text: string
}
export function rightsAnswer(
  data: CaseData,
  reply: TimingContext,
  now = new Date(),
): Answer {
  const gap = (text: string): Answer => ({ kind: 'gap', text })
  if (data.revision !== data.confirmedRevision)
    return gap('पहले अपने बताए तथ्य जाँचकर उनकी पुष्टि करें।')
  if (isShortPay(data.facts)) {
    const { difference } = comparison(data)
    const finding = difference
      ? 'आपकी बताई रकमों में ' +
        difference +
        ' का फ़र्क है। इस हिसाब से कटौती की वजह तय नहीं होती।'
      : 'आपने बताया कि वेतन उम्मीद से कम मिला।'
    return {
      kind: 'comparison',
      text:
        finding +
        ' ' +
        recordsTip +
        ' इस मामले में कटौती के नियम की जाँच हक़ में अभी बाकी है।',
    }
  }
  const value = (key: FieldKey) =>
    data.facts[key].status === 'reported' ? data.facts[key].value : null
  if (value('issue') !== 'unpaid_wages')
    return gap(
      'वेतन रुकने की बात अभी स्पष्ट नहीं है। विवरण में अपनी बात जाँचें।',
    )
  if (
    value('state') !== 'दिल्ली' ||
    !delhiCities.includes(value('city')?.trim().toLowerCase() ?? '')
  )
    return gap(
      'इस जवाब के लिए हक़ ने दिल्ली में काम करने का मामला जाँचा है। अपने काम का राज्य और शहर विवरण में देखें।',
    )
  if (value('arrangement') !== 'दुकान में सीधे कर्मचारी')
    return gap(
      'हक़ ने यह सवाल दुकान के सीधे कर्मचारी के लिए जाँचा है। अपने काम का प्रकार विवरण में देखें।',
    )
  if (value('unit') !== 'प्रति महीना')
    return gap(
      'यह जवाब मासिक वेतन के लिए है। आपके विवरण में मासिक वेतन की पुष्टि नहीं है।',
    )
  const today = Number.isFinite(now.getTime())
    ? now.toISOString().slice(0, 10)
    : ''
  if (today < timingSource.reviewedOn || today > timingSource.reviewDueOn)
    return gap(
      'वेतन की समय-सीमा के स्रोत की नई जाँच बाकी है। अपनी वेतन अवधि और तय तारीख़ पर्ची या समझौते में देखें।',
    )
  if (reply === null)
    return {
      kind: 'clarify',
      text: 'क्या आप अभी भी उसी निजी दुकान में काम करते हैं?',
    }
  if (reply === 'working')
    return {
      kind: 'clarify',
      text: 'क्या आप पिछले कैलेंडर महीने के नियमित मासिक वेतन के बारे में पूछ रहे हैं?',
    }
  if (reply !== 'regular')
    return gap(
      'नौकरी खत्म होने पर आखिरी भुगतान या किसी दूसरी वेतन अवधि के लिए हक़ ने यहाँ समय-सीमा नहीं जाँची है। पर्ची में वेतन अवधि देखें।',
    )
  return {
    kind: 'rule',
    text: 'आपने दिल्ली की निजी दुकान में सीधे काम और नियमित मासिक वेतन की पुष्टि की है। ऐसे वेतन के लिए सामान्य समय-सीमा अगले महीने की सात तारीख़ खत्म होने तक है। किसी सरकारी आदेश या दूसरे लागू कानून से समय-सीमा अलग हो सकती है। अपनी पर्ची में वेतन अवधि और तय तारीख़ देखें।',
  }
}

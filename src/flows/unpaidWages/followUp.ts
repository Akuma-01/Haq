import { recordsTip, shortPayGap } from '../shortPay/outcome'
import { isShortPay, type CaseData } from '../../core/case'

const topics = {
  messages: {
    matches: /whats\s?app|व्हाट्स|वॉट्स|मैसेज|संदेश|message|chat|चैट/i,
    prompt:
      'अगर वेतन या भुगतान की तारीख़ वाली चैट आपके पास है, तो उसे खोलें। क्या उसमें भेजने वाले का नाम और तारीख़ दिखते हैं?',
    keep: 'मूल चैट रहने दें। ज़रूरी बातचीत की ऐसी कॉपी रखें जिसमें नाम, तारीख़ और आसपास की बात दिखे।',
  },
  attendance: {
    matches:
      /attendance|हाज[़िी]|हाज़िर|हाज़री|हाजरी|अटेंडेंस|shift|शिफ्ट|रोस्टर|roster/i,
    prompt:
      'अगर आपके पास हाज़िरी की फ़ोटो या शिफ्ट का संदेश है, उसे देखें। क्या उससे काम के दिन पहचान सकते हैं?',
    keep: 'अपने पास मौजूद हाज़िरी की मूल कॉपी रखें। अलग नोट में लिखें कि वह किस हफ़्ते या महीने की है।',
  },
  pay: {
    matches:
      /pay\s?slip|salary\s?slip|पे\s?स्लिप|सैलरी स्लिप|वेतन पर्ची|पगार पर्ची/i,
    prompt:
      'अगर आपके पास वेतन पर्ची है, तो उसमें अवधि और रकम देखें। क्या दोनों लिखे हैं?',
    keep: 'पर्ची को उसके महीने के नाम से सहेजें। भुगतान की जाँच के लिए उसे अपनी रसीद या बैंक एंट्री से अलग रखें।',
  },
  agreement: {
    matches: /offer|appointment|ऑफर|ऑफ़र|नियुक्ति|करार|contract|कॉन्ट्रैक्ट/i,
    prompt:
      'ऑफ़र लेटर, नियुक्ति पत्र या वेतन तय करने वाला संदेश देखें। क्या उसमें रकम के साथ महीने या दिन का हिसाब लिखा है?',
    keep: 'जिस पन्ने या संदेश में वेतन तय हुआ था उसकी पूरी कॉपी रखें। तारीख़ और वेतन का आधार साथ रहने दें।',
  },
  payment: {
    matches: /bank|बैंक|statement|स्टेटमेंट|credit|क्रेडिट|upi|यूपीआई/i,
    prompt:
      'अगर पहले खाते में वेतन मिला था, तो अपनी पिछली वेतन एंट्री देखें। क्या उसकी तारीख़ और रकम दिख रही है?',
    keep: 'वह एंट्री निजी कॉपी में सहेजें। किसी को कॉपी देते समय दूसरी निजी लेनदेन की जानकारी ढक सकते हैं।',
  },
  notes: {
    matches: /डायरी|नोट|diary|notes?|cash|नकद|कैश/i,
    prompt:
      'कागज़ न मिले तो आज की तारीख़ डालकर अपना विवरण लिख सकते हैं। क्या आपको किसी काम की शिफ्ट या पिछली तनख़्वाह की तारीख़ याद है?',
    keep: 'जो दिन या रकम याद है, वही लिखें। अंदाज़े को “लगभग” लिखें और अपनी याद से बनाए नोट को पुराने रिकॉर्ड से अलग रखें।',
  },
}
type Topic = keyof typeof topics
export function discussedSuggestions(turns: CoachTurn[]): string[] {
  const tips = new Set<string>()
  for (const turn of turns) {
    if (turn.topic) tips.add(topics[turn.topic].keep)
  }
  return [...tips]
}
const topicKeys = Object.keys(topics) as Topic[]
export type CoachTurn = {
  question: string
  reply: string
  topic: Topic | null
  visited: Topic[]
}
function nextStep(hasSource: boolean, short: boolean) {
  if (short)
    return (
      recordsTip +
      ' आप इस अवधि के वेतन का लिखित हिसाब माँग सकते हैं। ' +
      (hasSource ? 'बाहरी मदद का विकल्प भी उपलब्ध है।' : shortPayGap)
    )
  return (
    'अब अपना जाँचा हुआ सारांश और मिली हुई कॉपियाँ साथ रखें। ' +
    (hasSource
      ? 'आप चाहें तो वेतन के लिए संदेश तैयार करें या “बाहर से मदद” चुनकर सत्यापित हेल्पलाइन से पूछें कि कौन से रिकॉर्ड चाहिए।'
      : 'आप चाहें तो भुगतान की तारीख़ पूछने का संदेश तैयार करें। आपकी जगह और काम के लिए हक़ के पास अभी सत्यापित संपर्क नहीं है।')
  )
}
const nextQuestion =
  /अब क्या|आगे क्या|अगला कदम|फिर क्या|क्या करूँ|क्या करूं|kya karu|ab kya|aage kya|what (?:do i do|should i do|next)|next step/i
const general =
  /सबूत|सुबूत|साक्ष्य|रिकॉर्ड|दस्तावेज|काग[ज़ज़ज]|evidence|proof|sab[uo]+t|record|kagaz|kaagaz|दूसरा सुझाव|और क्या|और बत|aur kya|what else|suggest/i
const negative =
  /नहीं|नही|नहिं|न मिला|nahi|nhi|\bno\b|don't have|do not have|without/i
const noResponse =
  /जवाब नहीं|जवाब नही|jawab nahi|reply nahi|no (?:reply|response)|won.t reply/i
function namedTopic(s: string) {
  return topicKeys.find((key) => topics[key].matches.test(s))
}
export function asksForCoaching(s: string) {
  return (
    general.test(s) ||
    noResponse.test(s) ||
    nextQuestion.test(s) ||
    (!!namedTopic(s) &&
      /कैसे|क्या|kaise|kya|how|नहीं|nahi/.test(s.toLowerCase()))
  )
}

export function coachReply(
  data: CaseData,
  previous: CoachTurn | undefined,
  question: string,
  hasSource: boolean,
): CoachTurn {
  const text = question.trim().toLowerCase().normalize('NFC')
  const visited = previous?.visited ?? []
  const records = data.facts.records
  const reported = records.status === 'reported' ? (records.value ?? '') : ''
  const short = isShortPay(data.facts)
  const preferred = topicKeys.filter((key) =>
    topics[key].matches.test(reported),
  )
  const order = [
    ...new Set<Topic>([
      ...preferred,
      ...(short ? (['pay', 'payment'] as const) : []),
      'messages',
      'attendance',
      'agreement',
      'payment',
      'notes',
    ]),
  ]
  const result = (
    reply: string,
    topic: Topic | null,
    seen = visited,
  ): CoachTurn => ({ question, reply, topic, visited: seen })
  const ask = (key: Topic, prefix = '') =>
    result(prefix + topics[key].prompt, key, [...new Set([...visited, key])])
  const next = (prefix = '', skip?: Topic) => {
    const key = order.find((k) => k !== skip && !visited.includes(k))
    return key
      ? ask(key, prefix)
      : result(prefix + nextStep(hasSource, short), null)
  }
  if (noResponse.test(text))
    return result(
      'यदि आपने भुगतान के बारे में लिखा था, तो उस संदेश की तारीख़ और कॉपी रखें। ' +
        nextStep(hasSource, short),
      null,
    )
  if (
    !previous &&
    negative.test(reported) &&
    !namedTopic(reported) &&
    !namedTopic(text) &&
    !nextQuestion.test(text) &&
    (!text || general.test(text))
  )
    return ask('notes')
  if (nextQuestion.test(text) && !namedTopic(text))
    return result(nextStep(hasSource, short), null)
  const named = namedTopic(text)
  if (named && negative.test(text)) {
    const rest = next('ठीक है। ', named)
    return { ...rest, visited: [...new Set([...rest.visited, named])] }
  }
  if (
    negative.test(text) &&
    (general.test(text) || /कुछ|kuch|anything/.test(text))
  )
    return ask('notes')
  if (named) return ask(named)
  if (
    previous?.topic &&
    /^(हाँ|हां|जी|haan|han|ha|yes)(?:[\s,।.!]|$)/.test(text) &&
    !negative.test(text)
  )
    return next(topics[previous.topic].keep + ' ')
  if (
    previous?.topic &&
    (negative.test(text) || /पता नहीं|skip|छोड़|पक्का नहीं/.test(text))
  )
    return next('जो जानकारी साफ़ नहीं है उसे खाली छोड़ सकते हैं। ')
  if (!text || general.test(text)) return next()
  return result(
    'मैं रिकॉर्ड संभालने और अगला कदम चुनने में मदद कर सकता हूँ। पूछें “कौन सा रिकॉर्ड देखूँ?” या “अब क्या करूँ?”',
    null,
  )
}

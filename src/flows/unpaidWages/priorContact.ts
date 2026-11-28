import { isSkip, isYes } from './extract'

export type ContactQuestion = 'contact' | 'reply' | 'timing'
export type ContactPath =
  'first' | 'followUp' | 'overdue' | 'upcoming' | 'private' | 'skip'
type Answer = { question: ContactQuestion } | { path: ContactPath }

export const contactQuestions = {
  contact: {
    prompt:
      'क्या आपने पहले अपनी तनख़्वाह के बारे में मालिक या एचआर से बात की है?',
    options: ['अभी नहीं', 'हाँ, बात की है', 'बात नहीं करना चाहता', 'छोड़ें'],
  },
  reply: {
    prompt: 'क्या जवाब मिला? चाहें तो अपने शब्दों में बताइए।',
    options: [
      'जवाब नहीं मिला',
      'भुगतान की तारीख़ बताई',
      'तारीख़ तय नहीं हुई',
      'छोड़ें',
    ],
  },
  timing: {
    prompt: 'भुगतान के लिए बताई गई तारीख़ बीत गई है या अभी आनी है?',
    options: ['बीत गई', 'अभी आनी है', 'पता नहीं', 'छोड़ें'],
  },
} satisfies Record<ContactQuestion, { prompt: string; options: string[] }>

export const contactTips = {
  first:
    'यह आपका पहला संदेश हो सकता है। रकम और अवधि जाँच लें, फिर तय करें कि इसे भेजना है या नहीं।',
  followUp:
    'अपनी पिछली बातचीत की तारीख़ नोट कर लें। लिखित संदेश है तो उसकी मूल कॉपी संभालें।',
  overdue:
    'जिस तारीख़ पर भुगतान की बात हुई थी उसे नोट करें। अगर वह चैट में है, तो तारीख़ सहित उसकी कॉपी रखें।',
  upcoming:
    'बताई गई तारीख़ अपने लिए लिख लें। चाहें तो उस दिन भुगतान की स्थिति देख लें।',
  private:
    'अपने पास मौजूद रिकॉर्ड निजी तौर पर संभालें। किससे बात करनी है, आप तय करें।',
}
export const followUpRequests: Partial<Record<ContactPath, string>> = {
  followUp:
    'अपनी पिछली बातचीत के सिलसिले में यह संदेश है। कृपया भुगतान की तारीख़ लिखकर बताइए।',
  overdue:
    'पिछली बातचीत में बताई गई भुगतान की तारीख़ बीत गई है। कृपया भुगतान की नई तारीख़ लिखकर बताइए।',
  upcoming:
    'हमारी पिछली बातचीत में भुगतान की तारीख़ बताई गई थी। कृपया उस तारीख़ की लिखित पुष्टि कर दें।',
}

// Only use timing the worker states explicitly. A weekday alone needs clarification.
export function contactAnswer(
  step: ContactQuestion,
  input: string,
): Answer | null {
  const text = input.trim().toLowerCase().normalize('NFC').replace(/[’‘]/g, "'")
  if (!text) return null
  if (
    /डर|असहज|सुरक्षित नहीं|बात नहीं करन|बात करने से बच|नहीं करना चाह|नहीं करनी चाह|dar lag|darr|asahaj|unsafe|uncomfortable|afraid|scared|don't want to|do not want to|baat nahi karn|nahi karn[aie] cha|nahi chah|नहीं चाह|नहीं करना है|prefer not to contact/.test(
      text,
    )
  )
    return { path: 'private' }
  if (isSkip(text)) {
    if (step !== 'contact' && !/skip|छोड़/.test(text))
      return { path: 'followUp' }
    return { path: 'skip' }
  }
  if (
    step === 'contact' &&
    /^(नहीं|नही|न|nahi+n?|nhi|no|not yet)[.!।\s]*$|^अभी नहीं[.!।\s]*$|पहली बार|बात नहीं की|नहीं पूछा|नहीं लिखा|नहीं की है|^abhi nahi[.!।\s]*$|pehli baar|nahi (?:ki|pooch|puch|likh)|haven't asked|never asked|first time/.test(
      text,
    )
  )
    return { path: 'first' }

  if (
    /जवाब नहीं|कोई जवाब नहीं|रिप्लाई नहीं|तारीख़? (?:तय )?नहीं|नहीं बताई|तारीख़? (?:पक्की|पता) नहीं|date (?:pata |tay )?nahi|jawab nahi|reply nahi|no (?:reply|response|date)|didn't (?:reply|give a date)|date nahi/.test(
      text,
    )
  )
    return { path: 'followUp' }

  const future =
    /नहीं बीत|बीती नहीं|नहीं गुज़री|अभी बाकी|अभी आ[नए]|आने वाल|आना बाकी|abhi aa|aane wal|nahi beet|not (?:yet )?passed|still to come|upcoming/.test(
      text,
    )
  const past =
    /बीत (?:गई|गया|गयी|चुकी|चुका)|गु[ज़ज]़?र (?:गई|गया)|निकल (?:गई|गया)|beet ga|bit ga|guzar ga|nikal ga|already passed|has passed/.test(
      text,
    )
  const dateMention =
    /तारीख|तारीख़|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|फ्राइडे|कल देंगे|kal denge|taree?kh|tarikh|\b(?:date|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(
      text,
    )
  const reportedReply =
    /बताई|बताया|देंगे|बोला|कहा|वादा|bol[aei]|kah[aei]|batay|denge|said|promised|gave/.test(
      text,
    )
  if (step === 'timing' || (dateMention && reportedReply)) {
    if (future && !past) return { path: 'upcoming' }
    if (past && !future) return { path: 'overdue' }
    if (step !== 'timing') return { question: 'timing' }
    return null
  }
  if (step === 'reply' && dateMention) return { question: 'timing' }
  if (step === 'reply') return { path: 'followUp' }
  if (
    isYes(text) ||
    /बात की|पूछा|लिखा|भेजा|मैसेज किया|किया था|baat ki|pooch[h]?a|puch[h]?a|likha|bheja|kiya|asked|messaged|contacted|spoke to/.test(
      text,
    )
  )
    return { question: 'reply' }
  return null
}

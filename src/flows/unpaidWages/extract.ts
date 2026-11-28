import type { FieldKey } from '../../core/case'

export type Candidate = {
  key: FieldKey
  value: string
  ambiguous?: boolean
  snippet: string
}
const numberGroups = [
  'शून्य zero',
  'एक ek one',
  'दो do two',
  'तीन teen tin three',
  'चार chaar char four',
  'पाँच पांच paanch panch five',
  'छह छः छे chhe six',
  'सात saat seven',
  'आठ aath eight',
  'नौ nau nine',
  'दस das ten',
  'ग्यारह gyarah',
  'बारह barah baarah twelve',
  'तेरह terah',
  'चौदह chaudah',
  'पंद्रह पन्द्रह pandrah pandra pandhra fifteen',
  'सोलह solah',
  'सत्रह satrah',
  'अठारह atharah',
  'उन्नीस unnis',
  'बीस bees twenty',
]
const words = new Map<string, number>()
numberGroups.forEach((group, n) =>
  group.split(' ').forEach((word) => words.set(word, n)),
)
for (const [word, n] of Object.entries({
  पच्चीस: 25,
  pachis: 25,
  तीस: 30,
  tees: 30,
  चालीस: 40,
  chalis: 40,
  बयालीस: 42,
  bayalees: 42,
  bayaalis: 42,
  बयालिस: 42,
  पचास: 50,
  pachaas: 50,
  साठ: 60,
  सत्तर: 70,
  अस्सी: 80,
  नब्बे: 90,
}))
  words.set(word, n)

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[०-९]/g, (digit) => String('०१२३४५६७८९'.indexOf(digit)))
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/[\p{L}\p{M}]+/gu, (word) =>
      words.has(word) ? String(words.get(word)) : word,
    )
    .replace(/\s+/g, ' ')
    .trim()
}
export const isSkip = (s: string) =>
  /^(?:pata nah[iy]+n?|pat[aā] nahi|malum nahi|पता नहीं|पता नही|मालूम नहीं|नहीं पता|skip|छोड़ें|छोड़ दो|छोड़ो|don't know)[.!।\s]*$/iu.test(
    s.trim(),
  )
export const isYes = (s: string) =>
  /^(?:हाँ|हां|जी|haan|han|ha|yes)(?:[ ,]+(?:जी|हाँ|haan|bilkul|बिल्कुल|सब सही है|सही है|sab sahi hai|sahi hai|everything is correct))*[.!।\s]*$/iu.test(
    s.trim(),
  )
const stateNames: [RegExp, string][] = [
  [/new delhi|nayi dilli|नई दिल्ली|नयी दिल्ली|न्यू दिल्ली/i, 'नई दिल्ली'],
  [/karnataka|कर्नाटक/, 'कर्नाटक'],
  [/maharashtra|महाराष्ट्र/, 'महाराष्ट्र'],
  [/uttar pradesh|उत्तर प्रदेश/, 'उत्तर प्रदेश'],
  [/haryana|हरियाणा/, 'हरियाणा'],
  [/bihar|बिहार/, 'बिहार'],
  [/rajasthan|राजस्थान/, 'राजस्थान'],
  [/gujarat|गुजरात/, 'गुजरात'],
  [/दिल्ली|dilli|delhi/, 'दिल्ली'],
]
const cityNames: [RegExp, string][] = [
  [stateNames[0][0], 'नई दिल्ली'],
  [/bengaluru|bangalore|बेंगलुरु|बेंगलुरू|बंगलौर|बेंगलूरु/, 'बेंगलुरु'],
  [/mumbai|मुंबई/, 'मुंबई'],
  [/noida|नोएडा/, 'नोएडा'],
  [/gurugram|gurgaon|गुरुग्राम|गुड़गांव/, 'गुरुग्राम'],
  [/pune|पुणे/, 'पुणे'],
  [/jaipur|जयपुर/, 'जयपुर'],
  [/patna|पटना/, 'पटना'],
]
const duration =
  /(\d+)\s*[- ]?(महीने|महीनों|महीना|माह|mahine|mahina|maheene|months?|हफ़्ते|हफ्ते|hafte|weeks?|दिन|din\b|days?)/u
const amountPattern =
  /(\d+(?:\.\d+)?)\s*(हज़ार|हजार|हज़ार|hazaar|hazar|hajaar|thousand|k\b|लाख|lakh|सौ|hundred)?/u
const scale = (word?: string) =>
  !word
    ? 1
    : /लाख|lakh/.test(word)
      ? 100000
      : /सौ|hundred/.test(word)
        ? 100
        : 1000
const moneyWords =
  /[₹]|रुप[यएै]|rupee|rup[aiy]|rs\.?\s*\d|ह[ज़ज़ज]+ार|haza|hajaa|thousand|लाख|lakh/
const totalWords = /कुल|टोटल|total/
const salary =
  /तनख|सैलरी|सालरी|वेतन|मज़दूरी|मजदूरी|salary|wages?|tankh|pagaar|पगार|pay\b/
const unpaid =
  /नहीं (?:दी|दिया|मिली|मिला|मिल रही|मिल रहा)|नही (?:दी|मिली)|बकाया|रुक[ीा]|रुकी|बाकी|nahi\w* (?:di|mili|mila)|nhi (?:di|mili)|nahi\w* mil|unpaid|not (?:paid|received)|haven.t been paid|hasn.t paid|baaki|baki/
const periodUnit = (u: string) =>
  /दिन|din|day/.test(u)
    ? 'दिन'
    : /हफ़्त|हफ्त|haft|week/.test(u)
      ? 'हफ़्ते'
      : 'महीने'
function payUnit(s: string): string | undefined {
  if (
    /per month|a month|monthly|(?:rupaye|rupees?|रुपये|रुपए)\s+(?:mahina|महीना)|mahine (?:ke|ki|ka)|महीने (?:के|की|का)|महीना तय|मासिक|प्रति माह|\/\s*(?:month|माह)/.test(
      s,
    )
  )
    return 'प्रति महीना'
  if (
    /per day|a day|daily|दिहाड़ी|दिन (?:का|की|के)|din (?:ka|ki|ke)|रोज़ाना|प्रतिदिन/.test(
      s,
    )
  )
    return 'प्रति दिन'
  if (/per week|weekly|हफ़्ते (?:का|की|के)|hafte (?:ka|ke|ki)/.test(s))
    return 'प्रति हफ़्ता'
}
const paydayPattern =
  /(?:हर महीने की\s*|har mahine ki\s*)?(\d{1,2})\s*(?:वीं|वी|th|st|nd|rd)?\s*(?:तारी[खख़]|तारीख़|tareekh|tarikh|tarik|of (?:each|every) month)/u
const records =
  /attendance|हाज़िरी|हाजिरी|अटेंडेंस|whats\s?app|व्हाट्स|वॉट्स|पेस्लिप|पे\s*स्लिप|payslip|pay slip|offer letter|ऑफर लेटर|ऑफ़र लेटर|bank statement|बैंक स्टेटमेंट|मैसेज|messages?/
const endMarks = /[.!।?]+$/u

export function extract(input: string, focus?: FieldKey): Candidate[] {
  const output = new Map<FieldKey, Candidate>()
  const add = (
    key: FieldKey,
    value: string,
    snippet: string,
    ambiguous = false,
  ) => {
    const earlier = output.get(key)
    if (earlier && earlier.value !== value)
      output.set(key, { key, value: input, snippet: input, ambiguous: true })
    else output.set(key, { key, value, snippet, ambiguous })
  }
  const clauses = input
    .split(/(?<!\d)\.(?!\d)|[।!?;\n]+/u)
    .map((x) => x.trim())
    .filter(Boolean)
  for (const raw of clauses) {
    const s = normalize(raw)
    const p = s.match(duration)
    const partialOrPaid =
      /aadha|आधा|आधी|partial|कटौती|deduct|mil gayi|मिल गई|मिल गयी|paid in full/.test(
        s,
      )
    if (partialOrPaid && salary.test(s)) add('issue', raw, raw, true)
    else if (salary.test(s) && unpaid.test(s)) add('issue', 'unpaid_wages', raw)
    if (
      p &&
      !partialOrPaid &&
      (unpaid.test(s) ||
        focus === 'period' ||
        /नहीं|नही|nahi|instead|नहीं,/.test(s) ||
        s === p[0])
    ) {
      add('period', p[1] + ' ' + periodUnit(p[2]), raw)
    }
    if (/ncr|एन\s*सी\s*आर|एनसीआर/.test(s)) add('state', raw, raw, true)
    else {
      // A city alone does not establish a separately reported state.
      const withoutCity = s.replace(stateNames[0][0], '')
      const states = stateNames
        .slice(1)
        .filter(([pattern]) => pattern.test(withoutCity))
      if (
        states.length === 1 &&
        !(focus === 'city' && states[0][1] === 'दिल्ली')
      )
        add('state', states[0][1], raw)
      if (states.length > 1) add('state', raw, raw, true)
      const cities = cityNames.filter(([pattern]) => pattern.test(s))
      if (cities.length === 1) add('city', cities[0][1], raw)
      if (cities.length > 1) add('city', raw, raw, true)
    }
    if (
      /(?:दुकान|दूकान|dukaan|dukan|shop)/.test(s) &&
      /employee|कर्मचारी|एम्प्लॉयी|एम्प्लॉई|नौकरी|naukri|काम कर|kaam kar/.test(
        s,
      )
    ) {
      const direct =
        /सीध[ेा]|seedh|sidh|direct/.test(s) &&
        !/नहीं|नही|nahi|nhi|\bnot\b/.test(s)
      add('arrangement', direct ? 'दुकान में सीधे कर्मचारी' : raw, raw)
    } else if (
      /startup|स्टार्टअप|private|प्राइवेट|निजी कंपनी/.test(s) &&
      /employee|salaried|कर्मचारी|एम्प्लॉयी|एम्प्लॉई|नौकरी|naukri|सैलरीड/.test(
        s,
      )
    )
      add('arrangement', 'निजी कंपनी में वेतनभोगी कर्मचारी', raw)
    if (/contractor|ठेकेदार|thekedar|ठेके पर|कॉन्ट्रैक्टर/.test(s))
      add('arrangement', raw, raw)
    const payday = s.match(paydayPattern)
    if (payday)
      add(
        'payday',
        payday[0],
        raw,
        Number(payday[1]) < 1 || Number(payday[1]) > 31,
      )
    if (records.test(s)) add('records', raw, raw)

    const monetaryText = s.replace(duration, ' ').replace(paydayPattern, ' ')
    const unit = payUnit(monetaryText)
    if (unit && !totalWords.test(s)) add('unit', unit, raw)
    const m = monetaryText.match(amountPattern)
    if (
      m &&
      (moneyWords.test(monetaryText) ||
        unit ||
        focus === 'amount' ||
        focus === 'total' ||
        totalWords.test(s))
    ) {
      const key = totalWords.test(s) || focus === 'total' ? 'total' : 'amount'
      const amount = Math.round(Number(m[1]) * scale(m[2]) * 100)
      const remainingNumber = monetaryText
        .slice((m.index ?? 0) + m[0].length)
        .match(/\d/)
      const approximate =
        /साढ़े|साढ़े|सवा|पौने|डेढ़|ढाई|saadhe|sadhe|sawa|paune|around|about|लगभग|करीब/.test(
          monetaryText,
        )
      const ambiguous =
        approximate ||
        !Number.isSafeInteger(amount) ||
        !!remainingNumber ||
        /[-−]\s*\d/.test(monetaryText) ||
        (!moneyWords.test(monetaryText) && !unit && Number(m[1]) < 100)
      add(key, ambiguous ? raw : String(amount), raw, ambiguous)
    }
  }
  const s = normalize(input).replace(endMarks, '').trim()
  if (focus && !output.has(focus) && output.size === 0) {
    if (focus === 'unit') {
      const unit = /^(?:monthly|mahina|mahine|महीना|महीने|मासिक)$/.test(s)
        ? 'प्रति महीना'
        : undefined
      add('unit', unit ?? input, input)
    } else if (focus === 'amount' || focus === 'total')
      add(focus, input, input, true)
    else if (focus === 'issue') {
      if (unpaid.test(s)) add(focus, 'unpaid_wages', input)
    } else if (focus === 'payday')
      add(focus, input, input, /\d\s*[/.-]\s*\d/.test(s))
    else if (focus === 'period')
      add(focus, input, input, /^\d+$|\d\s*\/\s*\d/.test(s))
    else if (focus === 'state' || focus === 'city')
      add(focus, input, input, /ncr|एनसीआर|\sया\s|\sor\s/.test(s))
    else add(focus, input, input)
  }
  return [...output.values()]
}

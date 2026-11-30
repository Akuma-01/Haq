import {
  initialSession,
  question,
  reviewPrompt,
  sessionReducer,
} from '../core/session'

// Fictional utterances belong to the device-check entry point only.
const lines = [
  'मेरी कंपनी ने दो महीने से सैलरी नहीं दी।',
  'दिल्ली में, शहर नई दिल्ली है।',
  'कपड़े की दुकान में सीधे मालिक के लिए काम करता हूँ।',
  'पंद्रह हज़ार रुपये महीने के।',
  'हर महीने की सात तारीख को।',
  'अटेंडेंस की फ़ोटो और मालिक के व्हाट्सऐप मैसेज।',
  'दो नहीं, तीन महीने।',
  'हाँ, सब सही है।',
]

let example = sessionReducer(initialSession(), { type: 'start' })
export const trials = lines.map((line) => {
  const prompt =
    example.stage === 'review' && !example.focus
      ? reviewPrompt(example)
      : question(example)
  example = sessionReducer(example, {
    type: 'answer',
    text: line,
    channel: 'voice',
  })
  return { prompt, line }
})
export const correctedReadback = trials[trials.length - 1].prompt

export type Score = 0 | 1 | 2 // missed, first try, retry
const criticalTurns = [0, 3, 4, 6, 7]
export function passesRecognition(scores: Score[]) {
  return (
    scores.length === 16 &&
    [0, 8].every(
      (offset) =>
        scores.slice(offset, offset + 8).filter((score) => score === 1)
          .length >= 7 &&
        criticalTurns.every((index) => scores[offset + index] > 0),
    )
  )
}

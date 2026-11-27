import {
  audioLabels,
  canListen,
  hindiVoice,
  SpeechController,
  type AudioState,
} from '../speech/controller'
import {
  correctedReadback,
  passesRecognition,
  trials,
  type Score,
} from './trials'

function element<T extends HTMLElement>(id: string) {
  const found = document.getElementById(id)
  if (!found) throw new Error('Missing speech check control: ' + id)
  return found as T
}
const button = (id: string) => element<HTMLButtonElement>(id)
const input = (id: string) => element<HTMLInputElement>(id)
const scores: Score[] = []
let audio: AudioState = 'idle'
let attempt: 1 | 2 = 1
let scorable = false
let finalText = ''
let message = 'Mic off.'
let playingReadback = false
let didFinishReadback = false
let didStopReadback = false
let lastVoice = ''

const speech = new SpeechController({
  state(next) {
    audio = next
    render()
  },
  partial(text) {
    if (text) element('heard').textContent = text
  },
  final(text) {
    finalText = text
    scorable = true
    element('heard').textContent = text
    message = 'Mic off. Score the words above.'
    render()
  },
  error(description, type) {
    if (type === 'input') {
      finalText = ''
      scorable = true
      element('heard').textContent = '—'
    }
    playingReadback = false
    message = description
    render()
  },
  playbackEnded() {
    if (playingReadback) didFinishReadback = true
    playingReadback = false
    message = 'Playback complete. Mic off.'
    render()
  },
})

function render() {
  const done = scores.length === 16
  const busy = audio !== 'idle'
  const consent = input('consent').checked
  const synth = window.speechSynthesis
  element('trial').hidden = done
  if (!done) {
    const trial = trials[scores.length % 8]
    const run = Math.floor(scores.length / 8) + 1
    const line = (scores.length % 8) + 1
    element('position').textContent =
      `Run ${run} of 2 · Line ${line} of 8 · Attempt ${attempt}`
    element('prompt').textContent = trial.prompt
    element('line').textContent = trial.line
  }
  button('listen').disabled =
    done || busy || !consent || !canListen() || scorable
  button('listen').textContent = attempt === 2 ? 'Retry once' : 'Speak'
  button('play').disabled = done || busy || !synth
  button('readback').disabled = busy || !synth
  button('stop').disabled = !busy || audio === 'stopping'
  button('stopReadback').disabled = audio !== 'speaking'
  button('correct').disabled = busy || !scorable || !finalText || !consent
  button('miss').disabled = busy || !scorable || !consent
  input('audible').disabled = !didFinishReadback
  input('stopped').disabled = !didStopReadback
  element('state').textContent =
    message || (busy ? audioLabels[audio] : 'Mic off.')
  element('capability').textContent = canListen()
    ? 'Recognition available · hi-IN'
    : 'Recognition unavailable. Use localhost or HTTPS on a compatible browser.'
  element('voice').textContent = synth
    ? 'Playback voice · ' +
      (hindiVoice()?.name || 'Browser default requested in Hindi')
    : 'Speech playback unavailable.'
  const lines = [
    input('device').value.trim(),
    navigator.userAgent,
    'Language · hi-IN',
  ].filter(Boolean)
  if (lastVoice) lines.push('Playback · ' + lastVoice)
  for (const run of [0, 1]) {
    const results = scores.slice(run * 8, run * 8 + 8)
    const firstTry = results.filter((score) => score === 1).length
    const retry = results.filter((score) => score === 2).length
    const missed = results.filter((score) => score === 0).length
    lines.push(
      `Run ${run + 1} · ${firstTry}/8 first try · ${retry} on retry · ${missed} missed · ${results.length}/8 tested`,
    )
  }
  if (done) {
    if (!passesRecognition(scores))
      lines.push(
        'Recognition missed the demo threshold. Test an alternate device.',
      )
    else if (input('audible').checked && input('stopped').checked)
      lines.push('Speech check passed on this device.')
    else
      lines.push(
        'Recognition threshold met. Confirm playback and Stop before accepting this device.',
      )
  }
  element('summary').textContent = lines.join('\n')
}

function score(ok: boolean) {
  if (attempt === 1 && !ok) attempt = 2
  else {
    scores.push(ok ? attempt : 0)
    attempt = 1
  }
  scorable = false
  finalText = ''
  element('heard').textContent = '—'
  message = 'Mic off.'
  render()
  if (scores.length < 16) element('prompt').focus()
}
function stop(deliberate = false) {
  if (audio === 'speaking' && playingReadback && deliberate)
    didStopReadback = true
  playingReadback = false
  message = ''
  speech.cancel()
  element('heard').textContent = finalText || '—'
  render()
}
function speak(text: string, isReadback: boolean) {
  message = ''
  playingReadback = isReadback
  lastVoice = hindiVoice()?.name || 'Browser default, hi-IN requested'
  speech.speak(text)
}
button('listen').onclick = () => {
  if (!input('consent').checked) return
  message = ''
  element('heard').textContent = '—'
  speech.listen()
}
button('play').onclick = () => speak(trials[scores.length % 8].prompt, false)
button('readback').onclick = () => speak(correctedReadback, true)
button('stop').onclick = button('stopReadback').onclick = () => stop(true)
button('correct').onclick = () => score(true)
button('miss').onclick = () => score(false)
input('consent').onchange = () => {
  if (!input('consent').checked) stop()
  render()
}
button('clear').onclick = () => {
  stop()
  input('device').value = ''
  for (const id of ['consent', 'stopped', 'audible']) input(id).checked = false
  location.reload()
}
input('device').oninput =
  input('audible').onchange =
  input('stopped').onchange =
    render
window.speechSynthesis?.addEventListener('voiceschanged', render)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop()
})
window.addEventListener('pagehide', () => stop())
render()

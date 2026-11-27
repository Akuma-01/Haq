import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SpeechController } from '../src/speech/controller'

class Recognition {
  static current: Recognition
  onstart = () => {}
  onresult = (_event: unknown) => {}
  onend = () => {}
  onerror = (_event: { error: string }) => {}
  start() {
    Recognition.current = this
    this.onstart()
  }
  stop = vi.fn()
  abort = vi.fn()
  submit(text: string) {
    this.onresult({ results: [{ isFinal: true, 0: { transcript: text } }] })
  }
}
const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] }
const events = {
  state: vi.fn(),
  partial: vi.fn(),
  final: vi.fn(),
  error: vi.fn(),
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  const Utterance = class {
    constructor(public text: string) {}
  }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  vi.stubGlobal('window', {
    isSecureContext: true,
    webkitSpeechRecognition: Recognition,
    speechSynthesis: synth,
    SpeechSynthesisUtterance: Utterance,
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('waits for end before delivering one final turn; playback and recording exclude one another', () => {
  const c = new SpeechController(events)
  c.listen()
  const first = Recognition.current
  c.speak('सवाल')
  expect(synth.speak).not.toHaveBeenCalled()
  first.submit('दो महीने')
  first.submit('दो महीने')
  expect(events.final).not.toHaveBeenCalled()
  first.onend()
  expect(events.final).toHaveBeenCalledExactlyOnceWith('दो महीने')
  c.speak('दो महीने?')
  c.listen()
  expect(Recognition.current).toBe(first)
  c.cancel()
  c.listen()
  expect(Recognition.current).not.toBe(first)
  first.submit('देर से आया')
  first.onend()
  expect(events.final).toHaveBeenCalledTimes(1)
})
it('ignores a cancelled answer and keeps mic off during delayed hardware release', () => {
  const c = new SpeechController(events)
  c.listen()
  const turn = Recognition.current
  c.cancel()
  expect(turn.abort).toHaveBeenCalledOnce()
  turn.submit('हाँ')
  c.speak('अगला सवाल')
  expect(synth.speak).not.toHaveBeenCalled()
  turn.onend()
  expect(events.final).not.toHaveBeenCalled()
})
it.each(['network', 'not-allowed', 'no-speech', 'audio-capture'])(
  'reports %s and preserves prior facts',
  (code) => {
    const c = new SpeechController(events)
    c.listen()
    Recognition.current.onerror({ error: code })
    Recognition.current.onend()
    expect(events.error).toHaveBeenCalledWith(expect.any(String), 'input')
    expect(events.final).not.toHaveBeenCalled()
    expect(events.state).toHaveBeenLastCalledWith('idle')
  },
)
it('times out a silent attempt', () => {
  const c = new SpeechController(events)
  c.listen()
  vi.advanceTimersByTime(22000)
  expect(Recognition.current.abort).toHaveBeenCalledOnce()
  Recognition.current.onend()
  expect(events.error).toHaveBeenCalled()
})

it('reports completed playback only after an uninterrupted utterance ends', () => {
  const playbackEnded = vi.fn()
  const controller = new SpeechController({ ...events, playbackEnded })
  controller.speak('पहला')
  const interrupted = synth.speak.mock.calls[0][0]
  controller.cancel()
  interrupted.onend()
  expect(playbackEnded).not.toHaveBeenCalled()
  controller.speak('दूसरा')
  synth.speak.mock.calls[1][0].onend()
  expect(playbackEnded).toHaveBeenCalledOnce()
})

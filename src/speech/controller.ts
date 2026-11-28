export type AudioState =
  'idle' | 'starting' | 'listening' | 'processing' | 'speaking' | 'stopping'
export const audioLabels: Record<AudioState, string> = {
  idle: 'माइक बंद',
  starting: 'माइक शुरू हो रहा है',
  listening: 'सुन रहा है',
  processing: 'जवाब समझ रहा है',
  speaking: 'हक़ बोल रहा है · माइक बंद',
  stopping: 'रुक रहा है',
}
export type SpeechEvents = {
  state: (s: AudioState) => void
  playbackEnded?: () => void
  partial: (text: string) => void
  final: (text: string) => void
  error: (message: string, type: 'input' | 'output') => void
}
function recognitionClass() {
  return window.SpeechRecognition || window.webkitSpeechRecognition
}
export function canListen() {
  return !!recognitionClass() && window.isSecureContext
}
export function hindiVoice() {
  return (
    window.speechSynthesis
      ?.getVoices()
      .find((v) => /^hi(?:[-_]|$)/i.test(v.lang)) ?? null
  )
}
export class SpeechController {
  private recognition: SpeechRecognition | null = null
  private utterance: SpeechSynthesisUtterance | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private cancelled = false
  constructor(private events: SpeechEvents) {}
  listen(onFinal = this.events.final, locale: 'hi-IN' | 'en-IN' = 'hi-IN') {
    if (this.recognition || this.utterance) return
    if (!canListen()) {
      this.events.error(
        'यहाँ माइक उपलब्ध नहीं है। अपना जवाब लिखें या डिवाइस के कीबोर्ड का माइक इस्तेमाल करें।',
        'input',
      )
      return
    }
    const turn = new (recognitionClass())()
    this.recognition = turn
    this.cancelled = false
    turn.lang = locale
    turn.continuous = false
    turn.interimResults = true
    let finalText = ''
    let failure = ''
    turn.onstart = () => {
      if (turn === this.recognition && !this.cancelled)
        this.events.state('listening')
    }
    turn.onresult = (e) => {
      if (turn !== this.recognition || this.cancelled) return
      const results = Array.from(e.results)
      finalText = results
        .filter((r) => r.isFinal)
        .map((r) => r[0].transcript)
        .join(' ')
        .trim()
      this.events.partial(results.map((r) => r[0].transcript).join(' '))
      if (finalText) this.events.state('processing')
    }
    turn.onspeechend = () => {
      if (turn === this.recognition && !this.cancelled)
        this.events.state('processing')
    }
    turn.onerror = (e) => {
      if (turn !== this.recognition) return
      const messages: Record<string, string> = {
        'not-allowed':
          'माइक की अनुमति नहीं मिली। लिखकर जारी रखें या ब्राउज़र में अनुमति देकर फिर कोशिश करें।',
        'service-not-allowed':
          'इस डिवाइस पर स्पीच सेवा उपलब्ध नहीं है। लिखकर जारी रखें।',
        network:
          'स्पीच सेवा से संपर्क नहीं हुआ। आपके पिछले जवाब यहीं हैं। फिर बोलें या लिखें।',
        'audio-capture': 'माइक उपलब्ध नहीं है। लिखकर जारी रखें।',
        'no-speech': 'जवाब सुनाई नहीं दिया। फिर बोलें या लिखें।',
      }
      failure = messages[e.error] ?? 'जवाब समझ नहीं आया। फिर बोलें या लिखें।'
    }
    turn.onend = () => {
      if (turn !== this.recognition) return
      clearTimeout(this.timer)
      this.recognition = null
      this.events.partial('')
      this.events.state('idle')
      if (this.cancelled) return
      if (failure || !finalText)
        this.events.error(
          failure || 'जवाब सुनाई नहीं दिया। फिर बोलें या लिखें।',
          'input',
        )
      else onFinal(finalText)
    }
    this.events.state('starting')
    try {
      turn.start()
      this.timer = setTimeout(() => {
        if (this.recognition !== turn) return
        failure = 'समय पूरा हुआ। फिर बोलें या लिखें।'
        turn.abort()
        this.waitForRelease(turn)
      }, 22000)
    } catch {
      this.recognition = null
      this.events.state('idle')
      this.events.error('माइक शुरू नहीं हुआ। फिर कोशिश करें या लिखें।', 'input')
    }
  }
  private waitForRelease(turn: SpeechRecognition) {
    if (this.recognition !== turn) return
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      if (this.recognition !== turn) return
      // Retain the lock until the browser confirms the hardware was released.
      this.events.error(
        'ब्राउज़र ने माइक बंद होने की पुष्टि नहीं की। आप लिखकर जारी रख सकते हैं।',
        'input',
      )
    }, 3000)
  }
  finish() {
    if (!this.recognition || this.cancelled) return
    this.events.state('processing')
    this.recognition.stop()
    if (this.recognition) this.waitForRelease(this.recognition)
  }
  speak(text: string, locale: 'hi-IN' | 'en-IN' = 'hi-IN') {
    if (this.recognition) return
    this.cancel()
    const synth = window.speechSynthesis
    if (!synth || !window.SpeechSynthesisUtterance) {
      this.events.error(
        'इस डिवाइस पर आवाज़ उपलब्ध नहीं है। सवाल और सारांश स्क्रीन पर पढ़ें।',
        'output',
      )
      return
    }
    const u = new SpeechSynthesisUtterance(text)
    this.utterance = u
    u.lang = locale
    u.rate = 0.94
    if (locale === 'hi-IN') u.voice = hindiVoice()
    const done = (failed: boolean) => {
      if (this.utterance !== u) return
      clearTimeout(this.timer)
      this.utterance = null
      this.events.state('idle')
      if (failed)
        this.events.error(
          'आवाज़ नहीं चल पाई। फिर सुनें चुनें, या स्क्रीन पर पढ़ें।',
          'output',
        )
    }
    u.onend = () => {
      if (this.utterance !== u) return
      done(false)
      this.events.playbackEnded?.()
    }
    u.onerror = () => done(true)
    this.events.state('speaking')
    this.timer = setTimeout(() => {
      done(true)
      synth.cancel()
    }, 60000)
    try {
      synth.speak(u)
    } catch {
      done(true)
    }
  }
  cancel() {
    if (this.recognition) {
      if (this.cancelled) return
      this.cancelled = true
      this.events.state('stopping')
      const turn = this.recognition
      turn.abort()
      this.waitForRelease(turn)
      return
    }
    clearTimeout(this.timer)
    if (this.utterance) {
      this.utterance = null
      window.speechSynthesis?.cancel()
    }
    this.events.partial('')
    this.events.state('idle')
  }
}

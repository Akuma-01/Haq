import { useEffect, useReducer, useRef, useState } from 'react'
import {
  AudioLines,
  Mic,
  Keyboard,
  ShieldCheck,
  LockKeyhole,
  FileText,
  ListChecks,
  Check,
  Square,
  Volume2,
  VolumeX,
  RotateCcw,
  Pencil,
  Download,
  ExternalLink,
  BookOpen,
  X,
} from 'lucide-react'
import { Statement } from './components/Statement'
import {
  initialSession,
  sessionReducer,
  question,
  readback,
  rows,
  complete,
  type Stage,
} from './core/session'
import { fieldKeys, type FieldKey, type Channel } from './core/case'
import { labels } from './flows/unpaidWages/questions'
import { downloadSummary, gap } from './core/export'
import { evidenceFor, guidanceFor } from './flows/unpaidWages/guidance'
import {
  SpeechController,
  audioLabels,
  type AudioState,
} from './speech/controller'

const steps: { stage: Stage; label: string }[] = [
  { stage: 'start', label: 'शुरुआत' },
  { stage: 'intake', label: 'बातचीत' },
  { stage: 'review', label: 'तथ्य जाँचें' },
  { stage: 'guidance', label: 'सारांश' },
]
function App() {
  const [s, dispatch] = useReducer(sessionReducer, undefined, initialSession)
  const [mode, setMode] = useState<'voice' | 'text'>('text')
  const [sound, setSound] = useState(false)
  const [consent, setConsent] = useState(false)
  const [modal, setModal] = useState<'voice' | 'reset' | 'privacy' | null>(null)
  const [audio, setAudio] = useState<AudioState>('idle')
  const [partial, setPartial] = useState('')
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [downloaded, setDownloaded] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [speech] = useState(
    () =>
      new SpeechController({
        state: setAudio,
        partial: setPartial,
        final: (text) => {
          setError('')
          dispatch({ type: 'answer', text, channel: 'voice' })
        },
        error: (msg, type) => {
          setError(msg)
          if (type === 'input') {
            setMode('text')
            setSound(false)
          }
        },
      }),
  )
  const review = s.stage === 'review' && !s.focus
  const active = s.stage === 'intake' || s.stage === 'review'
  const current = steps.findIndex((step) => step.stage === s.stage)
  const source = s.stage === 'guidance' ? guidanceFor(s) : null
  const result =
    'आपका जाँचा हुआ सारांश तैयार है। ' + (source ? source.action : gap)
  const spoken =
    s.stage === 'guidance'
      ? result
      : review
        ? s.hint || readback(s)
        : question(s)
  useEffect(() => {
    // Refresh the browser's voice inventory, including voices loaded asynchronously.
    const synth = window.speechSynthesis
    const refresh = () => synth?.getVoices()
    refresh()
    synth?.addEventListener('voiceschanged', refresh)
    const background = () => {
      if (document.hidden) speech.cancel()
    }
    document.addEventListener('visibilitychange', background)
    window.addEventListener('pagehide', backgroundStop)
    function backgroundStop() {
      speech.cancel()
    }
    return () => {
      speech.cancel()
      synth?.removeEventListener('voiceschanged', refresh)
      document.removeEventListener('visibilitychange', background)
      window.removeEventListener('pagehide', backgroundStop)
    }
  }, [speech])
  useEffect(() => {
    if (s.stage !== 'start' && sound && !modal) speech.speak(spoken)
    // Each final turn, including a retry with identical words, is a new prompt.
  }, [s.stage, s.turn, s.focus, spoken, sound, speech, modal])
  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal()
    if (!modal && dialog.current?.open) dialog.current?.close()
  }, [modal])
  useEffect(() => {
    if (s.stage !== 'start') heading.current?.focus()
  }, [s.stage])
  function showModal(value: typeof modal) {
    speech.cancel()
    setModal(value)
  }
  function startVoice() {
    setConsent(true)
    setMode('voice')
    setSound(true)
    setError('')
    setModal(null)
    if (s.stage === 'start') dispatch({ type: 'start' })
  }
  function startText() {
    speech.cancel()
    setMode('text')
    setSound(false)
    setError('')
    setModal(null)
    if (s.stage === 'start') dispatch({ type: 'start' })
  }
  function answer(text: string, channel: Channel) {
    if (!text.trim()) return
    speech.cancel()
    setError('')
    setDraft('')
    dispatch({ type: 'answer', text, channel })
  }
  function edit(key: FieldKey) {
    speech.cancel()
    setDraft('')
    setError('')
    setDownloaded(false)
    dispatch({ type: 'edit', key })
  }
  function reset() {
    speech.cancel()
    dispatch({ type: 'reset' })
    setModal(null)
    setConsent(false)
    setSound(false)
    setMode('text')
    setError('')
    setDraft('')
    setDownloaded(false)
  }
  const status = (
    <span className={'audio-status ' + audio} role="status">
      <i />
      {audioLabels[audio]}
    </span>
  )
  const playback =
    audio === 'speaking' ? (
      <button className="link stop" onClick={() => speech.cancel()}>
        <Square />
        रोकें
      </button>
    ) : (
      <button
        className="link"
        disabled={audio !== 'idle'}
        onClick={() => {
          setError('')
          speech.speak(spoken)
        }}
      >
        <Volume2 />
        फिर सुनें
      </button>
    )
  return (
    <div className="app">
      <header className="mast">
        <div className="mast-inner">
          <div className="brand">
            <span className="brand-icon">
              <AudioLines />
            </span>
            <b>हक़</b>
            <span className="latin-brand">Haq</span>
          </div>
          {s.stage === 'start' ? (
            <button className="quiet" onClick={() => showModal('privacy')}>
              <ShieldCheck />
              गोपनीयता
            </button>
          ) : (
            <div className="utility">
              <button
                className="quiet"
                aria-label={sound ? 'आवाज़ बंद करें' : 'आवाज़ चालू करें'}
                aria-pressed={sound}
                onClick={() => {
                  speech.cancel()
                  setSound(!sound)
                }}
              >
                {sound ? <Volume2 /> : <VolumeX />}
                <span>आवाज़</span>
              </button>
              <button className="quiet" onClick={() => showModal('reset')}>
                <RotateCcw />
                <span>नई शुरुआत</span>
              </button>
            </div>
          )}
        </div>
      </header>
      <main>
        <ol className="steps" aria-label="सत्र के चरण">
          {steps.map((step, i) => (
            <li
              key={step.stage}
              className={i === current ? 'current' : i < current ? 'done' : ''}
              aria-current={i === current ? 'step' : undefined}
            >
              <span className="step-num">
                {i < current ? <Check size={14} /> : i + 1}
              </span>
              <span>{step.label}</span>
            </li>
          ))}
        </ol>
        {s.stage === 'start' ? (
          <div className="workspace start">
            <section className="start-copy">
              <div className="section-label">
                <span className="short-rule" />
                वेतन सहायता
              </div>
              <h1>
                अपनी रुकी हुई
                <br />
                तनख़्वाह की बात कहें।
              </h1>
              <p className="lead">
                हिंदी या हिंग्लिश में बताइए क्या हुआ। हक़ आपकी बात सुनकर एक
                सारांश बनाएगा, जिसे आप जाँचकर अपने पास रख सकते हैं।
              </p>
              <div className="start-actions">
                <button className="primary" onClick={() => showModal('voice')}>
                  <Mic />
                  बोलकर शुरू करें
                </button>
                <button className="secondary" onClick={startText}>
                  <Keyboard />
                  लिखकर शुरू करें
                </button>
              </div>
              <div className="mic-note">
                <span className="off-dot" />
                माइक अभी बंद है।
              </div>
            </section>
            <Statement data={s} sample />
          </div>
        ) : (
          <div className="workspace work">
            <section className="work-content">
              <div className="section-label">
                <span className="short-rule" />
                {steps[current].label}
              </div>
              <h1 ref={heading} tabIndex={-1}>
                {s.stage === 'guidance'
                  ? 'आपका सारांश तैयार है।'
                  : review
                    ? 'क्या ये बातें सही हैं?'
                    : question(s)}
              </h1>
              {s.stage === 'intake' && s.focus === 'issue' && !s.last && (
                <p className="lead">
                  जैसे किसी भरोसेमंद इंसान को बताते, वैसे ही बताइए।
                </p>
              )}
              {s.last && active && (
                <div className="heard">
                  <span>आपने कहा</span>
                  <p lang="hi">“{s.last}”</p>
                </div>
              )}
              {review && (
                <>
                  <p className="intro">
                    {s.hint ||
                      'कुछ बदलना है तो बोलें या उस पंक्ति पर बदलें चुनें। सब सही है तो कहें “हाँ, सब सही है।”'}
                  </p>
                  <dl className="facts">
                    {rows(s).map((row) => (
                      <div
                        key={row.key}
                        className={s.changed === row.key ? 'updated' : ''}
                      >
                        <dt>{row.label}</dt>
                        <dd>
                          {row.value}
                          {s.changed === row.key && <small>बदला गया</small>}
                        </dd>
                        <button
                          className="edit"
                          onClick={() => edit(row.key)}
                          aria-label={row.label + ' बदलें'}
                        >
                          <Pencil size={15} />
                          <span>बदलें</span>
                        </button>
                      </div>
                    ))}
                  </dl>
                </>
              )}
              {active && (
                <div className="answer-block">
                  <div className="mode-line">
                    {status}
                    {playback}
                  </div>
                  {partial && <p className="interim">{partial}</p>}
                  {mode === 'voice' ? (
                    <div className="action-group">
                      {audio === 'idle' ? (
                        <button
                          className="primary"
                          onClick={() => {
                            setError('')
                            speech.listen()
                          }}
                        >
                          <Mic />
                          बोलें
                        </button>
                      ) : audio === 'listening' ? (
                        <button
                          className="primary"
                          onClick={() => speech.finish()}
                        >
                          <Check />
                          जवाब पूरा करें
                        </button>
                      ) : null}
                      {audio !== 'idle' && audio !== 'speaking' && (
                        <button
                          className="secondary stop"
                          onClick={() => speech.cancel()}
                        >
                          <Square />
                          रोकें
                        </button>
                      )}
                      <button className="secondary" onClick={startText}>
                        <Keyboard />
                        लिखें
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        answer(draft, 'text')
                      }}
                    >
                      <label htmlFor="reply">
                        {review ? 'पुष्टि या सुधार लिखें' : 'अपना जवाब लिखें'}
                      </label>
                      <textarea
                        id="reply"
                        rows={2}
                        value={draft}
                        maxLength={1800}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder={
                          review ? 'जैसे, दो नहीं तीन महीने' : 'यहाँ लिखें…'
                        }
                      />
                      <div className="action-group">
                        <button className="primary" disabled={!draft.trim()}>
                          जवाब दें
                        </button>
                        <button
                          className="secondary"
                          type="button"
                          onClick={() =>
                            consent ? startVoice() : showModal('voice')
                          }
                        >
                          <Mic />
                          बोलें
                        </button>
                      </div>
                    </form>
                  )}
                  {error && (
                    <p className="notice" role="alert">
                      {error}
                    </p>
                  )}
                  {s.focus && (
                    <button
                      className="link skip"
                      onClick={() => answer('पता नहीं', 'control')}
                    >
                      पता नहीं / छोड़ें
                    </button>
                  )}
                  {review && (
                    <button
                      className="primary confirm"
                      onClick={() => {
                        speech.cancel()
                        setError('')
                        dispatch({ type: 'confirm', revision: s.revision })
                      }}
                    >
                      <Check />
                      हाँ, सब सही है
                    </button>
                  )}
                </div>
              )}
              {s.stage === 'guidance' && (
                <>
                  <p className="intro">
                    आपने अपने तथ्य जाँच लिए हैं। फ़ाइल किसके साथ साझा करनी है,
                    यह आप तय करें।
                  </p>
                  <button
                    className="primary"
                    onClick={() => {
                      downloadSummary(s)
                      setDownloaded(true)
                    }}
                  >
                    <Download />
                    सारांश डाउनलोड करें (.txt)
                  </button>
                  {downloaded && (
                    <p role="status">फ़ाइल का नाम: haq-wage-summary.txt</p>
                  )}
                  <section className="outcome">
                    <h2>
                      <ListChecks />
                      संभालकर रखें
                    </h2>
                    <ul>
                      {evidenceFor(s).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </section>
                  <section className="outcome">
                    <h2>
                      <BookOpen />
                      अगला कदम
                    </h2>
                    <p>{source?.action ?? gap}</p>
                    {source && (
                      <>
                        <a href={source.url} target="_blank" rel="noreferrer">
                          {source.publisher}
                          <ExternalLink size={15} />
                        </a>
                        <small>स्रोत जाँचा गया · {source.reviewedOn}</small>
                      </>
                    )}
                  </section>
                  <div className="action-group">
                    {playback}
                    <button
                      className="link"
                      onClick={() => {
                        speech.cancel()
                        setDownloaded(false)
                        dispatch({ type: 'reopen' })
                      }}
                    >
                      <Pencil />
                      तथ्य बदलें
                    </button>
                  </div>
                  {error && <p role="alert">{error}</p>}
                </>
              )}
            </section>
            <div className="side">
              <Statement data={s} />
              {active && (
                <p className="progress-note">
                  <FileText size={16} />
                  {
                    fieldKeys.filter(
                      (k) => k !== 'total' && complete(s.facts[k]),
                    ).length
                  }{' '}
                  / 9 बातें दर्ज
                </p>
              )}
            </div>
          </div>
        )}
        <div className="privacy-strip">
          <div className="privacy-icon">
            <LockKeyhole />
          </div>
          <div>
            <h2>आपकी बात, आपके पास</h2>
            <p>
              आपके जवाब इस टैब में रहते हैं। पेज बंद करने या रीफ़्रेश करने पर वे
              मिट जाते हैं।
            </p>
          </div>
        </div>
      </main>
      <footer>
        <span>
          हक़ <span className="foot-divider">/</span> Haq
        </span>
        <span>वेतन शिकायत सहायक</span>
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="modal-title"
        onCancel={(e) => {
          e.preventDefault()
          setModal(null)
        }}
      >
        <button
          className="close"
          aria-label="बंद करें"
          onClick={() => setModal(null)}
        >
          <X />
        </button>
        <div className="dialog-icon">
          {modal === 'reset' ? <RotateCcw /> : <ShieldCheck />}
        </div>
        <h2 id="modal-title">
          {modal === 'voice'
            ? 'माइक इस्तेमाल करें?'
            : modal === 'reset'
              ? 'यह सत्र मिटाएँ?'
              : 'आपकी गोपनीयता'}
        </h2>
        <p>
          {modal === 'reset'
            ? 'इस टैब के सभी जवाब मिट जाएँगे। डाउनलोड की गई फ़ाइल आपके पास रहेगी।'
            : 'बोली समझने के लिए आपका ब्राउज़र आवाज़ अपनी स्पीच सेवा को भेज सकता है। हक़ ऑडियो रिकॉर्डिंग नहीं रखता। जवाब इस टैब में रहते हैं और रीफ़्रेश करने पर मिट जाते हैं।'}
        </p>
        {modal === 'voice' ? (
          <div className="dialog-actions">
            <button className="primary" onClick={startVoice}>
              <Mic />
              हाँ, माइक इस्तेमाल करें
            </button>
            <button className="secondary" onClick={startText}>
              <Keyboard />
              लिखकर जारी रखें
            </button>
          </div>
        ) : modal === 'reset' ? (
          <div className="dialog-actions">
            <button className="secondary" onClick={() => setModal(null)}>
              सत्र में रहें
            </button>
            <button className="primary" onClick={reset}>
              मिटाकर नई शुरुआत करें
            </button>
          </div>
        ) : (
          <button className="primary" onClick={() => setModal(null)}>
            ठीक है
          </button>
        )}
      </dialog>
    </div>
  )
}
export default App

import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Copy,
  ExternalLink,
  ListChecks,
  MessageSquare,
  Mic,
  Phone,
  Square,
  Volume2,
} from 'lucide-react'
import type { CaseData } from '../core/case'
import {
  asksForCoaching,
  discussedSuggestions,
  coachReply,
  type CoachTurn,
} from '../flows/unpaidWages/followUp'
import { SavePlan } from './SavePlan'
import { gap } from '../core/export'
import {
  choicePrompt,
  spokenChoice,
  workerWords,
  type WorkerChoice,
} from '../flows/unpaidWages/actions'
import { evidenceFor, guidanceFor } from '../flows/unpaidWages/guidance'
import {
  audioLabels,
  type AudioState,
  type SpeechController,
} from '../speech/controller'

type Props = {
  data: CaseData
  speech: SpeechController
  audio: AudioState
  sound: boolean
  consent: boolean
  paused: boolean
  requestConsent: () => void
}
export function WorkerActions({
  data,
  speech,
  audio,
  sound,
  consent,
  paused,
  requestConsent,
}: Props) {
  const [choice, setChoice] = useState<WorkerChoice | 'coach' | null>(null)
  const [draft, setDraft] = useState(() => workerWords(data, 'employer'))
  const [notice, setNotice] = useState('')
  const [turns, setTurns] = useState<CoachTurn[]>([])
  const [question, setQuestion] = useState('')
  const last = turns.at(-1)
  const box = useRef<HTMLTextAreaElement>(null)
  const source = guidanceFor(data)
  const callWords = workerWords(data, 'help')
  const words =
    choice === 'employer'
      ? draft
      : choice === 'help'
        ? source
          ? source.action + ' आप ऐसे पूछ सकते हैं। ' + callWords
          : gap
        : choice === 'coach' && last
          ? last.reply
          : choicePrompt
  const currentWords = useRef(words)
  useEffect(() => {
    currentWords.current = words
  }, [words])
  useEffect(() => {
    if (sound && !paused) speech.speak(currentWords.current)
  }, [choice, choice === 'coach' ? last : null, sound, paused, speech])
  function select(next: WorkerChoice | null) {
    speech.cancel()
    setNotice('')
    setChoice(next)
  }
  function followUp(input: string) {
    speech.cancel()
    setNotice('')
    setQuestion('')
    const action = spokenChoice(input)
    if (
      !asksForCoaching(input) &&
      action &&
      /चाहिए|चुन|चाहता|चाहती|माँगनी|मांगनी|पूछूँगा|पूछूँगी|chahiye|maangni|i want/i.test(
        input,
      )
    ) {
      select(action)
      return
    }
    setTurns((items) => [
      ...items,
      coachReply(data, items.at(-1), input, !!source),
    ])
    setChoice('coach')
  }
  function openCoach() {
    if (!last) followUp('')
    else {
      speech.cancel()
      setNotice('')
      setChoice('coach')
    }
  }
  function listen() {
    if (!consent) {
      requestConsent()
      return
    }
    setNotice('')
    speech.listen((text) => {
      if (choice === 'employer') {
        setDraft(text)
        if (sound) speech.speak(text)
        return
      }
      if (choice === 'coach' || asksForCoaching(text)) {
        followUp(text)
        return
      }
      const next = spokenChoice(text)
      if (next) select(next)
      else {
        setNotice('विकल्प साफ़ नहीं हुआ। ' + choicePrompt)
        if (sound) speech.speak(choicePrompt)
      }
    })
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft)
      setNotice('संदेश कॉपी हो गया। इसे भेजना आपके हाथ में है।')
    } catch {
      box.current?.focus()
      box.current?.select()
      setNotice('अपने डिवाइस के कॉपी विकल्प से चुना हुआ संदेश कॉपी करें।')
    }
  }
  return (
    <>
      {!choice && (
        <div className="next-choices">
          <button className="secondary" onClick={() => select('employer')}>
            <MessageSquare />
            मुझे अपनी तनख़्वाह माँगनी है
          </button>
          <button className="secondary" onClick={() => select('help')}>
            <Phone />
            मुझे बाहर से मदद चाहिए
          </button>
        </div>
      )}
      {choice !== 'coach' && (
        <button className="secondary" onClick={openCoach}>
          <ListChecks />
          हक़ से आगे पूछें · कौन सा रिकॉर्ड देखूँ?
        </button>
      )}
      {choice === 'coach' && last && (
        <section className="outcome">
          <h2>
            <MessageSquare />
            हक़ से आगे पूछें
          </h2>
          {turns.length > 1 && (
            <details>
              <summary>पिछली बातचीत</summary>
              {turns.slice(0, -1).map((turn, i) => (
                <div className="heard" key={i}>
                  {turn.question && <p>आप · {turn.question}</p>}
                  <p>हक़ · {turn.reply}</p>
                </div>
              ))}
            </details>
          )}
          {last.question && (
            <p className="heard">आपने पूछा · {last.question}</p>
          )}
          <p aria-live="polite">{last.reply}</p>
          <div className="action-group">
            {(last.topic
              ? ['हाँ', 'नहीं', 'दूसरा सुझाव', 'अब क्या करूँ?']
              : ['कौन सा रिकॉर्ड देखूँ?']
            ).map((label) => (
              <button
                key={label}
                className="secondary"
                onClick={() => followUp(label)}
              >
                {label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (question.trim()) followUp(question.trim())
            }}
          >
            <label htmlFor="follow-up">अपना सवाल या जवाब लिखें</label>
            <textarea
              id="follow-up"
              rows={2}
              maxLength={1000}
              value={question}
              onChange={(e) => {
                speech.cancel()
                setQuestion(e.target.value)
              }}
            />
            <button className="secondary" disabled={!question.trim()}>
              हक़ से पूछें
            </button>
          </form>
          {!last.topic && (
            <div className="action-group">
              <button className="link" onClick={() => select('employer')}>
                वेतन के लिए संदेश तैयार करें
              </button>
              <button className="link" onClick={() => select('help')}>
                बाहरी मदद देखें
              </button>
            </div>
          )}
        </section>
      )}
      {choice === 'employer' && (
        <section className="outcome">
          <h2>
            <MessageSquare />
            वेतन के लिए संदेश
          </h2>
          <label htmlFor="wage-request">
            अपनी बात के हिसाब से बदलें। भेजना है या नहीं, आप तय करें।
          </label>
          <textarea
            id="wage-request"
            ref={box}
            rows={4}
            value={draft}
            onChange={(e) => {
              speech.cancel()
              setDraft(e.target.value)
              setNotice('')
            }}
          />
          <button className="primary" disabled={!draft.trim()} onClick={copy}>
            <Copy />
            संदेश कॉपी करें
          </button>
        </section>
      )}
      {choice === 'help' && (
        <section className="outcome">
          <h2>
            <Phone />
            {source?.title ?? 'बाहरी मदद'}
          </h2>
          {source ? (
            <>
              <p>{source.action}</p>
              <a href={'tel:' + source.phone} onClick={() => speech.cancel()}>
                <Phone size={18} />
                {source.phone} पर फ़ोन करें
              </a>
              <h3>फ़ोन पर ऐसे पूछ सकते हैं</h3>
              <p>{callWords}</p>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.publisher}
                <ExternalLink size={15} />
              </a>
              <small>स्रोत जाँचा गया · {source.reviewedOn}</small>
            </>
          ) : (
            <>
              <p>{gap}</p>
              <button className="link" onClick={() => select('employer')}>
                वेतन के लिए संदेश तैयार करें
              </button>
            </>
          )}
        </section>
      )}
      <div className="action-group">
        {audio === 'idle' ? (
          <>
            {choice !== 'help' && (
              <button className="secondary" onClick={listen}>
                <Mic />
                {choice === 'coach'
                  ? 'सवाल या जवाब बोलें'
                  : choice
                    ? 'पूरा नया संदेश बोलें'
                    : 'विकल्प बोलें'}
              </button>
            )}
            <button
              className="link"
              disabled={!words.trim()}
              onClick={() => speech.speak(words)}
            >
              <Volume2 />
              {choice === 'employer' ? 'संदेश सुनें' : 'फिर सुनें'}
            </button>
          </>
        ) : (
          <>
            {audio === 'listening' && (
              <button className="secondary" onClick={() => speech.finish()}>
                <Check />
                बात पूरी हुई
              </button>
            )}
            <button className="link stop" onClick={() => speech.cancel()}>
              <Square />
              रोकें
            </button>
          </>
        )}
        {choice && (
          <button className="link" onClick={() => select(null)}>
            दूसरा विकल्प चुनें
          </button>
        )}
      </div>
      <p className="mic-note" role="status">
        {audioLabels[audio]}
      </p>
      {notice && <p role="status">{notice}</p>}
      <section className="outcome">
        <h2>
          <ListChecks />
          संभालकर रखें
        </h2>
        <ul>
          {evidenceFor(data).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <SavePlan
        data={data}
        draft={draft}
        source={source}
        suggestions={discussedSuggestions(turns)}
      />
    </>
  )
}

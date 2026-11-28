import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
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
import {
  breakdownAction,
  shortPayGap,
  comparison,
} from '../flows/shortPay/outcome'
import { isShortPay, type CaseData } from '../core/case'
import {
  asksForCoaching,
  discussedSuggestions,
  coachReply,
  type CoachTurn,
} from '../flows/unpaidWages/followUp'
import {
  contactAnswer,
  contactQuestions,
  contactTips,
  followUpRequests,
  type ContactPath,
  type ContactQuestion,
} from '../flows/unpaidWages/priorContact'
import {
  employerDraft,
  draftLanguages,
  type DraftLanguage,
} from '../flows/unpaidWages/employerDraft'
import {
  asksAboutRights,
  rightsAnswer,
  rightsQuestion,
  scopeReply,
  timingSource,
  type ScopeReply,
  type TimingContext,
} from '../flows/unpaidWages/rights'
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
  const short = isShortPay(data.facts)
  const difference = short ? comparison(data).difference : null
  const employerLabel = short ? breakdownAction : 'मुझे अपनी तनख़्वाह माँगनी है'
  const prompt = short
    ? 'इस अवधि की पर्ची को मिली रकम से मिलाएँ। आप वेतन का लिखित हिसाब माँग सकते हैं या रिकॉर्ड के बारे में पूछ सकते हैं।'
    : choicePrompt
  const coverageGap = short ? shortPayGap : gap
  const [choice, setChoice] = useState<WorkerChoice | 'coach' | null>(null)
  const [rightsOpen, setRightsOpen] = useState(false)
  const [scope, setScope] = useState<TimingContext>(null)
  const rights = rightsAnswer(data, scope)
  const [language, setLanguage] = useState<DraftLanguage>('hi')
  const [edits, setEdits] = useState<Partial<Record<DraftLanguage, string>>>({})
  const [notice, setNotice] = useState('')
  const [turns, setTurns] = useState<CoachTurn[]>([])
  const [question, setQuestion] = useState('')
  const [contactStep, setContactStep] = useState<ContactQuestion | null>(
    short ? null : 'contact',
  )
  const [contactPath, setContactPath] = useState<ContactPath>('skip')
  const [contactText, setContactText] = useState('')
  const [contactNote, setContactNote] = useState('')
  const tip = contactPath === 'skip' ? '' : contactTips[contactPath]
  const privatePath = contactPath === 'private'
  const draft = privatePath
    ? ''
    : (edits[language] ?? employerDraft(data, contactPath, language))
  const draftActive = !rightsOpen && choice === 'employer'
  const speechLocale = draftActive && language === 'en' ? 'en-IN' : 'hi-IN'
  const last = turns.at(-1)
  const box = useRef<HTMLTextAreaElement>(null)
  const source = guidanceFor(data)
  const callWords = workerWords(data, 'help')
  const actionWords =
    choice === 'employer'
      ? draft
      : choice === 'help'
        ? source
          ? source.action + ' आप ऐसे पूछ सकते हैं। ' + callWords
          : coverageGap
        : choice === 'coach' && last
          ? last.reply
          : prompt
  const words = rightsOpen
    ? rights.text
    : contactStep
      ? contactQuestions[contactStep].prompt +
        (contactStep === 'contact'
          ? ' नियम जानने के लिए पूछें, मेरे मामले में क्या लागू होता है?'
          : '')
      : draftActive && language !== 'hi'
        ? draft
        : [tip, actionWords].filter(Boolean).join(' ')
  const currentWords = useRef(words)
  useEffect(() => {
    currentWords.current = words
  }, [words])
  useEffect(() => {
    if (sound && !paused && currentWords.current.trim())
      speech.speak(currentWords.current, speechLocale)
  }, [
    language,
    speechLocale,
    contactStep,
    contactPath,
    rightsOpen,
    scope,
    choice,
    choice === 'coach' ? last : null,
    sound,
    paused,
    speech,
  ])
  function toggleRights(open: boolean) {
    speech.cancel()
    setNotice('')
    setRightsOpen(open)
    setScope(null)
  }
  function answerScope(answer: ScopeReply) {
    speech.cancel()
    setNotice('')
    setScope((previous) =>
      answer === 'regular' && previous === null ? 'working' : answer,
    )
  }
  function setDraft(value: string) {
    setEdits((previous) => ({ ...previous, [language]: value }))
  }
  function select(next: WorkerChoice | null) {
    speech.cancel()
    setNotice('')
    setChoice(next)
  }
  function answerContact(input: string) {
    if (!contactStep) return
    speech.cancel()
    if (asksAboutRights(input)) {
      toggleRights(true)
      return
    }
    const answer = contactAnswer(contactStep, input)
    if (!answer) {
      // A worker may already know which action they want to take.
      if (contactStep === 'contact') {
        if (asksForCoaching(input)) {
          setContactStep(null)
          followUp(input)
          return
        }
        const direct = spokenChoice(input)
        if (direct) {
          setContactStep(null)
          select(direct)
          return
        }
      }
      const hint =
        'बात साफ़ नहीं हुई। अपने जवाब से मिलता विकल्प चुनें या फिर बोलें।'
      setNotice(hint)
      if (sound) speech.speak(hint)
      return
    }
    setContactText('')
    setNotice('')
    if ('question' in answer) {
      setContactNote(input)
      setContactStep(answer.question)
      return
    }
    const path = answer.path
    if (path === 'skip' || path === 'private') setContactNote('')
    else if (contactStep !== 'timing') setContactNote(input)
    setContactStep(null)
    setContactPath(path)
    if (path === 'private') select('help')
    else if (path === 'skip') select(null)
    else select('employer')
  }
  function changeContact() {
    select(null)
    setContactPath('skip')
    setContactNote('')
    setContactText('')
    setEdits({})
    setContactStep('contact')
  }
  function followUp(input: string) {
    speech.cancel()
    setNotice('')
    setQuestion('')
    if (asksAboutRights(input)) {
      toggleRights(true)
      return
    }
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
      if (rightsOpen) {
        const reply = scopeReply(text)
        if (reply) answerScope(reply)
        else {
          const hint = 'हाँ, नहीं या पता नहीं कहें। ' + rights.text
          setNotice(hint)
          if (sound) speech.speak(hint)
        }
        return
      }
      if (!draftActive && asksAboutRights(text)) {
        toggleRights(true)
        return
      }
      if (contactStep) {
        answerContact(text)
        return
      }
      if (choice === 'employer') {
        if (language === 'hi-Latn' && /\p{Script=Devanagari}/u.test(text)) {
          const hint =
            'ब्राउज़र ने जवाब देवनागरी में लिखा। रोमन हिंदी में संदेश बदलने के लिए लिखें।'
          setNotice(hint)
          if (sound) speech.speak(hint)
          return
        }
        setDraft(text)
        if (sound) speech.speak(text, speechLocale)
        return
      }
      if (choice === 'coach' || asksForCoaching(text)) {
        followUp(text)
        return
      }
      const next = spokenChoice(text)
      if (next) select(next)
      else {
        setNotice('विकल्प साफ़ नहीं हुआ। ' + prompt)
        if (sound) speech.speak(prompt)
      }
    }, speechLocale)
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
      {!rightsOpen && (
        <button className="secondary" onClick={() => toggleRights(true)}>
          <BookOpen />
          {rightsQuestion}
        </button>
      )}
      {rightsOpen && (
        <section className="outcome">
          <h2>
            <BookOpen />
            {rightsQuestion}
          </h2>
          <p aria-live="polite">{rights.text}</p>
          {rights.kind === 'clarify' && (
            <div className="action-group">
              <button
                className="secondary"
                onClick={() => answerScope('regular')}
              >
                हाँ
              </button>
              <button
                className="secondary"
                onClick={() => answerScope('other')}
              >
                नहीं
              </button>
              <button
                className="secondary"
                onClick={() => answerScope('unknown')}
              >
                पता नहीं
              </button>
            </div>
          )}
          {rights.kind === 'rule' && (
            <>
              <h3>{timingSource.title}</h3>
              <blockquote lang="en">{timingSource.passage}</blockquote>
              <a
                href={timingSource.url}
                target="_blank"
                rel="noreferrer"
                onClick={() => speech.cancel()}
              >
                {timingSource.publisher} पर धारा पढ़ें{' '}
                <ExternalLink size={15} />
              </a>
              <small>स्रोत जाँचा गया · {timingSource.reviewedOn}</small>
            </>
          )}
          {scope && (
            <button
              className="link"
              onClick={() => {
                speech.cancel()
                setScope(null)
                setNotice('')
              }}
            >
              अपना जवाब बदलें
            </button>
          )}
          <button className="link" onClick={() => toggleRights(false)}>
            वापस बातचीत पर जाएँ
          </button>
        </section>
      )}
      {!rightsOpen && short && !choice && (
        <section className="outcome">
          <h2>वेतन का हिसाब जाँचें</h2>
          {difference && <p>हाथ में मिलने वाली रकम से फ़र्क · {difference}</p>}
          <p>
            इस अवधि की पर्ची और मिली रकम का हिसाब साथ देखकर सवाल तैयार करें।
          </p>
          {!source && <small>{coverageGap}</small>}
        </section>
      )}
      {!rightsOpen && contactStep && (
        <section className="outcome">
          <h2 aria-live="polite">{contactQuestions[contactStep].prompt}</h2>
          {contactNote && <p className="heard">आपने कहा · {contactNote}</p>}
          <div className="action-group">
            {contactQuestions[contactStep].options.map((label) => (
              <button
                key={label}
                className="secondary"
                onClick={() => answerContact(label)}
              >
                {label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              answerContact(contactText)
            }}
          >
            <label htmlFor="prior-contact">अपना जवाब लिखें</label>
            <textarea
              id="prior-contact"
              rows={2}
              maxLength={1000}
              value={contactText}
              onChange={(event) => {
                speech.cancel()
                setContactText(event.target.value)
              }}
            />
            <button className="secondary" disabled={!contactText.trim()}>
              जवाब दें
            </button>
          </form>
        </section>
      )}
      {!rightsOpen && tip && (
        <div className="outcome">
          {contactNote && (
            <p className="heard">
              पिछली बातचीत के बारे में आपने कहा · {contactNote}
            </p>
          )}
          <p aria-live="polite">{tip}</p>
        </div>
      )}
      {!rightsOpen && !contactStep && !choice && (
        <div className="next-choices">
          <button className="secondary" onClick={() => select('employer')}>
            <MessageSquare />
            {employerLabel}
          </button>
          <button className="secondary" onClick={() => select('help')}>
            <Phone />
            मुझे बाहर से मदद चाहिए
          </button>
        </div>
      )}
      {!rightsOpen && !contactStep && !privatePath && choice !== 'coach' && (
        <button className="secondary" onClick={openCoach}>
          <ListChecks />
          हक़ से आगे पूछें · कौन सा रिकॉर्ड देखूँ?
        </button>
      )}
      {!rightsOpen && choice === 'coach' && last && (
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
                {short ? breakdownAction : 'वेतन के लिए संदेश तैयार करें'}
              </button>
              <button className="link" onClick={() => select('help')}>
                बाहरी मदद देखें
              </button>
            </div>
          )}
        </section>
      )}
      {!rightsOpen && choice === 'employer' && (
        <section className="outcome">
          <h2>
            <MessageSquare />
            {followUpRequests[contactPath]
              ? 'पिछली बातचीत के बाद का संदेश'
              : short
                ? 'वेतन का हिसाब माँगें'
                : 'वेतन के लिए संदेश'}
          </h2>
          <fieldset className="draft-languages">
            <legend>संदेश की भाषा</legend>
            {draftLanguages.map(({ tag, label }) => (
              <label key={tag} lang={tag}>
                <input
                  type="radio"
                  name="draft-language"
                  checked={language === tag}
                  onChange={() => {
                    speech.cancel()
                    setLanguage(tag)
                    setNotice('')
                  }}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label htmlFor="wage-request">
            अपनी बात के हिसाब से बदलें। भेजना है या नहीं, आप तय करें।
          </label>
          <textarea
            id="wage-request"
            lang={language}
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
      {!rightsOpen && choice === 'help' && (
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
              <p>{coverageGap}</p>
              {!privatePath && (
                <button className="link" onClick={() => select('employer')}>
                  {short ? breakdownAction : 'वेतन के लिए संदेश तैयार करें'}
                </button>
              )}
            </>
          )}
        </section>
      )}
      <div className="action-group">
        {audio === 'idle' ? (
          <>
            {(rightsOpen ? rights.kind === 'clarify' : choice !== 'help') && (
              <button className="secondary" onClick={listen}>
                <Mic />
                {rightsOpen || contactStep
                  ? 'अपना जवाब बोलें'
                  : choice === 'coach'
                    ? 'सवाल या जवाब बोलें'
                    : choice
                      ? 'पूरा नया संदेश बोलें'
                      : 'विकल्प बोलें'}
              </button>
            )}
            <button
              className="link"
              disabled={!words.trim()}
              onClick={() => speech.speak(words, speechLocale)}
            >
              <Volume2 />
              {draftActive ? 'संदेश सुनें' : 'फिर सुनें'}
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
        {!rightsOpen && !short && !contactStep && (
          <button className="link" onClick={changeContact}>
            पिछली बातचीत का जवाब बदलें
          </button>
        )}
        {!rightsOpen && choice && !privatePath && (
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
      {!contactStep && (
        <SavePlan
          key={contactPath}
          data={data}
          draft={privatePath ? '' : draft}
          language={language}
          allowEmployer={!privatePath}
          source={source}
          suggestions={[
            ...(tip && contactPath !== 'first' ? [tip] : []),
            ...discussedSuggestions(turns),
          ]}
        />
      )}
    </>
  )
}

import { useId, useState } from 'react'
import { Download } from 'lucide-react'
import { breakdownAction } from '../flows/shortPay/outcome'
import { isShortPay, type CaseData } from '../core/case'
import { downloadSummary, type SavedPlan } from '../core/export'
import type { GuidanceEntry } from '../flows/unpaidWages/guidance'

type Props = {
  data: CaseData
  allowEmployer: boolean
  language: string
  draft: string
  source: GuidanceEntry | null
  suggestions: string[]
}
export function SavePlan({
  data,
  draft,
  language,
  source,
  suggestions,
  allowEmployer,
}: Props) {
  const groupId = useId()
  const [action, setAction] = useState<SavedPlan['action']>()
  const [selected, setSelected] = useState<string[]>([])
  const [approved, setApproved] = useState<string>()
  const [saved, setSaved] = useState(false)
  const includeMessage = !!draft.trim() && approved === draft
  const currentAction = action === 'help' && !source ? undefined : action
  const canSave = !!currentAction || !!selected.length || includeMessage
  return (
    <details className="save-plan" onChange={() => setSaved(false)}>
      <summary>मेरा अगला कदम सहेजें</summary>
      <p>जाँचे हुए तथ्यों के साथ फ़ाइल में क्या जोड़ना है, आप चुनें।</p>
      {(allowEmployer || source) && (
        <fieldset>
          <legend>मैं क्या करना चाहता हूँ?</legend>
          {allowEmployer && (
            <label>
              <input
                type="radio"
                name={groupId}
                checked={currentAction === 'employer'}
                onChange={() => setAction('employer')}
              />
              {isShortPay(data.facts)
                ? breakdownAction
                : 'भुगतान की तारीख़ पूछना'}
            </label>
          )}
          {source && (
            <label>
              <input
                type="radio"
                name={groupId}
                checked={currentAction === 'help'}
                onChange={() => setAction('help')}
              />
              {source.title} से पूछना
            </label>
          )}
          {currentAction && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setAction(undefined)
                setSaved(false)
              }}
            >
              कदम हटाएँ
            </button>
          )}
        </fieldset>
      )}
      {!!suggestions.length && (
        <fieldset>
          <legend>मुझे ढूँढना या सँभालना है</legend>
          {suggestions.map((item) => (
            <label key={item}>
              <input
                type="checkbox"
                checked={selected.includes(item)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, item]
                      : selected.filter((value) => value !== item),
                  )
                }
              />
              {item}
            </label>
          ))}
        </fieldset>
      )}
      {draft.trim() && (
        <fieldset>
          <legend>वेतन के लिए संदेश</legend>
          <p className="plan-message" lang={language}>
            {draft}
          </p>
          <label>
            <input
              type="checkbox"
              checked={includeMessage}
              onChange={(e) =>
                setApproved(e.target.checked ? draft : undefined)
              }
            />
            यही संदेश फ़ाइल में जोड़ें
          </label>
        </fieldset>
      )}
      <button
        className="primary"
        disabled={!canSave}
        onClick={() => {
          downloadSummary(data, {
            action: currentAction,
            suggestions: selected,
            message: includeMessage ? draft : undefined,
          })
          setSaved(true)
        }}
      >
        <Download />
        चुने हुए कदम सहित सारांश डाउनलोड करें
      </button>
      {saved && (
        <p role="status">
          फ़ाइल डाउनलोड के लिए तैयार है · haq-wage-summary.txt
        </p>
      )}
    </details>
  )
}

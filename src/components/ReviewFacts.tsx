import { Pencil } from 'lucide-react'
import type { FieldKey } from '../core/case'
import { rows, type Session } from '../core/session'
import { PayDifference } from './PayDifference'

const sourceQuestions = {
  voice: 'मैंने क्या कहा था?',
  text: 'मैंने क्या लिखा था?',
  control: 'मैंने क्या चुना था?',
}
export function ReviewFacts({
  session,
  onEdit,
}: {
  session: Session
  onEdit: (key: FieldKey) => void
}) {
  return (
    <>
      <dl className="facts">
        {rows(session).map((row) => (
          <div
            key={row.key}
            className={session.changed?.key === row.key ? 'updated' : ''}
          >
            <dt>{row.label}</dt>
            <dd>
              {row.value}
              {row.support && (
                <details className="fact-source">
                  <summary
                    aria-label={
                      sourceQuestions[row.support.channel] + ' · ' + row.label
                    }
                  >
                    {sourceQuestions[row.support.channel]}
                  </summary>
                  <p>“{row.support.snippet}”</p>
                </details>
              )}
              <button
                className="edit"
                onClick={() => onEdit(row.key)}
                aria-label={row.label + ' बदलें'}
              >
                <Pencil size={15} />
                <span>बदलें</span>
              </button>
            </dd>
          </div>
        ))}
      </dl>
      <PayDifference data={session} />
    </>
  )
}

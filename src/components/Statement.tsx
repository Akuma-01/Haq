import { AudioLines, FileText, Check, CheckCheck } from 'lucide-react'
import { displayValue } from '../flows/unpaidWages/questions'
import { isShortPay, type CaseData, type FieldKey } from '../core/case'

export function Statement({
  data,
  sample = false,
}: {
  data: CaseData
  sample?: boolean
}) {
  const items: [FieldKey, string, string][] = isShortPay(data.facts)
    ? [
        ['payPeriod', 'भुगतान की अवधि', ''],
        ['expected', 'अपेक्षित रकम', ''],
        ['received', 'मिली रकम', ''],
      ]
    : [
        ['state', 'काम की जगह', 'दिल्ली'],
        ['period', 'रुकी हुई अवधि', 'तीन महीने'],
        ['amount', 'तय वेतन', '₹15,000 / महीना'],
      ]
  return (
    <aside
      className="statement"
      aria-label={sample ? 'सारांश का नमूना' : 'आपके बताए तथ्य'}
    >
      <div className="statement-head">
        <FileText size={19} />
        <span>{sample ? 'सारांश की झलक' : 'आपके बताए तथ्य'}</span>
      </div>
      <div className="paper-stage">
        <div className="paper-back" aria-hidden="true" />
        <div className="paper">
          <div className="paper-brand">
            <span>
              <AudioLines size={17} /> हक़
            </span>
            <small>{sample ? 'नमूना' : 'इस सत्र में'}</small>
          </div>
          <h3>वेतन का विवरण</h3>
          {items.map(([key, label, example]) => (
            <div className="paper-row" key={key}>
              <span>{label}</span>
              <strong>
                {sample
                  ? example
                  : data.facts[key].status === 'missing'
                    ? '—'
                    : displayValue(key, data.facts[key])}
              </strong>
            </div>
          ))}
          <div className="paper-end">
            <CheckCheck size={17} />
            {sample
              ? 'आपकी पुष्टि के बाद तैयार'
              : data.confirmedRevision === data.revision
                ? 'आपने पुष्टि की है'
                : 'आप अभी बदलाव कर सकते हैं'}
          </div>
        </div>
      </div>
      <div className="statement-note">
        <Check size={16} />
        {sample
          ? 'डाउनलोड से पहले हर बात जाँच सकेंगे।'
          : 'हर जवाब के साथ विवरण अपडेट होता है।'}
      </div>
    </aside>
  )
}

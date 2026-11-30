import { isShortPay, type CaseData } from '../core/case'
import { comparison } from '../flows/shortPay/outcome'

export function PayDifference({ data }: { data: CaseData }) {
  if (!isShortPay(data.facts)) return null
  const { expected, received, difference } = comparison(data)
  if (!difference) return null
  return (
    <details className="pay-difference">
      <summary>
        हाथ में मिलने वाली रकम से फ़र्क · <strong>{difference}</strong>{' '}
        <span>हिसाब देखें</span>
      </summary>
      <dl>
        <div>
          <dt>आम तौर पर हाथ में</dt>
          <dd>{expected}</dd>
        </div>
        <div>
          <dt>इस बार मिले</dt>
          <dd>{received}</dd>
        </div>
      </dl>
      <p>
        {expected} − {received} = <strong>{difference}</strong>
      </p>
    </details>
  )
}

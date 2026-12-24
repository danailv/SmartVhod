import type { AppState, Payment } from '../types/entities'
import { escapeHtml, htmlTable, printDocument } from './export'
import { PAYMENT_METHOD } from './labels'
import { formatCurrency, formatDate, formatPeriod, sum } from './utils'

/** What a payment covered, as text and amount */
export function paymentLines(state: AppState, payment: Payment): { label: string; amount: number }[] {
  const lines = payment.allocations.map(({ assessmentItemId, amount }) => {
    const item = state.assessmentItems.find((i) => i.id === assessmentItemId)
    const assessment = state.assessments.find((a) => a.id === item?.assessmentId)
    const fee = state.feeTypes.find((f) => f.id === assessment?.feeTypeId)
    return { label: assessment && fee ? `${fee.name}, ${formatPeriod(assessment.period)}` : 'Задължение', amount }
  })
  const credit = payment.amount - sum(payment.allocations, (a) => a.amount)
  if (credit > 0) lines.push({ label: 'Авансово плащане', amount: credit })
  return lines
}

export function printReceipt(state: AppState, payment: Payment) {
  const apartment = state.apartments.find((a) => a.id === payment.apartmentId)
  const building = state.buildings.find((b) => b.id === payment.buildingId)
  const lines = paymentLines(state, payment)
  printDocument(`Разписка ${payment.number}`, `
    ${payment.status === 'storno' ? `<p><strong>СТОРНИРАНА: ${escapeHtml(payment.stornoReason ?? '')}</strong></p>` : ''}
    <p>${escapeHtml(building ? `${building.name}, ${building.address}, ${building.city}` : '')}<br>
    Апартамент: ${escapeHtml(apartment?.number ?? '')}<br>Платец: ${escapeHtml(payment.payerName)}<br>
    Дата: ${formatDate(payment.paymentDate)}<br>Начин на плащане: ${PAYMENT_METHOD[payment.paymentMethod]}</p>
    ${htmlTable(['Основание', 'Сума'], [...lines.map((l) => [l.label, formatCurrency(l.amount)]), ['Общо', formatCurrency(payment.amount)]])}
    <div class="signatures"><div>Платил</div><div>Приел: ${escapeHtml(payment.receivedBy)}</div></div>`)
}

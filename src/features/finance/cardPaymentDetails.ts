import type { Ledger, projectedCardPayments } from './ledger'
import { scheduledCardPurchaseOccurrences } from './scheduledCardPurchases'
import type { ScheduledMovement } from './scheduledMovements'

type Payment = {
  id: string
  cycleId: string
  cardId?: string
  description: string
  date: string
  amountCents: number
  projected: boolean
}

export type AppliedCardCharge = {
  id: string
  description: string
  amountCents: number
}

type PendingCharge = AppliedCardCharge & {
  date: string
  remainingCents: number
  projected?: boolean
}

function applyPayment(payment: Payment, charges: PendingCharge[]): AppliedCardCharge[] {
  // The ledger records payments against the cycle. This allocation is for display.
  const available = charges
    .filter(
      (charge) =>
        charge.remainingCents > 0 &&
        charge.date <= payment.date &&
        (payment.projected || !charge.projected),
    )
    .sort(
      (left, right) =>
        right.remainingCents - left.remainingCents ||
        left.date.localeCompare(right.date) ||
        left.id.localeCompare(right.id),
    )

  const applied: AppliedCardCharge[] = []
  let remaining = payment.amountCents
  let smallestUnpaid: PendingCharge | undefined

  for (const charge of available) {
    if (remaining === 0) break
    if (charge.remainingCents > remaining) {
      if (!smallestUnpaid || charge.remainingCents < smallestUnpaid.remainingCents) {
        smallestUnpaid = charge
      }
      continue
    }
    remaining -= charge.remainingCents
    applied.push({
      id: charge.id,
      description:
        charge.remainingCents < charge.amountCents
          ? `${charge.description} · restante`
          : charge.description,
      amountCents: charge.remainingCents,
    })
    charge.remainingCents = 0
  }
  if (remaining > 0 && smallestUnpaid) {
    smallestUnpaid.remainingCents -= remaining
    applied.push({
      id: smallestUnpaid.id,
      description: `Abono a ${smallestUnpaid.description}`,
      amountCents: remaining,
    })
  }
  return applied
}

export function cardPaymentDetailsForDay(
  ledger: Ledger,
  movements: readonly ScheduledMovement[],
  cardPayments: Readonly<ReturnType<typeof projectedCardPayments>>,
  completedOccurrences: ReadonlySet<string>,
  date: string,
  today: string,
) {
  const payments: Payment[] = ledger.cardActivity
    .filter((activity) => activity.type === 'payment' && activity.effectiveDate <= date)
    .map((activity) => ({
      ...activity,
      date: activity.effectiveDate,
      projected: false,
    }))
  for (const payment of cardPayments) {
    if (payment.date <= today || payment.date > date || payment.amountCents <= 0) continue
    payments.push({
      ...payment,
      id: `projected:${payment.cycleId}:${payment.date}`,
      description: '',
      projected: true,
    })
  }

  const chargesByCycle = new Map<string, PendingCharge[]>()
  for (const payment of payments) {
    if (payment.date === date) chargesByCycle.set(payment.cycleId, [])
  }
  if (chargesByCycle.size === 0) return []

  for (const purchase of ledger.cardActivity) {
    if (purchase.type !== 'purchase' || purchase.effectiveDate > date) continue
    const description = purchase.description.trim() || 'Compra con tarjeta'
    if (purchase.installments) {
      purchase.installments.forEach((part, index, installments) => {
        chargesByCycle.get(part.cycleId)?.push({
          id: purchase.id,
          date: purchase.effectiveDate,
          description: `${description} · MSI ${index + 1} de ${installments.length}`,
          amountCents: part.amountCents,
          remainingCents: part.amountCents,
        })
      })
    } else {
      chargesByCycle.get(purchase.cycleId)?.push({
        id: purchase.id,
        date: purchase.effectiveDate,
        description,
        amountCents: purchase.amountCents,
        remainingCents: purchase.amountCents,
      })
    }
  }
  if (date > today) {
    for (const charge of scheduledCardPurchaseOccurrences(
      ledger,
      movements,
      date,
      completedOccurrences,
    )) {
      const { movement } = charge
      chargesByCycle.get(charge.cycleId)?.push({
        id: `scheduled:${movement.id}:${charge.date}`,
        date: charge.date,
        description: movement.description.trim() || 'Compra programada',
        amountCents: movement.amountCents,
        remainingCents: movement.amountCents,
        projected: true,
      })
    }
  }

  const details: (Payment & {
    charges: AppliedCardCharge[]
  })[] = []
  // Replay earlier payments against the same pending charges before displaying this date.
  for (const payment of payments.sort((left, right) => left.date.localeCompare(right.date))) {
    const pending = chargesByCycle.get(payment.cycleId)
    if (!pending) continue
    const charges = applyPayment(payment, pending)
    if (payment.date === date)
      details.push({
        ...payment,
        charges,
      })
  }
  return details
}

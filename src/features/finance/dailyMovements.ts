import { cardPaymentDetailsForDay, type AppliedCardCharge } from './cardPaymentDetails'
import type { Ledger, projectedCardPayments } from './ledger'
import { occurrenceDatesThrough, type ScheduledMovement } from './scheduledMovements'

export type DailyMovement = {
  id: string
  description: string
  amountCents: number
  charges?: AppliedCardCharge[]
}

export function dailyMovements({
  ledger,
  movements,
  cardPayments,
  completedOccurrences,
  date,
  today,
}: {
  ledger: Ledger
  movements: readonly ScheduledMovement[]
  cardPayments: ReturnType<typeof projectedCardPayments>
  completedOccurrences: ReadonlySet<string>
  date: string
  today: string
}): DailyMovement[] {
  const projected = date > today
  const directMovements = projected
    ? movements.filter(
        (movement) =>
          (movement.type === 'income' || (movement.type === 'expense' && !movement.cardId)) &&
          !completedOccurrences.has(`${movement.id}:${date}`) &&
          occurrenceDatesThrough(movement, date).includes(date),
      )
    : ledger.completedMovements.filter(
        (movement) => movement.effectiveDate === date && movement.type !== 'transfer',
      )

  const rows: DailyMovement[] = directMovements.map((movement) => ({
    id: movement.id,
    description: movement.description.trim() || 'Movimiento sin descripción',
    amountCents: movement.type === 'income' ? movement.amountCents : -movement.amountCents,
  }))
  for (const payment of cardPaymentDetailsForDay(
    ledger,
    movements,
    cardPayments,
    completedOccurrences,
    date,
    today,
  )) {
    const cardId =
      payment.cardId ?? ledger.cycles.find((cycle) => cycle.id === payment.cycleId)?.cardId
    const card = ledger.cards.find((item) => item.id === cardId)
    rows.push({
      id: payment.id,
      description: payment.description.trim() || (card ? `Pago ${card.name}` : 'Pago de tarjeta'),
      amountCents: -payment.amountCents,
      charges: payment.charges,
    })
  }
  return rows.sort((left, right) => Number(right.amountCents > 0) - Number(left.amountCents > 0))
}

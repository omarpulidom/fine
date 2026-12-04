import type { BillingCycle, Ledger } from './ledger'
import { occurrenceDatesThrough, type ScheduledMovement } from './scheduledMovements'

export function cycleForCardPurchase(
  ledger: Ledger,
  cardId: string,
  purchaseDate: string,
): BillingCycle | undefined {
  return ledger.cycles
    .filter(
      (cycle) =>
        cycle.cardId === cardId && cycle.cutoffDate >= purchaseDate && cycle.dueDate > purchaseDate,
    )
    .sort((left, right) => left.cutoffDate.localeCompare(right.cutoffDate))[0]
}

export function* scheduledCardPurchaseOccurrences(
  ledger: Ledger,
  movements: readonly ScheduledMovement[],
  lastDate: string,
  completedOccurrences: ReadonlySet<string>,
) {
  for (const movement of movements) {
    if (!movement.cardId || movement.type !== 'expense') continue
    for (const date of occurrenceDatesThrough(movement, lastDate)) {
      if (completedOccurrences.has(`${movement.id}:${date}`)) continue
      const cycle = cycleForCardPurchase(ledger, movement.cardId, date)
      if (!cycle) continue
      yield {
        cycleId: cycle.id,
        date,
        movement,
      }
    }
  }
}

export function scheduledCardChargesByCycle(
  ledger: Ledger,
  movements: readonly ScheduledMovement[],
  lastDate: string,
  completedOccurrences: ReadonlySet<string>,
): Map<string, number> {
  const charges = new Map<string, number>()
  for (const { cycleId, movement } of scheduledCardPurchaseOccurrences(
    ledger,
    movements,
    lastDate,
    completedOccurrences,
  )) {
    charges.set(cycleId, (charges.get(cycleId) ?? 0) + movement.amountCents)
  }
  return charges
}

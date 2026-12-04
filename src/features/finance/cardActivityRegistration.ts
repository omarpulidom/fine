import { isDateKey } from './dates'
import { allocateInstallments } from './installments'
import {
  addCardActivity,
  type CardActivity,
  getLedger,
  type Ledger,
  newCardActivityId,
  statementAmountCents,
} from './ledger'
import { formatMoney, parseAmount } from './money'

export type MovementDraft = {
  amount: string
  date: string
  description: string
}

export function cardPaymentCycles(ledger: Ledger, cardId: string, todayKey: string) {
  return ledger.cycles
    .filter(
      (cycle) =>
        cycle.cardId === cardId && statementAmountCents(ledger, cycle.id) > cycle.paidAmountCents,
    )
    .sort((left, right) => {
      const leftUpcoming = left.dueDate >= todayKey
      const rightUpcoming = right.dueDate >= todayKey
      if (leftUpcoming !== rightUpcoming) return leftUpcoming ? -1 : 1
      return leftUpcoming
        ? left.dueDate.localeCompare(right.dueDate)
        : right.dueDate.localeCompare(left.dueDate)
    })
}

export function registerCardActivity({
  draft,
  type,
  cardId,
  cycleId,
  sourceAccountId,
  installmentMonths,
  todayKey,
}: {
  draft: MovementDraft
  type: CardActivity['type']
  cardId: string
  cycleId: string
  sourceAccountId: string
  installmentMonths?: number
  todayKey: string
}): Ledger {
  const ledger = getLedger()
  const card = ledger.cards.find((item) => item.id === cardId)
  if (!card) throw new Error('Selecciona una tarjeta.')
  const cycle = ledger.cycles.find((item) => item.id === cycleId && item.cardId === card.id)
  if (!cycle)
    throw new Error(
      type === 'purchase'
        ? 'Selecciona un corte para la compra.'
        : 'Selecciona un corte con saldo pendiente.',
    )
  if (!isDateKey(draft.date) || draft.date > todayKey || draft.date < card.createdDate) {
    throw new Error('Elige una fecha entre el alta de la tarjeta y hoy.')
  }
  const amountCents = parseAmount(draft.amount)
  if (amountCents === null || amountCents <= 0)
    throw new Error('Ingresa un importe mayor que cero.')

  if (type === 'payment') {
    if (!ledger.accounts.some((account) => account.id === sourceAccountId)) {
      throw new Error('Selecciona la cuenta desde la que pagaste.')
    }
    const pending = Math.min(
      card.currentDebtCents,
      statementAmountCents(ledger, cycle.id) - cycle.paidAmountCents,
    )
    if (pending <= 0) throw new Error('Este corte ya no tiene saldo pendiente.')
    if (amountCents > pending) {
      throw new Error(
        `El saldo pendiente de este corte es ${formatMoney(pending)}. Ajusta el importe.`,
      )
    }
  }

  return addCardActivity(
    {
      id: newCardActivityId(),
      type,
      cardId: card.id,
      cycleId: cycle.id,
      sourceAccountId: type === 'payment' ? sourceAccountId : undefined,
      amountCents,
      effectiveDate: draft.date,
      description: draft.description.trim(),
      installments:
        type === 'purchase' && installmentMonths !== undefined
          ? allocateInstallments(ledger.cycles, card.id, cycle.id, installmentMonths, amountCents)
          : undefined,
    },
    todayKey,
  )
}

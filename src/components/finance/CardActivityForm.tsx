import { BottomSheetTextInput } from '@gorhom/bottom-sheet'
import { type ReactNode, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import {
  MovementAmount,
  MovementChoice,
  MovementConcept,
  MovementFormActions,
  movementFormStyles,
} from '@/components/finance/MovementFormFields'
import { DateField } from '@/components/ui/DateField'
import {
  cardPaymentCycles,
  type MovementDraft,
  registerCardActivity,
} from '@/features/finance/cardActivityRegistration'
import { formatShortDateKey } from '@/features/finance/dates'
import { type CardActivity, type Ledger, statementAmountCents } from '@/features/finance/ledger'
import { cycleForCardPurchase } from '@/features/finance/scheduledCardPurchases'

type ExpandedField = 'account' | 'cycle' | 'modality'
const modalities = [
  {
    id: 'single',
    label: 'Una exhibición',
  },
  {
    id: 'installments',
    label: 'Meses sin intereses',
  },
] as const

export function CardActivityForm({
  ledger,
  todayKey,
  type,
  cardId,
  instrumentPicker,
  draft,
  onDraftChange,
  onSave,
  onCancel,
  saveLabel,
}: {
  ledger: Ledger
  todayKey: string
  type: CardActivity['type']
  cardId: string
  instrumentPicker?: ReactNode
  draft: MovementDraft
  onDraftChange: (draft: MovementDraft) => void
  onSave: (ledger: Ledger) => void
  onCancel: () => void
  saveLabel?: string
}) {
  const [selectedAccountId, setSelectedAccountId] = useState('')
  const [selectedCycleId, setSelectedCycleId] = useState('')
  const [expandedField, setExpandedField] = useState<ExpandedField | null>(null)
  const [modality, setModality] = useState<(typeof modalities)[number]['id']>('single')
  const [months, setMonths] = useState('3')
  const [error, setError] = useState('')
  const saved = useRef(false)
  const purchase = type === 'purchase'
  const card = ledger.cards.find((item) => item.id === cardId)
  const cardCycles = purchase
    ? ledger.cycles
        .filter((cycle) => cycle.cardId === cardId)
        .sort((left, right) => left.cutoffDate.localeCompare(right.cutoffDate))
    : cardPaymentCycles(ledger, cardId, todayKey)
  const suggestedCycle = purchase ? cycleForCardPurchase(ledger, cardId, draft.date) : cardCycles[0]
  const cycle = cardCycles.find((item) => item.id === selectedCycleId) ?? suggestedCycle
  const account =
    ledger.accounts.find((item) => item.id === selectedAccountId) ??
    ledger.accounts.find((item) => item.id === card?.paymentSourceAccountId) ??
    ledger.accounts[0]
  const pendingCents =
    !purchase && card && cycle
      ? Math.min(
          card.currentDebtCents,
          statementAmountCents(ledger, cycle.id) - cycle.paidAmountCents,
        )
      : undefined
  const unavailable = !card
    ? 'Esta tarjeta ya no está disponible.'
    : !purchase && !account
      ? 'Agrega una cuenta para registrar el pago.'
      : card && cardCycles.length === 0
        ? purchase
          ? 'Esta tarjeta necesita un corte para registrar la compra.'
          : 'Esta tarjeta no tiene cortes con saldo pendiente.'
        : ''

  function changeDraft(next: Partial<MovementDraft>) {
    setError('')
    onDraftChange({
      ...draft,
      ...next,
    })
  }

  function toggle(field: ExpandedField) {
    setExpandedField((current) => (current === field ? null : field))
  }

  function closeChoice() {
    setExpandedField(null)
    setError('')
  }

  function save() {
    if (saved.current) return
    try {
      const next = registerCardActivity({
        draft,
        type,
        cardId,
        cycleId: cycle?.id ?? '',
        sourceAccountId: account?.id ?? '',
        installmentMonths: modality === 'installments' ? Number(months) : undefined,
        todayKey,
      })
      saved.current = true
      onSave(next)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar.')
    }
  }

  return (
    <>
      {!instrumentPicker && card && <Text style={styles.cardName}>{card.name}</Text>}
      <MovementAmount
        value={draft.amount}
        pendingCents={pendingCents}
        onChange={(amount) =>
          changeDraft({
            amount,
          })
        }
      />
      <View style={movementFormStyles.group}>
        {instrumentPicker && (
          <>
            {instrumentPicker}
            <View style={movementFormStyles.divider} />
          </>
        )}
        {!purchase && (
          <>
            <MovementChoice
              label='Pagar desde'
              value={account?.id ?? ''}
              expanded={expandedField === 'account'}
              onToggle={() => toggle('account')}
              options={ledger.accounts.map((item) => ({
                id: item.id,
                label: item.name,
              }))}
              onChange={(id) => {
                setSelectedAccountId(id)
                closeChoice()
              }}
            />
            <View style={movementFormStyles.divider} />
          </>
        )}
        <DateField
          inline
          label='Fecha'
          value={draft.date}
          minimumDate={card?.createdDate}
          maximumDate={todayKey}
          onChange={(date) => {
            if (purchase) setSelectedCycleId('')
            setExpandedField(null)
            changeDraft({
              date,
            })
          }}
        />
        <View style={movementFormStyles.divider} />
        <MovementChoice
          label={purchase && !selectedCycleId && cycle ? 'Corte sugerido' : 'Corte'}
          value={cycle?.id ?? ''}
          expanded={expandedField === 'cycle'}
          onToggle={() => toggle('cycle')}
          placeholder={cardCycles.length > 0 ? 'Seleccionar' : 'Sin cortes disponibles'}
          options={cardCycles.map((item) => ({
            id: item.id,
            label: formatShortDateKey(item.cutoffDate),
          }))}
          onChange={(id) => {
            setSelectedCycleId(id)
            closeChoice()
          }}
        />
        {purchase && (
          <>
            <View style={movementFormStyles.divider} />
            <MovementChoice
              label='Modalidad'
              value={modality}
              options={modalities}
              expanded={expandedField === 'modality'}
              onToggle={() => toggle('modality')}
              onChange={(value) => {
                setModality(value)
                closeChoice()
              }}
            />
          </>
        )}
        {purchase && modality === 'installments' && (
          <>
            <View style={movementFormStyles.divider} />
            <View style={styles.months}>
              <Text style={styles.monthsLabel}>Mensualidades (2–36)</Text>
              <BottomSheetTextInput
                accessibilityLabel='Número de mensualidades'
                value={months}
                onChangeText={(value) => {
                  setMonths(value.replace(/\D/g, ''))
                  setError('')
                }}
                maxLength={2}
                keyboardType='number-pad'
                style={styles.monthsInput}
              />
            </View>
          </>
        )}
        <View style={movementFormStyles.divider} />
        <MovementConcept
          value={draft.description}
          onChange={(description) =>
            changeDraft({
              description,
            })
          }
        />
      </View>
      {!!(error || unavailable) && (
        <Text accessibilityLiveRegion='polite' style={styles.error}>
          {error || unavailable}
        </Text>
      )}
      <MovementFormActions
        onCancel={onCancel}
        onSave={save}
        disabled={!!unavailable}
        saveLabel={saveLabel ?? (purchase ? 'Guardar compra' : 'Guardar pago')}
      />
    </>
  )
}

const styles = StyleSheet.create({
  cardName: {
    marginTop: 5,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#747474',
  },
  months: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monthsLabel: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#101010',
  },
  monthsInput: {
    minWidth: 40,
    textAlign: 'right',
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#101010',
  },
  error: {
    marginTop: 12,
    color: '#c84242',
    fontFamily: 'Inter_400Regular',
  },
})

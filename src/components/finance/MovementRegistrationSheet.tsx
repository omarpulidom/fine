import { useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { CardActivityForm } from '@/components/finance/CardActivityForm'
import {
  MovementAmount,
  MovementChoice,
  MovementConcept,
  MovementFormActions,
  type MovementChoiceOption,
  movementFormStyles,
} from '@/components/finance/MovementFormFields'
import { AppBottomSheet } from '@/components/ui/AppBottomSheet'
import { DateField } from '@/components/ui/DateField'
import type { MovementDraft } from '@/features/finance/cardActivityRegistration'
import { isDateKey } from '@/features/finance/dates'
import {
  type CardActivity,
  type CompletedMovement,
  type Ledger,
  newMovementId,
  upsertCompletedMovement,
} from '@/features/finance/ledger'
import { formatMoneyInput, parseAmount } from '@/features/finance/money'

type InstrumentChoice = MovementChoiceOption & {
  instrumentId: string
} & (
    | {
        kind: 'account'
      }
    | {
        kind: CardActivity['type']
      }
  )

type Props = {
  ledger: Ledger
  todayKey: string
  movement?: CompletedMovement | null
  onClose: () => void
  onSave: (ledger: Ledger, cardActivityType?: CardActivity['type']) => void
  onAddInstrument: () => void
}

export function MovementRegistrationSheet(props: Props) {
  return (
    <AppBottomSheet visible={props.movement !== undefined} onClose={props.onClose}>
      {props.movement !== undefined && (
        <MovementRegistrationForm key={props.movement?.id ?? 'new'} {...props} />
      )}
    </AppBottomSheet>
  )
}

function MovementRegistrationForm({
  ledger,
  todayKey,
  movement,
  onClose,
  onSave,
  onAddInstrument,
}: Props) {
  const [type, setType] = useState<CompletedMovement['type']>(movement?.type ?? 'expense')
  const [instrumentId, setInstrumentId] = useState('')
  const [destinationId, setDestinationId] = useState(movement?.counterpartyAccountId ?? '')
  const [expanded, setExpanded] = useState<'instrument' | 'destination' | null>(null)
  const [draft, setDraft] = useState<MovementDraft>(() => ({
    amount: movement ? formatMoneyInput((movement.amountCents / 100).toFixed(2)) : '',
    date: movement?.effectiveDate ?? todayKey,
    description: movement?.description ?? '',
  }))
  const [error, setError] = useState('')
  const saved = useRef(false)
  const movementTypes: CompletedMovement['type'][] =
    movement?.type === 'transfer'
      ? [
          'expense',
          'income',
          'transfer',
        ]
      : [
          'expense',
          'income',
        ]
  const accounts = ledger.accounts.map((account) => ({
    id: account.id,
    label: account.name,
  }))
  const instruments: InstrumentChoice[] = accounts.map((account) => ({
    id: `account:${account.id}`,
    label: account.label,
    instrumentId: account.id,
    kind: 'account',
  }))
  if (!movement && type === 'expense') {
    for (const card of ledger.cards) {
      instruments.push(
        {
          id: `purchase:${card.id}`,
          label: card.name,
          tags: [
            'TDC',
          ],
          instrumentId: card.id,
          kind: 'purchase',
        },
        {
          id: `payment:${card.id}`,
          label: card.name,
          tags: [
            'TDC',
            'Pago',
          ],
          instrumentId: card.id,
          kind: 'payment',
        },
      )
    }
  }
  const selection =
    instruments.find((item) => item.id === instrumentId) ??
    instruments.find((item) => item.id === `account:${movement?.accountId}`) ??
    instruments[0]
  const cardActivity = selection && selection.kind !== 'account' ? selection : undefined

  function changeDraft(next: Partial<MovementDraft>) {
    setError('')
    setDraft((current) => ({
      ...current,
      ...next,
    }))
  }

  function saveAccountMovement() {
    if (saved.current) return
    const accountId = selection?.kind === 'account' ? selection.instrumentId : ''
    const amountCents = parseAmount(draft.amount)
    if (
      !accountId ||
      (type === 'transfer' &&
        (destinationId === accountId ||
          !accounts.some((account) => account.id === destinationId))) ||
      amountCents === null ||
      amountCents <= 0 ||
      !isDateKey(draft.date) ||
      draft.date > todayKey
    ) {
      setError('Selecciona cuenta, importe mayor que cero y fecha de hoy o anterior.')
      return
    }
    if (
      movement?.sourceScheduledId &&
      (type !== movement.type || amountCents !== movement.amountCents)
    ) {
      setError(
        'Para corregir el importe o tipo, elimina este registro y edita el movimiento programado.',
      )
      return
    }
    try {
      const next = upsertCompletedMovement(
        {
          id: movement?.id ?? newMovementId(),
          type,
          accountId,
          counterpartyAccountId: type === 'transfer' ? destinationId : undefined,
          amountCents,
          effectiveDate: draft.date,
          description: draft.description.trim(),
          sourceScheduledId: movement?.sourceScheduledId,
          sourceOccurrenceDate: movement?.sourceOccurrenceDate,
        },
        todayKey,
      )
      saved.current = true
      onSave(next)
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar.')
    }
  }

  const instrumentPicker = (
    <MovementChoice
      label='Cuenta'
      options={instruments}
      value={selection?.id ?? ''}
      expanded={expanded === 'instrument'}
      onToggle={() => setExpanded((current) => (current === 'instrument' ? null : 'instrument'))}
      onChange={(id) => {
        setInstrumentId(id)
        setExpanded(null)
        setError('')
      }}
    />
  )

  return (
    <View>
      <Text accessibilityRole='header' style={styles.heading}>
        {movement ? 'Editar movimiento' : 'Registrar movimiento'}
      </Text>
      {accounts.length === 0 && ledger.cards.length === 0 ? (
        <>
          <Text style={styles.message}>
            Agrega una cuenta o tarjeta para registrar movimientos.
          </Text>
          <MovementFormActions
            onCancel={onClose}
            onSave={onAddInstrument}
            saveLabel='Agregar cuenta o tarjeta'
          />
        </>
      ) : (
        <>
          <View style={styles.segment}>
            {movementTypes.map((value) => (
              <Pressable
                key={value}
                accessibilityRole='button'
                accessibilityState={{
                  selected: type === value,
                }}
                onPress={() => {
                  setType(value)
                  setExpanded(null)
                  setError('')
                }}
                style={[
                  styles.segmentOption,
                  type === value && styles.selected,
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    type === value && styles.selectedLabel,
                  ]}
                >
                  {value === 'expense' ? 'Gasto' : value === 'income' ? 'Ingreso' : 'Transferir'}
                </Text>
              </Pressable>
            ))}
          </View>
          {cardActivity ? (
            <CardActivityForm
              key={cardActivity.id}
              ledger={ledger}
              todayKey={todayKey}
              type={cardActivity.kind}
              cardId={cardActivity.instrumentId}
              instrumentPicker={instrumentPicker}
              saveLabel='Guardar'
              draft={draft}
              onDraftChange={setDraft}
              onCancel={onClose}
              onSave={(next) => {
                onSave(next, cardActivity.kind)
                onClose()
              }}
            />
          ) : (
            <>
              <MovementAmount
                value={draft.amount}
                onChange={(amount) =>
                  changeDraft({
                    amount,
                  })
                }
              />
              <View style={movementFormStyles.group}>
                {instrumentPicker}
                <View style={movementFormStyles.divider} />
                {type === 'transfer' && (
                  <>
                    <MovementChoice
                      label='Cuenta de destino'
                      value={destinationId}
                      options={accounts.filter((account) => account.id !== selection?.instrumentId)}
                      expanded={expanded === 'destination'}
                      onToggle={() =>
                        setExpanded((current) => (current === 'destination' ? null : 'destination'))
                      }
                      onChange={(id) => {
                        setDestinationId(id)
                        setExpanded(null)
                        setError('')
                      }}
                    />
                    <View style={movementFormStyles.divider} />
                  </>
                )}
                <DateField
                  inline
                  label='Fecha'
                  value={draft.date}
                  maximumDate={todayKey}
                  onChange={(date) =>
                    changeDraft({
                      date,
                    })
                  }
                />
                <View style={movementFormStyles.divider} />
                <MovementConcept
                  value={draft.description}
                  maxLength={80}
                  onChange={(description) =>
                    changeDraft({
                      description,
                    })
                  }
                />
              </View>
              {!!error && (
                <Text accessibilityLiveRegion='polite' style={styles.error}>
                  {error}
                </Text>
              )}
              <MovementFormActions
                onCancel={onClose}
                onSave={saveAccountMovement}
                saveLabel='Guardar'
              />
            </>
          )}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  heading: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 21,
    color: '#101010',
  },
  segment: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    marginTop: 16,
    borderRadius: 12,
    backgroundColor: '#f3f3f3',
  },
  segmentOption: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#535353',
  },
  selected: {
    backgroundColor: '#101010',
  },
  selectedLabel: {
    color: '#fff',
  },
  message: {
    marginTop: 12,
    fontFamily: 'Inter_400Regular',
    color: '#747474',
  },
  error: {
    marginTop: 12,
    fontFamily: 'Inter_400Regular',
    color: '#c84242',
  },
})

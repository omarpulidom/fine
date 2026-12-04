import { ArrowLeftIcon, XIcon } from 'phosphor-react-native'
import { useFocusEffect } from '@react-navigation/native'
import { useRouter } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BackHandler,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Line, Path } from 'react-native-svg'
import { DateField } from '@/components/ui/DateField'
import { addDaysKey, formatShortDateKey, localDateKey } from '@/features/finance/dates'
import { allocateInstallments } from '@/features/finance/installments'
import {
  completedScheduledOccurrenceKeys,
  getLedger,
  projectedCardPayments,
  totalLiquidity,
} from '@/features/finance/ledger'
import { formatMoney, formatMoneyInput, parseAmount } from '@/features/finance/money'
import { projectLiquidity } from '@/features/finance/projection'
import { getScheduledMovements, getSkippedOccurrences } from '@/features/finance/scheduledMovements'
import { type PurchaseScenario, simulatePurchase } from '@/features/finance/simulation'

const ink = '#101010'
const muted = '#888'
const regular = 'Inter_400Regular'
const medium = 'Inter_500Medium'
const semibold = 'Inter_600SemiBold'

export default function SimulatorScreen() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const [ledger, setLedger] = useState(getLedger)
  const [movements, setMovements] = useState(getScheduledMovements)
  const [skippedOccurrences, setSkippedOccurrences] = useState(getSkippedOccurrences)
  const [todayKey, setTodayKey] = useState(localDateKey(new Date()))
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [scenarios, setScenarios] = useState<
    {
      id: string
      purchase: PurchaseScenario
    }[]
  >([])
  const [amount, setAmount] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(todayKey)
  const [method, setMethod] = useState<'cash' | 'card' | 'msi'>('cash')
  const [cardId, setCardId] = useState('')
  const [firstCycleId, setFirstCycleId] = useState('')
  const [months, setMonths] = useState('3')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState('')
  const [includePayments, setIncludePayments] = useState(false)
  const [horizonDays, setHorizonDays] = useState<90 | 180 | 365>(90)
  const [selectedDay, setSelectedDay] = useState(30)
  const [error, setError] = useState('')

  useFocusEffect(
    useCallback(() => {
      setLedger(getLedger())
      setMovements(getScheduledMovements())
      setSkippedOccurrences(getSkippedOccurrences())
      setTodayKey(localDateKey(new Date()))
    }, []),
  )
  useEffect(() => {
    if (!formOpen) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setFormOpen(false)
      return true
    })
    return () => subscription.remove()
  }, [
    formOpen,
  ])

  const completed = useMemo(
    () =>
      new Set([
        ...skippedOccurrences,
        ...completedScheduledOccurrenceKeys(ledger),
      ]),
    [
      ledger,
      skippedOccurrences,
    ],
  )
  const cardPayments = projectedCardPayments(ledger, movements, todayKey, horizonDays, completed)
  const baseline = projectLiquidity(
    totalLiquidity(ledger),
    todayKey,
    movements,
    horizonDays,
    cardPayments,
    completed,
  )
  const simulation = useMemo(() => {
    if (!scenarios.length) return null
    try {
      return scenarios.reduce(
        (combined, { purchase }, index) => {
          const result = simulatePurchase(combined.points, todayKey, ledger, purchase)
          return {
            points: result.points,
            debtIncreaseCents: combined.debtIncreaseCents + result.debtIncreaseCents,
            payments: [
              ...combined.payments,
              ...result.payments.map((payment) => ({
                ...payment,
                purchaseNumber: index + 1,
              })),
            ],
            cardPaymentDates:
              purchase.method === 'cash'
                ? combined.cardPaymentDates
                : [
                    ...combined.cardPaymentDates,
                    ...result.payments.map((payment) => payment.date),
                  ],
          }
        },
        {
          points: baseline,
          debtIncreaseCents: 0,
          payments: [] as {
            date: string
            amountCents: number
            purchaseNumber: number
          }[],
          cardPaymentDates: [] as string[],
        },
      )
    } catch {
      return null
    }
  }, [
    baseline,
    todayKey,
    ledger,
    scenarios,
  ])
  const cycles = ledger.cycles
    .filter((cycle) => cycle.cardId === cardId && cycle.cutoffDate >= purchaseDate)
    .sort((a, b) => a.cutoffDate.localeCompare(b.cutoffDate))
  const selectedCycleId = cycles.some((cycle) => cycle.id === firstCycleId)
    ? firstCycleId
    : (cycles[0]?.id ?? '')
  let previewPayments: {
    date: string
    amountCents: number
  }[] = []
  if (method === 'msi' && includePayments && cardId && selectedCycleId) {
    try {
      const cents = parseAmount(amount)
      if (cents) {
        previewPayments = allocateInstallments(
          ledger.cycles,
          cardId,
          selectedCycleId,
          Number(months),
          cents,
        ).map((part) => ({
          date: ledger.cycles.find((cycle) => cycle.id === part.cycleId)?.dueDate ?? '',
          amountCents: part.amountCents,
        }))
      }
    } catch {
      /* The form displays the validation error when applied. */
    }
  }

  function openNewPurchase() {
    setEditingId(null)
    setAmount('')
    setPurchaseDate(todayKey)
    setMethod('cash')
    setCardId(ledger.cards[0]?.id ?? '')
    setFirstCycleId('')
    setMonths('3')
    setPaymentAmount('')
    setPaymentDate('')
    setIncludePayments(false)
    setError('')
    setFormOpen(true)
  }

  function editPurchase(id: string, purchase: PurchaseScenario) {
    setEditingId(id)
    setAmount(formatMoney(purchase.amountCents).replace(/[^\d.,]/g, ''))
    setPurchaseDate(purchase.purchaseDate)
    setMethod(purchase.method)
    setCardId(purchase.method === 'cash' ? '' : purchase.cardId)
    setFirstCycleId(purchase.method === 'msi' ? purchase.firstCycleId : '')
    setMonths(purchase.method === 'msi' ? String(purchase.months) : '3')
    setPaymentAmount(
      purchase.method === 'card' && purchase.payments[0]
        ? formatMoney(purchase.payments[0].amountCents).replace(/[^\d.,]/g, '')
        : '',
    )
    setPaymentDate(purchase.method === 'card' ? (purchase.payments[0]?.date ?? '') : '')
    setIncludePayments(purchase.method === 'msi' ? purchase.includePayments : false)
    setError('')
    setFormOpen(true)
  }

  function apply() {
    try {
      const amountCents = parseAmount(amount)
      if (!amountCents || amountCents <= 0) throw new Error('Ingresa un importe mayor que cero')
      if (purchaseDate > addDaysKey(todayKey, horizonDays)) {
        throw new Error(`Elige una fecha dentro de los próximos ${horizonDays} días`)
      }
      let next: PurchaseScenario
      if (method === 'cash')
        next = {
          method,
          amountCents,
          purchaseDate,
        }
      else if (method === 'card') {
        const cents = paymentAmount.trim() ? parseAmount(paymentAmount) : null
        if (paymentAmount.trim() && (!cents || !paymentDate)) {
          throw new Error('Revisa el importe y la fecha del pago hipotético')
        }
        next = {
          method,
          amountCents,
          purchaseDate,
          cardId,
          payments: cents
            ? [
                {
                  date: paymentDate,
                  amountCents: cents,
                },
              ]
            : [],
        }
      } else
        next = {
          method,
          amountCents,
          purchaseDate,
          cardId,
          firstCycleId: selectedCycleId,
          months: Number(months),
          includePayments,
        }
      simulatePurchase(baseline, todayKey, ledger, next)
      setScenarios((current) =>
        editingId
          ? current.map((item) =>
              item.id === editingId
                ? {
                    ...item,
                    purchase: next,
                  }
                : item,
            )
          : [
              ...current,
              {
                id: `${Date.now()}-${Math.random()}`,
                purchase: next,
              },
            ],
      )
      setFormOpen(false)
      setSelectedDay(30)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo simular la compra')
    }
  }

  const chartWidth = width - 48
  const chartHeight = 220
  const all = [
    ...baseline,
    ...(simulation?.points ?? []),
  ].map((point) => point.balanceCents)
  const min = Math.min(...all)
  const max = Math.max(...all)
  const y = (value: number) =>
    max === min ? chartHeight / 2 : 20 + ((max - value) / (max - min)) * (chartHeight - 44)
  const path = (points: typeof baseline) =>
    points
      .map(
        (point, index) =>
          `${index ? 'L' : 'M'} ${12 + (index / horizonDays) * (chartWidth - 24)} ${y(point.balanceCents)}`,
      )
      .join(' ')
  const baseValue = baseline[selectedDay]?.balanceCents ?? 0
  const scenarioValue = simulation?.points[selectedDay]?.balanceCents ?? baseValue
  const cardPaymentDates = [
    ...new Set([
      ...cardPayments.filter((payment) => payment.amountCents > 0).map((payment) => payment.date),
      ...(simulation?.cardPaymentDates ?? []),
    ]),
  ]
  const cardPaymentDayIndices = cardPaymentDates
    .map((date) => baseline.findIndex((point) => point.date === date))
    .filter((index) => index > 0)
  const field = (
    label: string,
    value: string,
    change: (value: string) => void,
    placeholder: string,
    decimal = false,
  ) => (
    <View
      style={{
        marginTop: 18,
      }}
    >
      <Text
        style={{
          fontFamily: medium,
          fontSize: 13,
          color: muted,
        }}
      >
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={(value) => change(decimal ? formatMoneyInput(value) : value)}
        placeholder={placeholder}
        keyboardType={decimal ? 'decimal-pad' : 'default'}
        style={{
          borderBottomWidth: 1,
          borderBottomColor: '#ddd',
          paddingVertical: 10,
          fontFamily: regular,
          fontSize: 16,
          color: ink,
        }}
      />
    </View>
  )
  const choice = (label: string, selected: boolean, press: () => void, key?: string) => (
    <Pressable
      key={key}
      onPress={press}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 9,
        backgroundColor: selected ? ink : '#f1f1f1',
      }}
    >
      <Text
        style={{
          color: selected ? '#fff' : ink,
          fontFamily: medium,
          fontSize: 12,
        }}
      >
        {label}
      </Text>
    </Pressable>
  )

  if (formOpen)
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: '#f6f6f6',
        }}
      >
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps='handled'
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingBottom: 60,
          }}
        >
          <Pressable
            onPress={() => setFormOpen(false)}
            style={{
              marginTop: 16,
              marginBottom: 30,
            }}
            accessibilityRole='button'
            accessibilityLabel='Volver al simulador'
          >
            <ArrowLeftIcon size={22} color={ink} />
          </Pressable>

          <Text
            style={{
              fontFamily: semibold,
              fontSize: 29,
              color: ink,
            }}
          >
            {editingId ? 'Editar compra' : 'Nueva compra'}
          </Text>
          {field('Importe', amount, setAmount, '0.00', true)}
          <DateField
            label='Fecha de compra'
            value={purchaseDate}
            onChange={setPurchaseDate}
            minimumDate={todayKey}
            maximumDate={addDaysKey(todayKey, horizonDays)}
          />
          <Text
            style={{
              fontFamily: medium,
              color: muted,
              fontSize: 13,
              marginTop: 20,
            }}
          >
            Medio de pago
          </Text>
          <View
            style={{
              flexDirection: 'row',
              gap: 7,
              marginTop: 9,
            }}
          >
            {choice('Efectivo/débito', method === 'cash', () => setMethod('cash'))}
            {choice('Tarjeta', method === 'card', () => setMethod('card'))}
            {choice('MSI', method === 'msi', () => setMethod('msi'))}
          </View>
          {method !== 'cash' && (
            <>
              <Text
                style={{
                  fontFamily: medium,
                  color: muted,
                  fontSize: 13,
                  marginTop: 20,
                }}
              >
                Tarjeta
              </Text>
              <ScrollView
                horizontal
                contentContainerStyle={{
                  gap: 8,
                }}
                style={{
                  marginTop: 9,
                }}
              >
                {ledger.cards.map((card) =>
                  choice(
                    card.name,
                    card.id === cardId,
                    () => {
                      setCardId(card.id)
                      setFirstCycleId('')
                    },
                    card.id,
                  ),
                )}
              </ScrollView>
            </>
          )}
          {method === 'card' && (
            <>
              <Text
                style={{
                  fontFamily: regular,
                  color: muted,
                  fontSize: 12,
                  marginTop: 16,
                }}
              >
                El pago es opcional. Solo un pago con fecha e importe explícitos reduce la liquidez.
              </Text>
              {field('Pago hipotético (opcional)', paymentAmount, setPaymentAmount, '0.00', true)}
              <DateField
                label='Fecha del pago hipotético'
                value={paymentDate}
                onChange={setPaymentDate}
                minimumDate={purchaseDate}
                clearable
              />
            </>
          )}
          {method === 'msi' && (
            <>
              {field('Número de mensualidades (2–36)', months, setMonths, '3')}
              <Text
                style={{
                  fontFamily: medium,
                  color: muted,
                  fontSize: 13,
                  marginTop: 20,
                }}
              >
                Primer ciclo confirmado
              </Text>
              <ScrollView
                horizontal
                contentContainerStyle={{
                  gap: 8,
                }}
                style={{
                  marginTop: 9,
                }}
              >
                {cycles.map((cycle) =>
                  choice(
                    formatShortDateKey(cycle.cutoffDate),
                    cycle.id === selectedCycleId,
                    () => setFirstCycleId(cycle.id),
                    cycle.id,
                  ),
                )}
              </ScrollView>
              <Pressable
                onPress={() => setIncludePayments(!includePayments)}
                style={{
                  marginTop: 18,
                }}
              >
                <Text
                  style={{
                    fontFamily: medium,
                    color: ink,
                  }}
                >
                  {includePayments ? '●' : '○'} Simular pago de cada cuota en su fecha límite
                </Text>
              </Pressable>
              <Text
                style={{
                  fontFamily: regular,
                  color: muted,
                  fontSize: 12,
                  marginTop: 8,
                }}
              >
                Usa los importes y vencimientos de los ciclos confirmados. Revísalos en Tarjetas.
              </Text>
              {previewPayments.map((payment, index) => (
                <Text
                  key={`${payment.date}-${index}`}
                  style={{
                    fontFamily: regular,
                    color: muted,
                    fontSize: 12,
                    marginTop: 7,
                  }}
                >
                  {formatShortDateKey(payment.date)} · {formatMoney(payment.amountCents)}
                </Text>
              ))}
            </>
          )}
          {!!error && (
            <Text
              style={{
                fontFamily: regular,
                color: '#b83232',
                marginTop: 16,
              }}
            >
              {error}
            </Text>
          )}
          <Pressable
            onPress={apply}
            style={{
              backgroundColor: ink,
              borderRadius: 12,
              alignItems: 'center',
              padding: 16,
              marginTop: 24,
            }}
          >
            <Text
              style={{
                color: '#fff',
                fontFamily: medium,
              }}
            >
              {editingId ? 'Guardar cambios' : 'Añadir compra'}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    )

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: '#f6f6f6',
      }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingBottom: 60,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{
            marginTop: 16,
            marginBottom: 38,
          }}
        >
          <ArrowLeftIcon size={22} color={ink} />
        </Pressable>
        <Text
          style={{
            fontFamily: semibold,
            fontSize: 29,
            color: ink,
          }}
        >
          Simular compra
        </Text>
        <Text
          style={{
            fontFamily: regular,
            color: muted,
            marginTop: 8,
            lineHeight: 21,
          }}
        >
          Explora cómo cambiaría tu liquidez. Este escenario no se guarda.
        </Text>
        <Pressable
          onPress={openNewPurchase}
          style={{
            marginTop: 26,
            backgroundColor: ink,
            borderRadius: 12,
            padding: 17,
            alignItems: 'center',
          }}
        >
          <Text
            style={{
              color: '#fff',
              fontFamily: medium,
            }}
          >
            Añadir compra
          </Text>
        </Pressable>
        {scenarios.map(({ id, purchase }, index) => (
          <View
            key={id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginTop: 12,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: '#e7e7e7',
            }}
          >
            <Pressable
              onPress={() => editPurchase(id, purchase)}
              style={{
                flex: 1,
              }}
              accessibilityRole='button'
            >
              <Text
                style={{
                  fontFamily: medium,
                  color: ink,
                  fontSize: 15,
                }}
              >
                Compra {index + 1} ·{' '}
                {purchase.method === 'cash'
                  ? 'Efectivo/débito'
                  : `${ledger.cards.find((card) => card.id === purchase.cardId)?.name ?? 'Tarjeta'}${purchase.method === 'msi' ? ` · ${purchase.months} MSI` : ''}`}
              </Text>
              <Text
                style={{
                  fontFamily: regular,
                  color: muted,
                  fontSize: 13,
                  marginTop: 3,
                }}
              >
                {formatShortDateKey(purchase.purchaseDate)} · {formatMoney(purchase.amountCents)}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setScenarios((current) => current.filter((item) => item.id !== id))}
              accessibilityRole='button'
              accessibilityLabel={`Eliminar compra ${index + 1}`}
              style={{
                padding: 10,
              }}
            >
              <XIcon size={18} color={muted} />
            </Pressable>
          </View>
        ))}
        <View
          style={{
            flexDirection: 'row',
            gap: 8,
            marginTop: 18,
          }}
        >
          {(
            [
              90,
              180,
              365,
            ] as const
          ).map((days) =>
            choice(
              `${days} días`,
              horizonDays === days,
              () => {
                setHorizonDays(days)
                setSelectedDay((current) => Math.min(current, days))
              },
              String(days),
            ),
          )}
        </View>
        <View
          style={{
            marginTop: 30,
            padding: 18,
            backgroundColor: '#fff',
            borderRadius: 14,
          }}
        >
          <Text
            style={{
              fontFamily: regular,
              color: muted,
            }}
          >
            Día {selectedDay} · {formatShortDateKey(baseline[selectedDay]?.date ?? '')}
          </Text>
          <Text
            style={{
              fontFamily: semibold,
              color: ink,
              fontSize: 25,
              marginTop: 7,
            }}
          >
            {formatMoney(scenarioValue)}
          </Text>
          <Text
            style={{
              fontFamily: regular,
              color: muted,
              marginTop: 4,
            }}
          >
            Base {formatMoney(baseValue)} · Diferencia {formatMoney(scenarioValue - baseValue)}
          </Text>
          {simulation && (
            <Text
              style={{
                fontFamily: regular,
                color: muted,
                marginTop: 7,
              }}
            >
              Compras con tarjeta: {formatMoney(simulation.debtIncreaseCents)}
            </Text>
          )}
        </View>
        <View
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(event) =>
            setSelectedDay(
              Math.max(
                0,
                Math.min(
                  horizonDays,
                  Math.round(
                    ((event.nativeEvent.locationX - 12) / (chartWidth - 24)) * horizonDays,
                  ),
                ),
              ),
            )
          }
          onResponderMove={(event) =>
            setSelectedDay(
              Math.max(
                0,
                Math.min(
                  horizonDays,
                  Math.round(
                    ((event.nativeEvent.locationX - 12) / (chartWidth - 24)) * horizonDays,
                  ),
                ),
              ),
            )
          }
          style={{
            marginTop: 30,
          }}
        >
          <Svg width={chartWidth} height={chartHeight}>
            {cardPaymentDayIndices.map((day) => {
              const x = 12 + (day / horizonDays) * (chartWidth - 24)
              return (
                <Line
                  key={`card-payment-${day}`}
                  x1={x}
                  x2={x}
                  y1={12}
                  y2={chartHeight - 12}
                  stroke='#929292'
                  strokeWidth={1.5}
                  strokeDasharray='2 5'
                />
              )
            })}
            <Path d={path(baseline)} fill='none' stroke='#bdbdbd' strokeWidth={3} />
            {simulation && (
              <Path d={path(simulation.points)} fill='none' stroke={ink} strokeWidth={3} />
            )}
            <Line
              x1={12 + (selectedDay / horizonDays) * (chartWidth - 24)}
              x2={12 + (selectedDay / horizonDays) * (chartWidth - 24)}
              y1={12}
              y2={chartHeight - 12}
              stroke={cardPaymentDayIndices.includes(selectedDay) ? '#737373' : '#ddd'}
            />
          </Svg>
        </View>
        <Text
          style={{
            fontFamily: regular,
            color: muted,
            fontSize: 12,
          }}
        >
          Gris: liquidez base · Negro: compras simuladas
          {cardPaymentDayIndices.length > 0 ? ' · Punteado: pago de tarjeta' : ''}
        </Text>
        {simulation && (
          <View
            style={{
              marginTop: 28,
            }}
          >
            <Text
              style={{
                fontFamily: medium,
                color: ink,
                fontSize: 15,
              }}
            >
              Pagos hipotéticos
            </Text>
            {simulation.payments.length ? (
              [
                ...simulation.payments,
              ]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((payment, index) => (
                  <Text
                    key={`${payment.date}-${index}`}
                    style={{
                      fontFamily: regular,
                      color: muted,
                      marginTop: 10,
                    }}
                  >
                    Compra {payment.purchaseNumber} · {formatShortDateKey(payment.date)} ·{' '}
                    {formatMoney(payment.amountCents)}
                  </Text>
                ))
            ) : (
              <Text
                style={{
                  fontFamily: regular,
                  color: muted,
                  marginTop: 10,
                }}
              >
                Sin pagos simulados; la liquidez no cambia.
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

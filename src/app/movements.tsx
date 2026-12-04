import { ArrowLeftIcon, PlusIcon, TrashIcon } from 'phosphor-react-native'
import { useFocusEffect } from '@react-navigation/native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Alert, Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { EmptyState } from '@/components/ui/EmptyState'
import { MovementRegistrationSheet } from '@/components/finance/MovementRegistrationSheet'
import { formatShortDateKey, localDateKey } from '@/features/finance/dates'
import {
  type CompletedMovement,
  deleteCompletedMovement,
  getLedger,
} from '@/features/finance/ledger'
import { formatMoney } from '@/features/finance/money'

const INK = '#101010'
const MUTED = '#888'
const BACKGROUND = '#f6f6f6'
const regular = 'Inter_400Regular'
const medium = 'Inter_500Medium'
const semibold = 'Inter_600SemiBold'

export default function MovementsScreen() {
  const router = useRouter()
  const { create } = useLocalSearchParams<{
    create?: string
  }>()
  const [ledger, setLedger] = useState(getLedger)
  useFocusEffect(
    useCallback(() => {
      setLedger(getLedger())
    }, []),
  )
  const [editing, setEditing] = useState<CompletedMovement | null | undefined>(
    create === '1' ? null : undefined,
  )
  const [notice, setNotice] = useState('')
  const todayKey = localDateKey(new Date())
  const canRegister = ledger.accounts.length > 0 || ledger.cards.length > 0
  const sorted = [
    ...ledger.completedMovements,
  ].sort((left, right) => right.effectiveDate.localeCompare(left.effectiveDate))

  function open(movement: CompletedMovement | null) {
    setEditing(movement)
    setNotice('')
  }

  function remove(movement: CompletedMovement) {
    Alert.alert('Eliminar movimiento', 'Se revertirá su efecto en el saldo actual.', [
      {
        text: 'Cancelar',
        style: 'cancel',
      },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => setLedger(deleteCompletedMovement(movement.id)),
      },
    ])
  }

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: BACKGROUND,
      }}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingBottom: 40,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: 18,
          }}
        >
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityRole='button'
            accessibilityLabel='Volver'
          >
            <ArrowLeftIcon size={23} color={INK} />
          </Pressable>
          <Text
            style={{
              flex: 1,
              textAlign: 'center',
              marginRight: 23,
              fontFamily: medium,
              fontSize: 16,
              color: INK,
            }}
          >
            Movimientos
          </Text>
        </View>
        <Text
          style={{
            marginTop: 60,
            fontFamily: semibold,
            fontSize: 31,
            color: INK,
            letterSpacing: -1,
          }}
        >
          Historial
        </Text>
        <Text
          style={{
            marginTop: 10,
            fontFamily: regular,
            fontSize: 14,
            lineHeight: 21,
            color: MUTED,
          }}
        >
          Los gastos e ingresos de tus cuentas aparecen aquí. Las compras y pagos se registran en el
          historial de su tarjeta.
        </Text>
        <Pressable
          onPress={() =>
            canRegister
              ? open(null)
              : router.push({
                  pathname: '/accounts',
                  params: {
                    create: '1',
                    returnTo: 'movements',
                  },
                })
          }
          style={{
            marginTop: 26,
            height: 52,
            borderRadius: 12,
            backgroundColor: INK,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            gap: 8,
          }}
        >
          <PlusIcon size={18} color='#fff' />
          <Text
            style={{
              fontFamily: medium,
              color: '#fff',
            }}
          >
            {canRegister ? 'Registrar movimiento' : 'Crear cuenta primero'}
          </Text>
        </Pressable>
        {!!notice && (
          <Text
            accessibilityLiveRegion='polite'
            style={{
              marginTop: 14,
              fontFamily: regular,
              color: INK,
            }}
          >
            {notice}
          </Text>
        )}
        {sorted.length === 0 && (
          <View
            style={{
              marginTop: 18,
            }}
          >
            <EmptyState message='Los movimientos que registres aparecerán aquí.' />
          </View>
        )}
        {sorted.map((movement) => {
          const account = ledger.accounts.find((item) => item.id === movement.accountId)
          return (
            <View
              key={movement.id}
              style={{
                marginTop: 10,
                minHeight: 70,
                borderRadius: 12,
                backgroundColor: '#fff',
                padding: 16,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Pressable
                onPress={() => open(movement)}
                style={{
                  flex: 1,
                }}
              >
                <Text
                  style={{
                    fontFamily: medium,
                    color: INK,
                    fontSize: 15,
                  }}
                >
                  {movement.description ||
                    (movement.type === 'income'
                      ? 'Ingreso'
                      : movement.type === 'transfer'
                        ? 'Transferencia'
                        : 'Gasto')}
                </Text>
                <Text
                  style={{
                    fontFamily: regular,
                    color: MUTED,
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  {formatShortDateKey(movement.effectiveDate)} · {account?.name ?? 'Cuenta'}
                  {movement.type === 'transfer'
                    ? ` → ${ledger.accounts.find((item) => item.id === movement.counterpartyAccountId)?.name ?? 'Cuenta'}`
                    : ''}
                </Text>
              </Pressable>
              <Text
                style={{
                  fontFamily: medium,
                  color: INK,
                  fontSize: 14,
                  marginRight: 12,
                }}
              >
                {movement.type === 'income' ? '+' : '−'}
                {formatMoney(movement.amountCents)}
              </Text>
              <Pressable
                onPress={() => remove(movement)}
                hitSlop={10}
                accessibilityRole='button'
                accessibilityLabel='Eliminar movimiento'
              >
                <TrashIcon size={17} color={MUTED} />
              </Pressable>
            </View>
          )
        })}
      </ScrollView>

      <MovementRegistrationSheet
        ledger={ledger}
        todayKey={todayKey}
        movement={editing}
        onClose={() => setEditing(undefined)}
        onSave={(next, cardActivityType) => {
          setLedger(next)
          if (cardActivityType) {
            setNotice(
              cardActivityType === 'purchase'
                ? 'Compra guardada en el historial de la tarjeta.'
                : 'Pago guardado en el historial de la tarjeta.',
            )
          }
        }}
        onAddInstrument={() => {
          setEditing(undefined)
          router.push('/add-instrument')
        }}
      />
    </SafeAreaView>
  )
}

import { StyleSheet, Text, View } from 'react-native'
import { AppBottomSheet } from '@/components/ui/AppBottomSheet'
import type { DailyMovement } from '@/features/finance/dailyMovements'
import { formatMoney } from '@/features/finance/money'

export function DailyMovementsSheet({
  visible,
  onClose,
  dateLabel,
  movements,
}: {
  visible: boolean
  onClose: () => void
  dateLabel: string
  movements: DailyMovement[]
}) {
  return (
    <AppBottomSheet visible={visible} onClose={onClose} dark>
      <Text
        accessibilityRole='header'
        style={[
          styles.text,
          styles.heading,
        ]}
      >
        {dateLabel}
      </Text>
      {movements.map(({ id, description, amountCents, charges }, index) => (
        <View key={id} style={index < movements.length - 1 ? styles.movement : undefined}>
          <View style={styles.row}>
            <Text
              style={[
                styles.text,
                styles.description,
              ]}
            >
              {description}
            </Text>
            <Text
              style={[
                styles.text,
                styles.amount,
                amountCents < 0 && styles.muted,
              ]}
            >
              {amountCents < 0 ? '−' : '+'}
              {formatMoney(Math.abs(amountCents))}
            </Text>
          </View>
          {charges && charges.length > 0 && (
            <View style={styles.charges}>
              {charges.map((charge) => (
                <View key={charge.id} style={styles.chargeRow}>
                  <Text
                    style={[
                      styles.text,
                      styles.muted,
                      styles.chargeDescription,
                    ]}
                  >
                    {charge.description}
                  </Text>
                  <Text
                    style={[
                      styles.text,
                      styles.muted,
                      styles.chargeAmount,
                    ]}
                  >
                    {formatMoney(charge.amountCents)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </AppBottomSheet>
  )
}

const styles = StyleSheet.create({
  text: {
    color: '#fff',
    fontFamily: 'Inter_300Light',
    textTransform: 'uppercase',
  },
  muted: {
    color: '#aaa',
  },
  heading: {
    fontFamily: 'Inter_400Regular',
    fontSize: 20,
    letterSpacing: 0.6,
    marginBottom: 12,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  movement: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#383838',
  },
  description: {
    flex: 1,
    fontSize: 14,
  },
  amount: {
    fontVariant: [
      'tabular-nums',
    ],
    fontSize: 14,
  },
  charges: {
    marginLeft: 4,
    marginBottom: 10,
    paddingLeft: 12,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: '#383838',
  },
  chargeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingVertical: 4,
  },
  chargeDescription: {
    flex: 1,
    fontSize: 13,
  },
  chargeAmount: {
    fontVariant: [
      'tabular-nums',
    ],
    fontSize: 13,
  },
})

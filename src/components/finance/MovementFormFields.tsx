import { BottomSheetTextInput } from '@gorhom/bottom-sheet'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { CaretDownIcon } from 'phosphor-react-native'
import { formatMoney, formatMoneyInput } from '@/features/finance/money'

type AccountTag = 'TDC' | 'Pago'

export type MovementChoiceOption<T extends string = string> = {
  id: T
  label: string
  tags?: readonly AccountTag[]
}

function optionLabel({ label, tags }: MovementChoiceOption): string {
  if (tags?.includes('Pago')) return `${label}, pago de tarjeta de crédito`
  if (tags?.includes('TDC')) return `${label}, tarjeta de crédito`
  return label
}

function ChoiceTags({ tags }: { tags: readonly AccountTag[] }) {
  return (
    <View style={styles.tags}>
      {tags.map((tag) => (
        <View
          key={tag}
          style={[
            styles.tag,
            tag === 'TDC' && styles.creditTag,
          ]}
        >
          <Text
            style={[
              styles.tagText,
              tag === 'TDC' && styles.creditTagText,
            ]}
          >
            {tag}
          </Text>
        </View>
      ))}
    </View>
  )
}

export function MovementChoice<T extends string>({
  label,
  options,
  value,
  placeholder = 'Seleccionar',
  expanded,
  onToggle,
  onChange,
}: {
  label: string
  options: readonly MovementChoiceOption<T>[]
  value: string
  placeholder?: string
  expanded: boolean
  onToggle: () => void
  onChange: (id: T) => void
}) {
  const selection = options.find((option) => option.id === value)
  return (
    <View>
      <Pressable
        accessibilityRole='button'
        accessibilityLabel={`${label}, ${selection ? optionLabel(selection) : placeholder}`}
        accessibilityState={{
          expanded,
          disabled: options.length === 0,
        }}
        disabled={options.length === 0}
        onPress={onToggle}
        style={styles.choiceRow}
      >
        <Text style={styles.choiceTitle}>{label}</Text>
        <Text
          numberOfLines={1}
          style={[
            styles.choiceValue,
            !selection && styles.placeholder,
          ]}
        >
          {selection?.label ?? placeholder}
        </Text>
        {selection?.tags && <ChoiceTags tags={selection.tags} />}
        <View style={expanded ? styles.up : undefined}>
          <CaretDownIcon size={13} color='#747474' />
        </View>
      </Pressable>
      {expanded && options.length > 0 && (
        <ScrollView
          nestedScrollEnabled
          keyboardShouldPersistTaps='handled'
          style={styles.options}
          contentContainerStyle={styles.optionContent}
        >
          {options.map((option) => {
            const selected = option.id === value
            return (
              <Pressable
                key={option.id}
                accessibilityRole='button'
                accessibilityState={{
                  selected,
                }}
                accessibilityLabel={optionLabel(option)}
                onPress={() => onChange(option.id)}
                style={[
                  styles.option,
                  selected && styles.selectedOption,
                ]}
              >
                <Text style={styles.optionLabel}>{option.label}</Text>
                {option.tags && <ChoiceTags tags={option.tags} />}
              </Pressable>
            )
          })}
        </ScrollView>
      )}
    </View>
  )
}

export function MovementAmount({
  value,
  onChange,
  pendingCents,
}: {
  value: string
  onChange: (amount: string) => void
  pendingCents?: number
}) {
  return (
    <View style={styles.amount}>
      <Text style={styles.label}>Importe</Text>
      <View style={styles.amountLine}>
        <Text accessible={false} style={styles.currency}>
          $
        </Text>
        <BottomSheetTextInput
          accessibilityLabel='Importe'
          value={value}
          onChangeText={(text) => onChange(formatMoneyInput(text))}
          keyboardType='decimal-pad'
          placeholder='0.00'
          placeholderTextColor='#8a8a8a'
          style={styles.amountInput}
        />
      </View>
      {pendingCents !== undefined && (
        <Text style={styles.label}>Saldo pendiente {formatMoney(pendingCents)}</Text>
      )}
    </View>
  )
}

export function MovementConcept({
  value,
  onChange,
  maxLength,
}: {
  value: string
  onChange: (description: string) => void
  maxLength?: number
}) {
  return (
    <BottomSheetTextInput
      accessibilityLabel='Concepto (opcional)'
      value={value}
      onChangeText={onChange}
      placeholder='Concepto (opcional)'
      placeholderTextColor='#747474'
      maxLength={maxLength}
      style={styles.concept}
    />
  )
}

export function MovementFormActions({
  onCancel,
  onSave,
  saveLabel,
  disabled = false,
}: {
  onCancel: () => void
  onSave: () => void
  saveLabel: string
  disabled?: boolean
}) {
  return (
    <View style={styles.actions}>
      <Pressable accessibilityRole='button' onPress={onCancel} style={styles.cancel}>
        <Text style={styles.label}>Cancelar</Text>
      </Pressable>
      <Pressable
        accessibilityRole='button'
        accessibilityState={{
          disabled,
        }}
        disabled={disabled}
        onPress={onSave}
        style={[
          styles.save,
          disabled && styles.disabled,
        ]}
      >
        <Text style={styles.saveLabel}>{saveLabel}</Text>
      </Pressable>
    </View>
  )
}

export const movementFormStyles = StyleSheet.create({
  group: {
    marginTop: 16,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#dedede',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e8e8e8',
  },
})

const styles = StyleSheet.create({
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 8,
    paddingVertical: 8,
  },
  choiceTitle: {
    flexShrink: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#101010',
  },
  choiceValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#101010',
  },
  placeholder: {
    color: '#747474',
    fontFamily: 'Inter_400Regular',
  },
  up: {
    transform: [
      {
        rotate: '180deg',
      },
    ],
  },
  options: {
    maxHeight: 210,
    marginBottom: 8,
  },
  optionContent: {
    gap: 2,
  },
  option: {
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectedOption: {
    backgroundColor: '#f3f3f3',
  },
  optionLabel: {
    flexShrink: 1,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#101010',
  },
  tags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tag: {
    borderRadius: 5,
    backgroundColor: '#eaeaea',
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  creditTag: {
    backgroundColor: '#101010',
  },
  tagText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    color: '#333',
  },
  creditTagText: {
    color: '#fff',
  },
  amount: {
    marginTop: 16,
    borderRadius: 14,
    backgroundColor: '#f6f6f6',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  label: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    color: '#747474',
  },
  amountLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  currency: {
    fontFamily: 'Inter_400Regular',
    fontSize: 24,
    color: '#747474',
  },
  amountInput: {
    flex: 1,
    fontFamily: 'Inter_500Medium',
    fontSize: 32,
    color: '#101010',
    paddingVertical: 2,
  },
  concept: {
    minHeight: 48,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#101010',
    paddingVertical: 8,
  },
  actions: {
    marginTop: 20,
    flexDirection: 'row',
    gap: 12,
  },
  cancel: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  save: {
    flex: 2,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#101010',
  },
  saveLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: '#fff',
  },
  disabled: {
    opacity: 0.45,
  },
})

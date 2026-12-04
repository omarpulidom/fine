import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { useEffect, useRef, useState } from 'react'
import {
  Keyboard,
  Platform,
  Pressable,
  type StyleProp,
  Text,
  View,
  type ViewStyle,
} from 'react-native'
import { AppBottomSheet } from '@/components/ui/AppBottomSheet'
import { CaretRightIcon } from 'phosphor-react-native'
import {
  formatDateDisplay,
  formatShortDateKey,
  isDateKey,
  localDateKey,
} from '@/features/finance/dates'

type Props = {
  label: string
  value: string
  onChange: (dateKey: string) => void
  minimumDate?: string
  maximumDate?: string
  placeholder?: string
  clearable?: boolean
  compact?: boolean
  inline?: boolean
  style?: StyleProp<ViewStyle>
}

function toDate(value: string): Date | undefined {
  return isDateKey(value) ? new Date(`${value}T12:00:00`) : undefined
}

export function DateField({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  placeholder = 'Seleccionar fecha',
  clearable = false,
  compact = false,
  inline = false,
  style,
}: Props) {
  const [visible, setVisible] = useState(false)
  const [draft, setDraft] = useState(new Date())
  const pendingDate = useRef<string | null>(null)
  const keyboardHideSubscription = useRef<ReturnType<typeof Keyboard.addListener> | null>(null)
  const min = minimumDate ? toDate(minimumDate) : undefined
  const max = maximumDate ? toDate(maximumDate) : undefined

  useEffect(() => () => keyboardHideSubscription.current?.remove(), [])

  function open() {
    let initial = toDate(value) ?? min ?? new Date()
    if (min && initial < min) initial = min
    if (max && initial > max) initial = max
    const showPicker = () => {
      if (Platform.OS === 'android') {
        DateTimePickerAndroid.open({
          value: initial,
          mode: 'date',
          minimumDate: min,
          maximumDate: max,
          onChange: (event, selected) => {
            if (event.type === 'set' && selected) onChange(localDateKey(selected))
          },
        })
      } else {
        setDraft(initial)
        setVisible(true)
      }
    }
    if (Keyboard.isVisible()) {
      keyboardHideSubscription.current?.remove()
      keyboardHideSubscription.current = Keyboard.addListener('keyboardDidHide', () => {
        keyboardHideSubscription.current?.remove()
        keyboardHideSubscription.current = null
        showPicker()
      })
      Keyboard.dismiss()
    } else {
      showPicker()
    }
  }

  const display = toDate(value)
  const formatted = display
    ? inline
      ? formatShortDateKey(value)
      : formatDateDisplay(display)
    : placeholder

  function closePicker() {
    setVisible(false)
    const selected = pendingDate.current
    pendingDate.current = null
    if (selected) onChange(selected)
  }

  return (
    <View
      style={[
        {
          marginTop: inline ? 0 : 20,
        },
        style,
      ]}
    >
      {!inline && (
        <Text
          style={{
            fontFamily: 'Inter_500Medium',
            fontSize: 13,
            color: '#888',
          }}
        >
          {label}
        </Text>
      )}
      <Pressable
        onPress={open}
        accessibilityRole='button'
        accessibilityLabel={`${label}: ${formatted}`}
        style={
          inline
            ? {
                flexDirection: 'row',
                alignItems: 'center',
                minHeight: 48,
                gap: 8,
                paddingVertical: 8,
              }
            : {
                borderBottomWidth: 1,
                borderBottomColor: '#ddd',
                paddingVertical: 12,
              }
        }
      >
        {inline && (
          <Text
            style={{
              fontFamily: 'Inter_400Regular',
              fontSize: 14,
              color: '#101010',
            }}
          >
            {label}
          </Text>
        )}
        <Text
          style={{
            fontFamily: inline ? 'Inter_500Medium' : 'Inter_400Regular',
            fontSize: inline ? 14 : compact ? 13 : 16,
            flex: inline ? 1 : undefined,
            textAlign: inline ? 'right' : undefined,
            lineHeight: compact ? 19 : 22,
            flexShrink: 1,
            color: display ? '#101010' : '#bbb',
            textTransform: inline ? undefined : 'capitalize',
          }}
        >
          {formatted}
        </Text>
        {inline && <CaretRightIcon size={13} color='#747474' />}
      </Pressable>
      {clearable && !!value && (
        <Pressable
          onPress={() => onChange('')}
          style={{
            paddingTop: 8,
          }}
        >
          <Text
            style={{
              fontFamily: 'Inter_400Regular',
              fontSize: 12,
              color: '#888',
            }}
          >
            Quitar fecha
          </Text>
        </Pressable>
      )}
      {Platform.OS === 'ios' && (
        <AppBottomSheet visible={visible} onClose={closePicker}>
          <Text
            style={{
              fontFamily: 'Inter_600SemiBold',
              color: '#101010',
              fontSize: 19,
            }}
          >
            {label}
          </Text>
          <DateTimePicker
            value={draft}
            mode='date'
            display='spinner'
            locale='es-MX'
            minimumDate={min}
            maximumDate={max}
            onChange={(_, date) => {
              if (date) setDraft(date)
            }}
            style={{
              marginTop: 8,
            }}
          />
          <Pressable
            onPress={() => {
              pendingDate.current = localDateKey(draft)
              setVisible(false)
            }}
            style={{
              backgroundColor: '#101010',
              borderRadius: 12,
              padding: 15,
              alignItems: 'center',
              marginTop: 8,
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                color: '#fff',
              }}
            >
              Elegir fecha
            </Text>
          </Pressable>
        </AppBottomSheet>
      )}
    </View>
  )
}

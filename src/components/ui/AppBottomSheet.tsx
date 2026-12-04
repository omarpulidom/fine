import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef } from 'react'
import { useWindowDimensions } from 'react-native'

type Props = {
  visible: boolean
  onClose: () => void
  children: ReactNode
  dark?: boolean
}

export function AppBottomSheet({
  visible,
  onClose,
  children,
  dark = false,
}: Props) {
  const sheetRef = useRef<BottomSheetModal>(null)
  const { height } = useWindowDimensions()

  useEffect(() => {
    if (visible) sheetRef.current?.present()
    else sheetRef.current?.dismiss()
  }, [
    visible,
  ])

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior='close'
      />
    ),
    [],
  )

  return (
    <BottomSheetModal
      ref={sheetRef}
      enableDynamicSizing
      maxDynamicContentSize={Math.round(height * 0.9)}
      enablePanDownToClose
      keyboardBehavior='interactive'
      keyboardBlurBehavior='restore'
      android_keyboardInputMode='adjustResize'
      backdropComponent={backdrop}
      backgroundStyle={{
        borderRadius: 24,
        backgroundColor: dark ? '#101010' : '#fff',
      }}
      handleIndicatorStyle={{
        backgroundColor: dark ? '#777' : '#d0d0d0',
      }}
      onDismiss={onClose}
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps='handled'
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 14,
          paddingBottom: 36,
        }}
      >
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
}

import { MMKV } from 'react-native-mmkv'
import { getRandomBytes } from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'

const MAIN_STORE_ID = 'fine-finance-v2'
const KEY_NAME = 'fine-mmkv-key-v2'
const MIGRATED_KEY = 'fine:legacy-migrated:v2'
let encryptionKey = SecureStore.getItem(KEY_NAME)
if (!encryptionKey) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  encryptionKey = Array.from(getRandomBytes(16), (byte) => alphabet[byte & 63]).join('')
  SecureStore.setItem(KEY_NAME, encryptionKey)
}

const storageMMKV = new MMKV({
  id: MAIN_STORE_ID,
  encryptionKey,
})

if (!storageMMKV.getBoolean(MIGRATED_KEY)) {
  const legacy = new MMKV({
    id: 'main-store-id',
    encryptionKey: 'encryption-key',
  })
  for (const key of legacy.getAllKeys()) {
    if (storageMMKV.contains(key)) continue
    let string: string | undefined
    let number: number | undefined
    let boolean: boolean | undefined
    try {
      string = legacy.getString(key)
    } catch {
      /* Another MMKV value type. */
    }
    if (string !== undefined) {
      storageMMKV.set(key, string)
      continue
    }
    try {
      number = legacy.getNumber(key)
    } catch {
      /* Another MMKV value type. */
    }
    if (number !== undefined) {
      storageMMKV.set(key, number)
      continue
    }
    try {
      boolean = legacy.getBoolean(key)
    } catch {
      /* Another MMKV value type. */
    }
    if (boolean !== undefined) {
      storageMMKV.set(key, boolean)
      continue
    }
    throw new Error(`No se pudo migrar el dato local: ${key}`)
  }
  storageMMKV.set(MIGRATED_KEY, true)
  legacy.clearAll()
}

function WARNING_CLEAR_ALL_MMKVS_INSTANCES() {
  console.log('Clearing all MMKV instances...')

  try {
    storageMMKV.clearAll()
    console.log('Main storage cleared')
  } catch (error) {
    console.error('Error clearing main storage:', error)
  }
}

export { storageMMKV, WARNING_CLEAR_ALL_MMKVS_INSTANCES }

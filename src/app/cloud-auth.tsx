import { Redirect } from 'expo-router'

// The browser handles the OAuth callback; this route also gives Expo Router a
// safe destination if the deep link is delivered to the navigation stack.
export default function CloudAuthReturn() {
  return <Redirect href='/(tabs)' />
}

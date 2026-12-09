import { Redirect } from 'expo-router'

/**
 * https://siddhant-k08.github.io/snapcap/ is a verified App Link (wallets need it to trust the app), so opening it
 * lands here. There is nothing to show, so go home.
 */
export default function SnapcapLink() {
  return <Redirect href="/" />
}

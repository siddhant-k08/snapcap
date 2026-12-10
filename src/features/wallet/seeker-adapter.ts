// The parts of Seeker Connect that are plain data, kept apart from the native module so they can be tested.

/** What the screens read from a connected wallet, whichever kind it is. */
export interface WalletAccount {
  address: string
  label?: string
}

/** Seeker Connect's held authorization: being "connected" just means holding one. */
export function seekerAccount(auth: { accounts: { address: string; label?: string }[] } | null) {
  const account = auth?.accounts[0]
  return account ? { address: account.address, label: account.label ?? 'Seeker' } : undefined
}

/** Seeker's sign-in result in the shape the session verify step already accepts from MWA. */
export function seekerSignInOutput(result: { address: string; signature: Uint8Array; signedMessage: Uint8Array }) {
  return { account: { address: result.address }, signature: result.signature, signedMessage: result.signedMessage }
}

/** A Seeker authorization is only ever created on purpose, so it takes over from MWA while it is held. */
export function activeWallet({ mwa, seeker }: { mwa: boolean; seeker: boolean }) {
  return seeker ? 'seeker' : mwa ? 'mwa' : undefined
}

/** Seeker Connect only completes against a certified device's own wallet; elsewhere it would fail to associate. */
export const offerSeeker = (availability: 'certified' | 'none' | 'other' | undefined) => availability === 'certified'

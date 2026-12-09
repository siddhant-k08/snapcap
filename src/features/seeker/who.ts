export interface SeekerProfile {
  sgt: boolean
  skr: string | null
}

const short = (wallet: string) => `${wallet.slice(0, 4)}…${wallet.slice(-4)}`

/** Who a scan is attributed to: the .skr name beside a short address (names can be sent to anyone), else the address. */
export function whoLabel({
  isMine,
  profile,
  wallet,
}: {
  isMine: boolean
  profile: SeekerProfile | undefined
  wallet: string | null
}) {
  if (isMine) return 'You'
  if (!wallet) return 'Someone'
  return profile?.skr ? `${profile.skr} (${short(wallet)})` : short(wallet)
}

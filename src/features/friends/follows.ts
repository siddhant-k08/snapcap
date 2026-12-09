const WALLET = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

/** The request URL for the Friends feed carries every address, so the list stays small. */
export const MAX_FOLLOWS = 100

export const isFollowing = (list: string[], wallet: string) => list.includes(wallet)

/** Adds someone to the follow list, newest first. Not yourself, not a malformed address, not twice. */
export function follow(list: string[], wallet: string, me: string) {
  if (!WALLET.test(wallet) || wallet === me) return list
  return [wallet, ...list.filter((w) => w !== wallet)].slice(0, MAX_FOLLOWS)
}

export const unfollow = (list: string[], wallet: string) => list.filter((w) => w !== wallet)

import { useSession } from '@/features/session/use-session'

/** Mounted once at the root so sessions renew on app open, whichever tab you start on. */
export function SessionKeeper() {
  useSession()
  return null
}

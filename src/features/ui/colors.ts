import { useUniwind } from 'uniwind'

/**
 * Night and day from one set of roles. Two neutrals do nearly all the work (the ground and the surface); the tomato
 * accent is only ever the button we want pressed. Green and red belong to price moves.
 */
export interface Colors {
  /** The one action on a screen. */
  accent: string
  /** Text and icons on the accent. */
  onAccent: string
  bg: string
  /** Cards, the dock and sheets' blocks. */
  surface: string
  /** Selected and pressed controls on a surface. */
  raised: string
  line: string
  ink: string
  muted: string
  faint: string
  gain: string
  loss: string
  warn: string
}

export const dark: Colors = {
  accent: '#FF5A1F',
  bg: '#101317',
  faint: '#4A525E',
  gain: '#3DD68C',
  ink: '#EEF0F3',
  line: '#222832',
  loss: '#FF6B81',
  muted: '#8D96A3',
  onAccent: '#101317',
  raised: '#2E3540',
  surface: '#1B2027',
  warn: '#F2B544',
}

export const light: Colors = {
  accent: '#FF5A1F',
  bg: '#F4F5F7',
  faint: '#A3AAB4',
  gain: '#12804F',
  ink: '#14171C',
  line: '#E3E6EA',
  loss: '#D2334E',
  muted: '#5F6874',
  onAccent: '#14171C',
  raised: '#E1E4E9',
  surface: '#FFFFFF',
  warn: '#8A5A00',
}

export function useColors(): Colors {
  return useUniwind().theme === 'light' ? light : dark
}

/** Geist throughout. Numbers use the same face with even-width digits, so columns line up without a mono font. */
export const FONT = {
  medium: 'Geist_500Medium',
  regular: 'Geist_400Regular',
  semibold: 'Geist_600SemiBold',
} as const

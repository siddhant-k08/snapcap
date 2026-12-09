import type { Issued, Proof } from './handler.ts'

export function verifySiws(issued: Issued, proof: Proof): boolean

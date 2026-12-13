import { base64ToBytes } from './base64'

export interface DecodedJwt {
  header: Record<string, unknown>
  payload: unknown
  /** Signature as it appears in the token (Base64URL). It is NOT verified. */
  signature: string
}

type PartName = 'header' | 'payload'

function decodePart(part: string, name: PartName): unknown {
  if (!/^[A-Za-z0-9_-]*$/.test(part)) {
    throw new Error(`The ${name} contains characters that are not allowed in Base64URL.`)
  }
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(base64ToBytes(part))
  } catch {
    throw new Error(`The ${name} is not valid Base64URL-encoded UTF-8.`)
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(`The ${name} is not valid JSON.`)
  }
}

/**
 * Decodes the header and payload of a JWS compact token (header.payload.signature).
 * The signature is only passed through and never verified.
 */
export function decodeJwt(input: string): DecodedJwt {
  const token = input.trim().replace(/^Bearer\s+/i, '')
  if (!token) {
    throw new Error('Please paste a JWT.')
  }
  const parts = token.split('.')
  if (parts.length === 5) {
    throw new Error('This looks like an encrypted token (JWE). Only signed tokens (JWS) can be decoded.')
  }
  if (parts.length !== 3) {
    throw new Error(`A JWT consists of three parts separated by dots; this one has ${parts.length}.`)
  }
  const [headerPart, payloadPart, signature] = parts as [string, string, string]
  const header = decodePart(headerPart, 'header')
  if (typeof header !== 'object' || header === null || Array.isArray(header)) {
    throw new Error('The header must be a JSON object.')
  }
  const payload = decodePart(payloadPart, 'payload')
  return { header: header as Record<string, unknown>, payload, signature }
}

export type TimeClaimName = 'exp' | 'nbf' | 'iat'

export interface TimeClaim {
  name: TimeClaimName
  label: string
  date: Date
}

const TIME_CLAIMS: Record<TimeClaimName, string> = {
  iat: 'Issued at',
  nbf: 'Not before',
  exp: 'Expires'
}

/** Reads the registered time claims (seconds since the epoch) from the payload. */
export function timeClaims(payload: unknown): TimeClaim[] {
  if (typeof payload !== 'object' || payload === null) return []
  const record = payload as Record<string, unknown>
  return (Object.keys(TIME_CLAIMS) as TimeClaimName[])
    .filter(name => typeof record[name] === 'number' && Number.isFinite(record[name]))
    .map(name => ({ name, label: TIME_CLAIMS[name], date: new Date((record[name] as number) * 1000) }))
}

export type TokenTimeStatus = 'valid' | 'expired' | 'not-yet-valid' | 'no-expiry'

/** Time-based status only; says nothing about the signature. */
export function tokenTimeStatus(payload: unknown, now: Date = new Date()): TokenTimeStatus {
  const claims = timeClaims(payload)
  const exp = claims.find(c => c.name === 'exp')
  const nbf = claims.find(c => c.name === 'nbf')
  if (exp && exp.date.getTime() <= now.getTime()) return 'expired'
  if (nbf && nbf.date.getTime() > now.getTime()) return 'not-yet-valid'
  return exp ? 'valid' : 'no-expiry'
}

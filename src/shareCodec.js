const SCHEMA_VERSION = 1
const VIEW_HASH_PREFIX = '#/view/'

const bytesToBinaryString = (bytes) => {
  let out = ''
  const chunk = 8192
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  }
  return out
}

const base64ToBase64url = (b64) =>
  b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const base64urlToBase64 = (b64u) => {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/')
  const pad = b64.length % 4
  return pad === 0 ? b64 : b64 + '='.repeat(4 - pad)
}

const isString = (v) => typeof v === 'string'
const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v)

const validateClient = (c) => {
  if (!c || typeof c !== 'object') return false
  return (
    isString(c.companyName) &&
    isString(c.contactName) &&
    isString(c.issueDate) &&
    isString(c.validUntil)
  )
}

const validateItem = (item) => {
  if (!item || typeof item !== 'object') return false
  return (
    isString(item.name) &&
    isFiniteNumber(Number(item.quantity)) &&
    isFiniteNumber(Number(item.unitPrice))
  )
}

const validatePayload = (p) => {
  if (!p || typeof p !== 'object') return false
  if (!isString(p.quoteNo) || p.quoteNo.length === 0) return false
  if (!validateClient(p.client)) return false
  if (!Array.isArray(p.items)) return false
  return p.items.every(validateItem)
}

export const encodeQuote = ({ quoteNo, client, items }) => {
  const payload = {
    v: SCHEMA_VERSION,
    quoteNo,
    client,
    items: items.map((it) => ({
      id: it.id,
      name: it.name,
      quantity: Number(it.quantity) || 0,
      unitPrice: Number(it.unitPrice) || 0,
    })),
  }
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  const binary = bytesToBinaryString(bytes)
  return base64ToBase64url(btoa(binary))
}

export const decodeQuote = (encoded) => {
  if (!isString(encoded) || encoded.length === 0) {
    throw new Error('빈 페이로드')
  }
  const b64 = base64urlToBase64(encoded)
  let binary
  try {
    binary = atob(b64)
  } catch {
    throw new Error('base64 디코드 실패')
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  let json
  try {
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error('UTF-8 디코드 실패')
  }
  let parsed
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('JSON 파싱 실패')
  }
  if (!validatePayload(parsed)) {
    throw new Error('견적 데이터 형식이 올바르지 않음')
  }
  return {
    quoteNo: parsed.quoteNo,
    client: parsed.client,
    items: parsed.items,
  }
}

export const tryDecodeQuote = (encoded) => {
  try {
    return { ok: true, data: decodeQuote(encoded) }
  } catch (err) {
    if (typeof console !== 'undefined') {
      console.warn('[shareCodec] decode failed:', err)
    }
    return { ok: false, error: err.message || '디코드 실패' }
  }
}

export const parseViewHash = (hash) => {
  if (!isString(hash)) return null
  if (!hash.startsWith(VIEW_HASH_PREFIX)) return null
  return hash.slice(VIEW_HASH_PREFIX.length)
}

export const buildShareUrl = (
  encoded,
  origin = window.location.origin,
  pathname = window.location.pathname,
) => `${origin}${pathname}${VIEW_HASH_PREFIX}${encoded}`

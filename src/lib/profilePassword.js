const ITERATIONS = 600_000
const SALT_BYTES = 16
const HASH_BYTES = 32
const encoder = new TextEncoder()

const toHex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
const fromHex = (hex) => Uint8Array.from(hex.match(/../g), (pair) => Number.parseInt(pair, 16))

async function derive(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    key,
    HASH_BYTES * 8,
  )
  return new Uint8Array(bits)
}

export async function makePasswordHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  return { version: 1, salt: toHex(salt), hash: toHex(await derive(password, salt)) }
}

export async function verifyPassword(password, record) {
  if (record?.version !== 1 || !/^[0-9a-f]{32}$/.test(record.salt) || !/^[0-9a-f]{64}$/.test(record.hash)) return false
  const expected = fromHex(record.hash)
  const actual = await derive(password, fromHex(record.salt))
  return actual.reduce((difference, byte, index) => difference | (byte ^ expected[index]), 0) === 0
}

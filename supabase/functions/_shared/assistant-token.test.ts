import { assertEquals } from 'jsr:@std/assert@1'
import { readTokenClaims } from './assistant-token.ts'

const encode = (value: unknown) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

const tokenWith = (claims: unknown) => `${encode({ alg: 'ES256' })}.${encode(claims)}.signature`

Deno.test('readTokenClaims finds the assistant a token was issued to', () => {
  assertEquals(readTokenClaims(tokenWith({ client_id: 'client-1', exp: 1800000000 })), { clientId: 'client-1', expiresAt: 1800000000 })
})

Deno.test('readTokenClaims sees no assistant in the token of a person', () => {
  assertEquals(readTokenClaims(tokenWith({ sub: 'user-1', exp: 1800000000 })), { clientId: null, expiresAt: 1800000000 })
  assertEquals(readTokenClaims(tokenWith({ client_id: '', exp: 1 })), { clientId: null, expiresAt: 1 })
})

Deno.test('readTokenClaims reads names outside plain Latin', () => {
  assertEquals(readTokenClaims(tokenWith({ client_id: 'клієнт', exp: 5 }))?.clientId, 'клієнт')
})

Deno.test('readTokenClaims gives nothing for a value that is not a token', () => {
  for (const value of ['', 'abc', 'a.b.c', `x.${encode('text')}.y`, `x.${encode(null)}.y`]) {
    assertEquals(readTokenClaims(value), null)
  }
})

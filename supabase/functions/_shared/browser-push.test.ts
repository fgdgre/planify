import { assertEquals } from 'jsr:@std/assert@1'
import { type PushMessage, isPushEndpoint, readSubscription, sendPush } from './browser-push.ts'
import { generateVAPIDKeys } from 'npm:web-push@4.0.0'

const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

const browser = async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair
  return {
    endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
    p256dh: toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))),
    auth: toBase64Url(crypto.getRandomValues(new Uint8Array(16))),
  }
}

const MESSAGE: PushMessage = { title: 'Team sync', body: 'Starts at 14:00', url: 'https://planify.example/app/', tag: 'a' }
const KEYS = { ...generateVAPIDKeys(), subject: 'https://planify.example' }

Deno.test('only addresses of real push services are accepted, so nobody can make the server call other hosts', () => {
  for (const good of [
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
    'https://web.push.apple.com/abc',
  ]) assertEquals(isPushEndpoint(good), true, good)

  for (const bad of [
    'http://fcm.googleapis.com/fcm/send/abc',
    'https://localhost/abc',
    'https://169.254.169.254/latest',
    'https://fcm.googleapis.com.evil.example/abc',
    'https://evil.example/fcm.googleapis.com',
    'https://notify.windows.com.evil.example/',
    'https://fcm.googleapis.com:8443/abc',
    'https://user@fcm.googleapis.com/abc',
    `https://fcm.googleapis.com/${'a'.repeat(1000)}`,
    '',
    null,
    7,
  ]) assertEquals(isPushEndpoint(bad), false, String(bad))
})

Deno.test('a subscription needs an address and both keys in the right form', async () => {
  const good = await browser()
  const asSent = { endpoint: good.endpoint, keys: { p256dh: good.p256dh, auth: good.auth } }

  assertEquals(readSubscription(asSent), good)
  assertEquals(readSubscription({ ...asSent, keys: { p256dh: 'short', auth: good.auth } }), null)
  assertEquals(readSubscription({ ...asSent, keys: { p256dh: good.p256dh } }), null)
  assertEquals(readSubscription({ ...asSent, endpoint: 'https://evil.example/' }), null)
  assertEquals(readSubscription(null), null)
})

Deno.test('the text leaves encrypted, signed and with a time after which it is thrown away', async () => {
  const calls: { url: string; init: RequestInit }[] = []
  const answer = await sendPush(KEYS, await browser(), MESSAGE, 900, (url, init) => {
    calls.push({ url: String(url), init: init! })
    return Promise.resolve(new Response(null, { status: 201 }))
  })
  const headers = new Headers(calls[0]!.init.headers)

  assertEquals(answer, 'sent')
  assertEquals(calls[0]!.url, 'https://fcm.googleapis.com/fcm/send/abc')
  assertEquals(headers.get('ttl'), '900')
  assertEquals(headers.get('content-encoding'), 'aes128gcm')
  assertEquals(headers.get('authorization')?.startsWith('vapid t='), true)
  assertEquals(calls[0]!.init.redirect, 'manual')
  assertEquals(new TextDecoder().decode(calls[0]!.init.body as Uint8Array).includes('Team sync'), false)
})

Deno.test('an address that no longer exists is told apart from a failure that may pass', async () => {
  const link = await browser()
  const answering = (status: number) => sendPush(KEYS, link, MESSAGE, 60, () => Promise.resolve(new Response(null, { status })))

  assertEquals(await answering(404), 'gone')
  assertEquals(await answering(410), 'gone')
  assertEquals(await answering(429), 'failed')
  assertEquals(await answering(500), 'failed')
  assertEquals(await answering(302), 'failed')
  assertEquals(await sendPush(KEYS, link, MESSAGE, 60, () => Promise.reject(new Error('offline'))), 'failed')
  assertEquals(await sendPush(KEYS, { ...link, p256dh: 'broken' }, MESSAGE, 60, () => Promise.resolve(new Response())), 'failed')
})

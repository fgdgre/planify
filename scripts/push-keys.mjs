import { execFileSync } from 'node:child_process'
import { createECDH } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function createPushKeys() {
  const pair = createECDH('prime256v1')
  pair.generateKeys()
  const privateKey = Buffer.from(pair.getPrivateKey('hex').padStart(64, '0'), 'hex').toString('base64url')

  return { publicKey: pair.getPublicKey('base64url'), privateKey }
}

const supabase = (args) =>
  execFileSync('npx', ['-y', 'supabase@latest', ...args], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] })

export function savePushKeys(run = supabase) {
  if (run(['secrets', 'list', '--output', 'json']).includes('VAPID_PRIVATE_KEY')) {
    return 'The keys already exist. Nothing was changed: new keys would disconnect every browser.'
  }

  const folder = mkdtempSync(join(tmpdir(), 'planify-push-'))
  const file = join(folder, 'keys.env')

  try {
    const { publicKey, privateKey } = createPushKeys()
    writeFileSync(file, `VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}\n`, { mode: 0o600 })
    run(['secrets', 'set', '--env-file', file, '--yes'])
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }

  return 'The keys for browser notifications are saved in Supabase. They were not shown or kept here.'
}

const isCli = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href
if (isCli) {
  try {
    console.log(savePushKeys())
  } catch {
    console.error('The keys were not saved. The reason is above. If it is about access, sign in with: npx supabase login')
    process.exit(1)
  }
}

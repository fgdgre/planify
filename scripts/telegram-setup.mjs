const token = process.env.TELEGRAM_BOT_TOKEN
const secret = process.env.TELEGRAM_WEBHOOK_SECRET
const projectUrl = process.env.SUPABASE_URL ?? process.env.NUXT_PUBLIC_SUPABASE_URL

const missing = Object.entries({ TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: secret, SUPABASE_URL: projectUrl })
  .filter(([, value]) => !value)
  .map(([name]) => name)

if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(', ')}`)
  process.exit(1)
}

if (!/^[A-Za-z0-9_-]{16,256}$/.test(secret)) {
  console.error('TELEGRAM_WEBHOOK_SECRET must be 16 to 256 characters of A-Z, a-z, 0-9, _ or -')
  process.exit(1)
}

const call = async (method, payload) => {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const body = await response.json()

  if (!body.ok) {
    console.error(`${method} failed: ${body.description ?? response.status}`)
    process.exit(1)
  }

  return body.result
}

const webhookUrl = `${projectUrl.replace(/\/+$/, '')}/functions/v1/telegram-webhook`

await call('setWebhook', {
  url: webhookUrl,
  secret_token: secret,
  allowed_updates: ['message'],
  drop_pending_updates: true,
})

await call('setMyCommands', {
  commands: [
    { command: 'today', description: "Today's events" },
    { command: 'tomorrow', description: "Tomorrow's events" },
    { command: 'settings', description: 'Reminder time and time zone' },
    { command: 'help', description: 'What this bot can do' },
    { command: 'stop', description: 'Disconnect this chat from Planify' },
  ],
})

const bot = await call('getMe', {})
const webhook = await call('getWebhookInfo', {})

console.log(`Bot: @${bot.username}`)
console.log(`Webhook: ${webhook.url}`)
console.log(`Pending updates: ${webhook.pending_update_count}`)

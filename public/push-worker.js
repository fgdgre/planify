const APP_URL = `${self.location.origin}/app/`

const read = (data) => {
  try {
    return data.json()
  } catch {
    return {}
  }
}

const protocolOf = (url) => {
  try {
    return new URL(url).protocol
  } catch {
    return ''
  }
}

const isOurPage = (url) => typeof url === 'string' && url.startsWith(`${self.location.origin}/`)

self.addEventListener('push', (event) => {
  const { title, body, url, tag, joinUrl } = read(event.data)

  event.waitUntil(self.registration.showNotification(title || 'Planify', {
    body: body || 'Something changed in your calendar.',
    tag,
    icon: '/logo-512.png',
    data: { url, joinUrl },
    actions: joinUrl ? [{ action: 'join', title: 'Join' }] : [],
  }))
})

self.addEventListener('notificationclick', (event) => {
  const { url, joinUrl } = event.notification.data ?? {}
  event.notification.close()

  const wantsToJoin = event.action === 'join' && protocolOf(joinUrl) === 'https:'
  event.waitUntil(self.clients.openWindow(wantsToJoin ? joinUrl : isOurPage(url) ? url : APP_URL))
})

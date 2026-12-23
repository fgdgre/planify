export const UNNAMED_ASSISTANT = 'An unnamed app'
export const ASSISTANT_NAME_MAX_LENGTH = 60
export const KNOWN_ASSISTANT_HOSTS = ['claude.ai', 'claude.com', 'chatgpt.com']

export const ASSISTANT_ACCESS = [
  'Your events: titles, times, places, descriptions, organizers and meeting links',
  'Your notes and the events they are linked to',
  'The names and addresses of your connected Google accounts',
  'Your Planify preferences, such as your time zone',
]

export const ASSISTANT_ERROR_MESSAGES = {
  noRequest: 'This request has expired or was already used. Start again from your assistant.',
  notAnswered: 'Your answer was not sent. Try again.',
  unsafeReturn: 'This app gave an address Planify cannot open. Nothing was sent to it.',
  notLoaded: 'Could not load your assistants. Try again later.',
  permissionsNotLoaded: 'Could not check which assistants may make changes. Try again later.',
  permissionNotSaved: 'Could not save this. Try again.',
  notDisconnected: 'Could not disconnect the assistant. Try again.',
}

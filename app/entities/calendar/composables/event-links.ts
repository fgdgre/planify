import { endOf } from '../helpers/event-days'
import { useGoogleCalendarStore } from '@entities/google-account'
import { isDemoMode } from '@shared/api/demo'
import { isHttpsUrl } from '@shared/lib/html/sanitize'
import { withGoogleAccount } from '../helpers/google-account-link'
import { findMeetingLink, type MeetingLink } from '../helpers/meeting-link'
import type { CalendarEventDisplay } from '../types'

export const useEventLinks = () => {
  const googleCalendarStore = useGoogleCalendarStore()

  const accountEmailOf = (event: CalendarEventDisplay): string | undefined => {
    if (event.source !== 'google' || isDemoMode()) return undefined
    return googleCalendarStore.accounts.find((account) => account.id === event.sourceAccountId)?.email
  }

  const meetingLinkOf = (event: CalendarEventDisplay): MeetingLink | null => {
    const link = findMeetingLink(event)
    return link && { ...link, url: withGoogleAccount(link.url, accountEmailOf(event)) }
  }

  const originalLinkOf = (event: CalendarEventDisplay): string | null => {
    const link = event.html_link
    return link && isHttpsUrl(link) ? withGoogleAccount(link, accountEmailOf(event)) : null
  }

  const joinLinkOf = (event: CalendarEventDisplay) => (event.cancelled || endOf(event).getTime() < Date.now() ? null : meetingLinkOf(event))

  return { joinLinkOf, meetingLinkOf, originalLinkOf }
}
